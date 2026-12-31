import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requirePermission } from '@/lib/require-admin'
import { parseSiteSettings } from '@/lib/site-settings'
import { publicCacheHeaders } from '@/lib/cache-headers'
import { logOperation } from '@/lib/log-operation'
import { isDataAudioUrl, isPlayableUrl, sanitizeMusicPlaylist } from '@/lib/music'
import {
  SITE_SETTINGS,
  PROFILE_FIELD_MAP,
  PUBLIC_PROFILE_KEYS,
  coerceSetting,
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

function mergedSettings(profile: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {
    ...parseSiteSettings(profile.siteSettings as string),
  }
  for (const [settingsKey, profileField] of Object.entries(PROFILE_FIELD_MAP)) {
    const val = profile[profileField]
    if (val !== undefined && val !== null && val !== '' && val !== '[]' && val !== '{}') {
      result[settingsKey] = val
    }
  }
  return result
}

export async function GET(request: NextRequest) {
  try {
    const profile = await db.profile.findFirst()
    if (!profile) return NextResponse.json({})

    const result = mergedSettings(profile as Record<string, unknown>)

    if (await requirePermission(request, 'settings')) {
      const showContactEmail = result.showContactEmail === true
      const showPhone = result.showPhone !== false
      for (const key of Object.keys(result)) {
        const def = (SITE_SETTINGS as Record<string, { public: boolean }>)[key]
        const isPublic =
          (def?.public ?? false) ||
          PUBLIC_PROFILE_KEYS.has(key) ||
          (key === 'contactEmail' && showContactEmail) ||
          (key === 'phone' && showPhone)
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
    return NextResponse.json({}, { status: 200 })
  }
}

export async function PUT(request: NextRequest) {
  const denied = await requirePermission(request, 'settings')
  if (denied) return denied

  try {
    const body = (await request.json()) as Record<string, unknown>
    const existing = await db.profile.findFirst()

    const profileData: Record<string, unknown> = {}
    const siteSettings = parseSiteSettings(existing?.siteSettings)
    const changed: string[] = []

    for (const [key, value] of Object.entries(body)) {
      if (PROFILE_FIELD_MAP[key]) {
        // Profile columns: strings, except the chat boolean.
        if (key === 'chatBotEnabled') {
          if (typeof value !== 'boolean') continue
          profileData.chatBotEnabled = value
          // Keep the legacy enableRag twin in sync: one chat, one truth.
          siteSettings.enableRag = value
        } else {
          if (typeof value !== 'string') continue
          profileData[PROFILE_FIELD_MAP[key]] = value.slice(0, 20000)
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

    return NextResponse.json(mergedSettings(profile as Record<string, unknown>), {
      status: existing ? 200 : 201,
    })
  } catch (error) {
    console.error('Update settings error:', error)
    return NextResponse.json({ error: 'Failed to save settings' }, { status: 500 })
  }
}
