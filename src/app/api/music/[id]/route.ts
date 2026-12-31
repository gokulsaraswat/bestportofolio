import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { parseSiteSettings } from '@/lib/site-settings'
import { isDataAudioUrl, sanitizeMusicPlaylist } from '@/lib/music'

/**
 * Streams an admin-uploaded track (stored as a data:audio URL inside the
 * siteSettings blob) as real audio bytes, so public settings responses
 * only carry this short URL instead of megabytes of base64.
 * Supports Range (seeking) and long caching keyed by track id; the id
 * changes when the admin re-uploads, and SWR bounds staleness otherwise.
 * Only enabled tracks are served, and only while music is not disabled.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  try {
    const profile = await db.profile.findFirst({ select: { siteSettings: true } })
    const settings = parseSiteSettings(profile?.siteSettings)
    if (settings.enableMusic === false) {
      return NextResponse.json({ error: 'Music is disabled' }, { status: 404 })
    }
    const track = sanitizeMusicPlaylist(settings.musicPlaylist)?.find(
      (t) => t.id === id && t.enabled && isDataAudioUrl(t.url),
    )
    if (!track) {
      return NextResponse.json({ error: 'Track not found' }, { status: 404 })
    }

    const match = /^data:(audio\/[a-z0-9.+-]+);base64,([\s\S]+)$/i.exec(track.url)
    if (!match) {
      return NextResponse.json({ error: 'Track not found' }, { status: 404 })
    }
    const bytes = Buffer.from(match[2].replace(/\s/g, ''), 'base64')
    const total = bytes.length
    const headers: Record<string, string> = {
      'Content-Type': match[1],
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
    }

    const range = request.headers.get('range')
    const rangeMatch = range ? /^bytes=(\d*)-(\d*)$/.exec(range.trim()) : null
    if (rangeMatch && (rangeMatch[1] || rangeMatch[2])) {
      let start: number
      let end: number
      if (!rangeMatch[1]) {
        // Suffix range: last N bytes.
        const suffix = Number(rangeMatch[2])
        start = Math.max(0, total - suffix)
        end = total - 1
      } else {
        start = Number(rangeMatch[1])
        end = rangeMatch[2] ? Math.min(Number(rangeMatch[2]), total - 1) : total - 1
      }
      if (start > end || start >= total) {
        return new NextResponse(null, {
          status: 416,
          headers: { ...headers, 'Content-Range': `bytes */${total}` },
        })
      }
      const slice = bytes.subarray(start, end + 1)
      return new NextResponse(new Uint8Array(slice), {
        status: 206,
        headers: {
          ...headers,
          'Content-Range': `bytes ${start}-${end}/${total}`,
          'Content-Length': String(slice.length),
        },
      })
    }

    return new NextResponse(new Uint8Array(bytes), {
      headers: { ...headers, 'Content-Length': String(total) },
    })
  } catch (error) {
    console.error('Music track error:', error)
    return NextResponse.json({ error: 'Failed to load track' }, { status: 500 })
  }
}
