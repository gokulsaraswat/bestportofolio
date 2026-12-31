/**
 * Server-side feature-toggle checks.
 *
 * The toggles live in two places (historical): `Profile.chatBotEnabled` is a
 * column, the rest are keys in the `Profile.siteSettings` JSON blob written by
 * PUT /api/settings. Until now only the client honoured them, so a direct API
 * call bypassed a disabled contact form / comments / chat. Public write
 * routes now check here before doing any work.
 *
 * Semantics match the settings UI defaults (profile-settings.tsx):
 *   - enableContact / enableComments default ON: blocked only when the admin
 *     explicitly stored `false` (an unset key keeps today's behaviour).
 *   - Chat defaults OFF: it runs only when `chatBotEnabled` is explicitly
 *     true (same rule as GET /api/chat-status) AND `enableRag` was not
 *     explicitly stored `false`.
 */
import { cache } from 'react'
import { db } from '@/lib/db'
import { boolSetting, resolveStaleSamples, type SiteSettingKey } from '@/lib/settings-registry'

export function parseSiteSettings(
  raw: string | null | undefined,
  keepMarkers = false
): Record<string, unknown> {
  if (!raw) return {}
  try {
    const parsed = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return {}
    // Unconfirmed stale sample values read as unset (registry defaults
    // apply); see STALE_SAMPLE_VALUES in settings-registry.
    return resolveStaleSamples(parsed as Record<string, unknown>, keepMarkers)
  } catch {
    return {}
  }
}

export interface FeatureToggles {
  contactEnabled: boolean
  commentsEnabled: boolean
  chatEnabled: boolean
}

/**
 * Reads the toggles from the single Profile row. Returns null when the read
 * itself fails, so callers can choose: contact/comments proceed (their own
 * DB write will fail anyway if the DB is down, and a settings hiccup must not
 * silently eat visitor messages), chat fails closed (it spends Gemini quota
 * and /api/chat-status already reports disabled on error).
 * A missing Profile row is not an error: contact/comments on, chat off.
 */
// React cache(): one Profile read per request even when layout metadata,
// viewport, section guards and the page all ask (was 3+ DB round-trips).
export const getFeatureToggles = cache(async (): Promise<FeatureToggles | null> => {
  try {
    const profile = await db.profile.findFirst({
      select: { chatBotEnabled: true, siteSettings: true },
    })
    const settings = parseSiteSettings(profile?.siteSettings)
    return {
      contactEnabled: settings.enableContact !== false,
      commentsEnabled: settings.enableComments !== false,
      chatEnabled: profile?.chatBotEnabled === true && settings.enableRag !== false,
    }
  } catch (error) {
    console.error('Feature toggle read error:', error)
    return null
  }
})

/**
 * Full settings record (siteSettings blob + profile identity fields)
 * for server consumers: metadata, manifest, sitemap, section guards.
 * Returns {} on DB failure so public pages fall back to registry
 * defaults instead of erroring.
 */
export const getSiteSettings = cache(async (): Promise<Record<string, unknown>> => {
  try {
    const profile = await db.profile.findFirst()
    if (!profile) return {}
    return resolveStaleSamples({
      ...parseSiteSettings(profile.siteSettings, true),
      name: profile.name,
      shortname: profile.shortname,
      occupation: profile.occupation,
      company: profile.company,
      email: profile.email,
      location: profile.location,
      bio: profile.bio,
      tagline: profile.tagline,
      avatarUrl: profile.avatar,
      resumeUrl: profile.resumeUrl,
      githubUrl: profile.github,
      linkedinUrl: profile.linkedin,
      twitterUrl: profile.twitter,
      chatBotEnabled: profile.chatBotEnabled,
      heroTypingLines: profile.typingLines,
    }, true)
  } catch (error) {
    console.error('Site settings read error:', error)
    return {}
  }
})

/** True when a section/feature toggle is on (registry default if unset). */
export async function isSettingEnabled(key: SiteSettingKey): Promise<boolean> {
  return boolSetting(await getSiteSettings(), key)
}
