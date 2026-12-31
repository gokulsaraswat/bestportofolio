import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getAdminSession, requireAnyPermission } from '@/lib/require-admin'
import { hasPermission, parsePermissionGrants } from '@/lib/permissions'
import { parseSiteSettings } from '@/lib/site-settings'
import { publicCacheHeaders } from '@/lib/cache-headers'
import { logOperation } from '@/lib/log-operation'
import { isDataAudioUrl, isPlayableUrl, sanitizeMusicPlaylist } from '@/lib/music'
import { safeHref } from '@/lib/safe-url'
import {
  SITE_SETTINGS,
  PROFILE_FIELD_MAP,
  PUBLIC_PROFILE_KEYS,
  CONFIRMED_SUFFIX,
  coerceSetting,
  isStaleSampleValue,
  resolveStaleSamples,
  URL_SETTING_KEYS,
} from '@/lib/settings-registry'

/**
 * Settings API. Key definitions, defaults, types and public/admin-only
 * visibility all come from src/lib/settings-registry.ts — this route
 * only moves values between the request, the Profile row (mapped
 * columns + siteSettings JSON blob) and the response.
 *
 * GET: anonymous visitors get public keys only (presentational
 * settings + public profile fields). contactEmail is included only
 * when the admin turned on showContactEmail; phone and admin-only
 * keys (chat prompt, backup defaults) never leave without a session.
 * PUT: admin only, values validated/coerced against the registry,
 * unknown keys ignored, one DB update.
 */

/** Keys the rag-bot section owns (rag-settings.tsx): a chatbot-only
 *  grant must be able to read/save these without the full settings
 *  section — and nothing else. Before this, rag-bot alone got the
 *  public view (chat prompt/model hidden) and every save 403'd, while
 *  PUT /api/profile let the same grant overwrite the whole profile. */
const CHAT_SETTING_KEYS = new Set([
  'chatTitle', 'chatWelcome', 'chatPlaceholder', 'chatSuggestions',
  'chatShowSuggestions', 'chatShowSources', 'chatModel',
  'chatSystemPromptExtra', 'chatMaxWords', 'chatMatchThreshold',
  'chatMatchCount', 'enableRag', 'chatBotEnabled',
])

async function callerScope(request: NextRequest) {
  const session = await getAdminSession(request)
  if (!session || session.mustChangePassword) return { settings: false, ragBot: false }
  const grants = parsePermissionGrants(session.permissions)
  return {
    settings: hasPermission(session.role, 'settings', grants),
    ragBot: hasPermission(session.role, 'rag-bot', grants),
  }
}

function mergedSettings(profile: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {
    ...parseSiteSettings(profile.siteSettings as string, true),
  }
  for (const [settingsKey, profileField] of Object.entries(PROFILE_FIELD_MAP)) {
    const val = profile[profileField]
    if (val !== undefined && val !== null && val !== '' && val !== '[]' && val !== '{}') {
      result[settingsKey] = val
    }
  }
  // Stale sample values read as unset; confirmation markers stay server-side.
  return resolveStaleSamples(result)
}

