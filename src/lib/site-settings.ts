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
import { db } from '@/lib/db'

export function parseSiteSettings(raw: string | null | undefined): Record<string, unknown> {
  if (!raw) return {}
  try {
    const parsed = JSON.parse(raw)
    return typeof parsed === 'object' && parsed !== null ? parsed : {}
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
export async function getFeatureToggles(): Promise<FeatureToggles | null> {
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
}
