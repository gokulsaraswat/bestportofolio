/**
 * Card media previews (Ft): courses are video-first (GIF/thumbnail
 * preview, click plays — any YouTube video or playlist), projects are
 * photo-first (hold 1s / tap play loads the GIF/video). Pure parsers,
 * no network: YouTube thumbnails come from i.ytimg.com by id.
 */

export interface YouTubeRef {
  videoId: string | null
  playlistId: string | null
}

const YT_ID = /^[A-Za-z0-9_-]{6,20}$/
const YT_LIST = /^[A-Za-z0-9_-]{10,64}$/

/** Parse watch / youtu.be / shorts / embed / playlist YouTube URLs. */
export function parseYouTube(raw: string | null | undefined): YouTubeRef | null {
  if (!raw || typeof raw !== 'string') return null
  let url: URL
  try {
    url = new URL(raw.trim())
  } catch {
    return null
  }
  const host = url.hostname.replace(/^www\.|^m\./, '')
  if (host !== 'youtube.com' && host !== 'youtu.be' && host !== 'youtube-nocookie.com') return null
  const list = url.searchParams.get('list')
  const playlistId = list && YT_LIST.test(list) ? list : null
  let videoId: string | null = null
  if (host === 'youtu.be') {
    const id = url.pathname.split('/').filter(Boolean)[0] ?? ''
    if (YT_ID.test(id)) videoId = id
  } else {
    const v = url.searchParams.get('v')
    if (v && YT_ID.test(v)) videoId = v
    if (!videoId) {
      const parts = url.pathname.split('/').filter(Boolean)
      if ((parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live') && parts[1] && YT_ID.test(parts[1])) {
        videoId = parts[1]
      }
    }
  }
  if (!videoId && !playlistId) return null
  return { videoId, playlistId }
}

/** First playable URL from an embeds field (lines / commas / spaces). */
export function firstEmbedUrl(embeds: string | null | undefined): string {
  if (!embeds) return ''
  for (const part of embeds.split(/[\s,]+/)) {
    const candidate = part.trim()
    if (/^https?:\/\//i.test(candidate)) return candidate
  }
  return ''
}

export function isVideoFile(src: string): boolean {
  return /\.(mp4|webm|mov)(\?|#|$)/i.test(src)
}

export function isGif(src: string): boolean {
  return /\.gif(\?|#|$)/i.test(src)
}

/** Animated-feeling preview still: YouTube poster frame by id. */
export function youtubeThumb(ref: YouTubeRef): string {
  return ref.videoId ? `https://i.ytimg.com/vi/${ref.videoId}/hqdefault.jpg` : ''
}

/** Click-to-play embed: single video, playlist, or video-in-playlist. */
export function youtubeEmbedUrl(ref: YouTubeRef): string {
  const params = new URLSearchParams({ autoplay: '1', rel: '0', playsinline: '1' })
  if (ref.playlistId) params.set('list', ref.playlistId)
  if (ref.videoId) return `https://www.youtube-nocookie.com/embed/${ref.videoId}?${params}`
  params.set('listType', 'playlist')
  return `https://www.youtube-nocookie.com/embed/videoseries?${params}`
}