export async function GET(request: NextRequest) {
  try {
    const profile = await db.profile.findFirst()
    if (!profile) return NextResponse.json({})

    const result = mergedSettings(profile as Record<string, unknown>)

    const scope = await callerScope(request)
    if (!scope.settings) {
      const showContactEmail = result.showContactEmail === true
      const showPhone = result.showPhone !== false
      for (const key of Object.keys(result)) {
        const def = Object.hasOwn(SITE_SETTINGS, key)
          ? (SITE_SETTINGS as Record<string, { public: boolean }>)[key]
          : undefined
        const isPublic =
          (def?.public ?? false) ||
          PUBLIC_PROFILE_KEYS.has(key) ||
          (key === 'contactEmail' && showContactEmail) ||
          (key === 'phone' && showPhone) ||
          (scope.ragBot && CHAT_SETTING_KEYS.has(key))
        if (!isPublic) delete result[key]
      }
      // Visitors get the sanitised playlist with uploaded (data:)
      // tracks rewritten to the streaming endpoint, so audio bytes
      // never ride along in settings. Admins keep raw values so an
      // /admin save cannot destroy an upload.
      const playlist = sanitizeMusicPlaylist(result.musicPlaylist)
      if (playlist) {
        result.musicPlaylist = playlist.map((track) =>
          isDataAudioUrl(track.url)
            ? { ...track, url: `/api/music/${encodeURIComponent(track.id)}` }
            : track,
        )
      } else {
        delete result.musicPlaylist
      }
      if (!isPlayableUrl(result.musicUrl) || isDataAudioUrl(result.musicUrl as string)) {
        delete result.musicUrl
      }
    }

    return NextResponse.json(result, { headers: publicCacheHeaders(request) })
  } catch (error) {
    console.error('Get settings error:', error)
    // 500, not 200 {}: useAppSettings caches a 200 for the session, so
    // one transient DB blip pinned registry defaults until reload.
    return NextResponse.json({}, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  const denied = await requireAnyPermission(request, ['settings', 'rag-bot'])
  if (denied) return denied
  const scope = await callerScope(request)

  try {
    const rawBody: unknown = await request.json().catch(() => null)
    if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
    }
    const body = rawBody as Record<string, unknown>
    // Chatbot-only grant: chat keys or nothing (no silent partial save
    // of a body that also tried to change site-wide settings).
    if (!scope.settings && Object.keys(body).some((key) => !CHAT_SETTING_KEYS.has(key))) {
      return NextResponse.json(
        { error: 'Forbidden. Your role can only change chatbot settings.' },
        { status: 403 }
      )
    }
    const existing = await db.profile.findFirst()

    const profileData: Record<string, unknown> = {}
    const siteSettings = parseSiteSettings(existing?.siteSettings, true)
    const changed: string[] = []

    for (const [key, value] of Object.entries(body)) {
      // hasOwn: PROFILE_FIELD_MAP['constructor'] is a function, which
      // would become a bogus Prisma column name and 500 the save.
      if (Object.hasOwn(PROFILE_FIELD_MAP, key)) {
        // Profile columns: strings, except the chat boolean.
        if (key === 'chatBotEnabled') {
          if (typeof value !== 'boolean') continue
          profileData.chatBotEnabled = value
          // Keep the legacy enableRag twin in sync: one chat, one truth.
          siteSettings.enableRag = value
        } else {
          if (typeof value !== 'string') continue
          // Profile URL columns render as public hrefs; reject unsafe
          // schemes instead of storing them (read path also sanitises).
          if (value.trim() && URL_SETTING_KEYS.has(key) && !safeHref(value)) continue
          profileData[PROFILE_FIELD_MAP[key]] = value.slice(0, 20000)
          // Deliberately saving a known stale sample value confirms it;
          // any other value clears a previous confirmation.
          if (isStaleSampleValue(key, value)) siteSettings[`${key}${CONFIRMED_SUFFIX}`] = true
          else delete siteSettings[`${key}${CONFIRMED_SUFFIX}`]
        }
        changed.push(key)
      } else if (key === 'musicPlaylist') {
        const playlist = sanitizeMusicPlaylist(value)
        if (!playlist) continue
        siteSettings.musicPlaylist = playlist
        changed.push(key)
      } else {
        const coerced = coerceSetting(key, value)
        if (key === 'musicUrl' && coerced !== '' && !isPlayableUrl(coerced)) continue
        if (coerced === undefined) continue
        siteSettings[key] = coerced
        if (isStaleSampleValue(key, coerced)) siteSettings[`${key}${CONFIRMED_SUFFIX}`] = true
        else delete siteSettings[`${key}${CONFIRMED_SUFFIX}`]
        if (key === 'enableRag' && typeof coerced === 'boolean') {
          profileData.chatBotEnabled = coerced
        }
        changed.push(key)
      }
    }

    const data = { ...profileData, siteSettings: JSON.stringify(siteSettings) }
    const profile = existing
      ? await db.profile.update({ where: { id: existing.id }, data })
      : await db.profile.create({ data: { name: 'Gokul Saraswat', ...data } })

    await logOperation({
      action: 'update',
      entityType: 'settings',
      entityId: profile.id,
      details: `Settings updated: ${changed.join(', ') || 'none'}`,
    }).catch(() => {})

    const merged = mergedSettings(profile as Record<string, unknown>)
    // The full record carries admin-only keys (contact email, backup
    // defaults, phone): a chatbot-only caller gets its own keys back.
    const visible = scope.settings
      ? merged
      : Object.fromEntries(Object.entries(merged).filter(([key]) => CHAT_SETTING_KEYS.has(key)))
    return NextResponse.json(visible, { status: existing ? 200 : 201 })
  } catch (error) {
    console.error('Update settings error:', error)
    return NextResponse.json({ error: 'Failed to save settings' }, { status: 500 })
  }
}
