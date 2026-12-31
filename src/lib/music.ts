/**
 * Music playlist model + validation, shared by the player (client),
 * the admin playlist manager (client) and /api/settings (server).
 *
 * Storage is additive: the playlist lives as `musicPlaylist` inside the
 * existing Profile.siteSettings JSON blob, so no Prisma migration is
 * needed and backup/restore (which copies the whole Profile row incl.
 * the blob) carries it automatically. Old backups without the key
 * restore exactly as before.
 *
 * A track URL is one of:
 *  - a same-origin path ("/background-music.mp3")
 *  - an https:// direct audio link
 *  - a data:audio/...;base64 upload (small files only; the public
 *    settings response rewrites these to /api/music/<id> so the audio
 *    bytes never ride along in every visitor's settings fetch)
 */

import { safeEmbedUrl } from './safe-url'

export interface MusicTrack {
  id: string
  title: string
  artist: string
  url: string
  enabled: boolean
}

export const MAX_TRACKS = 50
export const MAX_TITLE_LEN = 120
export const MAX_ARTIST_LEN = 120
/** ~1.5 MB binary file as base64. Links are preferred for anything bigger. */
export const MAX_DATA_URL_LEN = 2_100_000
export const MAX_UPLOAD_BYTES = 1_500_000
export const MAX_LINK_URL_LEN = 2048

export const BUILTIN_TRACKS: MusicTrack[] = [
  {
    id: 'builtin-background',
    title: 'Background Music',
    artist: 'Gokul Saraswat — portfolio',
    url: '/background-music.mp3',
    enabled: true,
  },
  {
    id: 'builtin-raone',
    title: 'Ra.One Theme',
    artist: 'Gokul Saraswat — portfolio',
    url: '/background-music-raone.mp3',
    enabled: true,
  },
]

const DATA_AUDIO_RE = /^data:audio\/[a-z0-9.+-]+;base64,[a-z0-9+/=\s]+$/i

export function isDataAudioUrl(url: string): boolean {
  return DATA_AUDIO_RE.test(url)
}

/** A URL the <audio> element may load. Rejects javascript:/data:text etc. */
export function isPlayableUrl(url: unknown): url is string {
  if (typeof url !== 'string' || !url) return false
  if (url.startsWith('/')) {
    // `/\evil.example/x.mp3` resolves protocol-relative in browsers, and
    // whitespace/control chars get stripped by the URL parser.
    return !url.startsWith('//') && !/[\s\\\u0000-\u001f\u007f]/.test(url) && url.length <= MAX_LINK_URL_LEN
  }
  // Bare `https://`, credentialed and non-DNS hosts are not playable links.
  if (url.startsWith('https://')) return safeEmbedUrl(url) !== null && url.length <= MAX_LINK_URL_LEN
  if (isDataAudioUrl(url)) return url.length <= MAX_DATA_URL_LEN
  return false
}

function cleanId(raw: unknown, index: number): string {
  if (typeof raw === 'string') {
    const id = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64)
    if (id) return id
  }
  return `track-${index + 1}`
}

/**
 * Normalise untrusted playlist input (admin save, stored blob, backup).
 * Invalid tracks are dropped, strings trimmed/capped, duplicate ids
 * made unique. Returns null when the input is not an array at all, so
 * callers can tell "no playlist configured" from "empty playlist".
 */
export function sanitizeMusicPlaylist(input: unknown): MusicTrack[] | null {
  if (!Array.isArray(input)) return null
  const seen = new Set<string>()
  const tracks: MusicTrack[] = []
  for (const [index, raw] of input.entries()) {
    if (tracks.length >= MAX_TRACKS) break
    if (typeof raw !== 'object' || raw === null) continue
    const t = raw as Record<string, unknown>
    if (!isPlayableUrl(t.url)) continue
    let id = cleanId(t.id, index)
    while (seen.has(id)) id = `${id}-${index + 1}`
    seen.add(id)
    tracks.push({
      id,
      title:
        typeof t.title === 'string' && t.title.trim()
          ? t.title.trim().slice(0, MAX_TITLE_LEN)
          : 'Untitled track',
      artist: typeof t.artist === 'string' ? t.artist.trim().slice(0, MAX_ARTIST_LEN) : '',
      url: t.url,
      enabled: t.enabled !== false,
    })
  }
  return tracks
}

export interface MusicSettingsLike {
  enableMusic?: unknown
  musicUrl?: unknown
  musicPlaylist?: unknown
  musicDefaultVolume?: unknown
}

/**
 * Effective visitor playlist. Precedence:
 *  1. admin playlist (present as an array): enabled tracks only —
 *     an explicitly empty/all-disabled playlist means no player.
 *  2. legacy single musicUrl.
 *  3. built-in tracks shipped in public/.
 */
export function resolvePlaylist(settings: MusicSettingsLike | null | undefined): MusicTrack[] {
  const playlist = sanitizeMusicPlaylist(settings?.musicPlaylist)
  if (playlist) return playlist.filter((t) => t.enabled)
  if (isPlayableUrl(settings?.musicUrl)) {
    // Legacy URL pointing at a built-in file (the live DB does exactly
    // this) upgrades to the full built-in playlist, that track first,
    // so next/prev/list work without an admin re-save.
    const builtin = BUILTIN_TRACKS.find((t) => t.url === settings.musicUrl)
    if (builtin) return [builtin, ...BUILTIN_TRACKS.filter((t) => t.id !== builtin.id)]
    return [
      {
        id: 'legacy-music-url',
        title: 'Background Music',
        artist: 'Gokul Saraswat — portfolio',
        url: settings.musicUrl,
        enabled: true,
      },
    ]
  }
  return BUILTIN_TRACKS
}

/** Playlist as the admin editor should start from (all tracks, incl. disabled). */
export function editorPlaylist(settings: MusicSettingsLike | null | undefined): MusicTrack[] {
  const playlist = sanitizeMusicPlaylist(settings?.musicPlaylist)
  if (playlist) return playlist
  return resolvePlaylist(settings).map((t) => ({ ...t }))
}

export function sanitizeDefaultVolume(input: unknown): number | null {
  if (typeof input !== 'number' || !Number.isFinite(input)) return null
  return Math.min(1, Math.max(0, input))
}
