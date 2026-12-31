import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requirePermission } from '@/lib/require-admin'
import { getSiteSettings, parseSiteSettings } from '@/lib/site-settings'
import { boolSetting, stringSetting } from '@/lib/settings-registry'
import { logOperation } from '@/lib/log-operation'

/**
 * Social sync (Settings > Social). Pulls what public APIs allow
 * without tokens and caches it in the settings blob for the public
 * site to render:
 *   - GitHub: user stats + latest public repos (api.github.com)
 *   - YouTube: latest videos from the channel RSS feed
 * X/LinkedIn have no public read API without an access token, so
 * they stay link-only (profile social links) — no fake sync toggle.
 * Admin-triggered (button in Settings > Social); gated by the
 * socialSyncEnabled setting so it can be switched off entirely.
 */

interface GithubCache {
  username: string
  publicRepos: number
  followers: number
  following: number
  repos: { name: string; url: string; description: string; stars: number; language: string }[]
}

interface VideoCache {
  title: string
  url: string
  publishedAt: string
}

async function fetchGithub(username: string): Promise<GithubCache> {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'bestportofolio' }
  const userRes = await fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, {
    headers,
    signal: AbortSignal.timeout(10000),
  })
  if (!userRes.ok) throw new Error(`GitHub user lookup failed (${userRes.status})`)
  const user = (await userRes.json()) as Record<string, unknown>

  const reposRes = await fetch(
    `https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=6`,
    { headers, signal: AbortSignal.timeout(10000) }
  )
  const repos = reposRes.ok ? ((await reposRes.json()) as Record<string, unknown>[]) : []

  return {
    username,
    publicRepos: Number(user.public_repos ?? 0),
    followers: Number(user.followers ?? 0),
    following: Number(user.following ?? 0),
    repos: (Array.isArray(repos) ? repos : []).map((repo) => ({
      name: String(repo.name ?? ''),
      url: String(repo.html_url ?? ''),
      description: String(repo.description ?? ''),
      stars: Number(repo.stargazers_count ?? 0),
      language: String(repo.language ?? ''),
    })),
  }
}

async function fetchYoutube(channelId: string): Promise<VideoCache[]> {
  const res = await fetch(
    `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`,
    { signal: AbortSignal.timeout(10000) }
  )
  if (!res.ok) throw new Error(`YouTube feed lookup failed (${res.status})`)
  const xml = await res.text()
  const videos: VideoCache[] = []
  for (const entry of xml.split('<entry>').slice(1, 7)) {
    const title = /<title>([^<]+)<\/title>/.exec(entry)?.[1] ?? ''
    const id = /<yt:videoId>([^<]+)<\/yt:videoId>/.exec(entry)?.[1] ?? ''
    const publishedAt = /<published>([^<]+)<\/published>/.exec(entry)?.[1] ?? ''
    if (title && id) {
      videos.push({
        title: title.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'"),
        url: `https://www.youtube.com/watch?v=${id}`,
        publishedAt,
      })
    }
  }
  return videos
}

export async function POST(request: NextRequest) {
  const denied = await requirePermission(request, 'settings')
  if (denied) return denied

  const settings = await getSiteSettings()
  if (!boolSetting(settings, 'socialSyncEnabled')) {
    return NextResponse.json(
      { error: 'Social sync is off. Turn it on in Settings > Social first.' },
      { status: 403 }
    )
  }

  const profile = await db.profile.findFirst()
  if (!profile) return NextResponse.json({ error: 'No profile row' }, { status: 404 })

  const result: Record<string, unknown> = {}
  const errors: string[] = []
  const siteSettings = parseSiteSettings(profile.siteSettings)

  const username =
    stringSetting(settings, 'githubUsername') ||
    String(settings.githubUrl ?? '').replace(/\/$/, '').split('/').pop() ||
    ''
  if (username) {
    try {
      const github = await fetchGithub(username)
      siteSettings.githubStatsCache = JSON.stringify(github)
      result.github = { publicRepos: github.publicRepos, followers: github.followers, repos: github.repos.length }
    } catch (error) {
      errors.push(error instanceof Error ? error.message : 'GitHub sync failed')
    }
  }

  const channelId = stringSetting(settings, 'youtubeChannelId')
  if (channelId) {
    try {
      const videos = await fetchYoutube(channelId)
      siteSettings.latestVideosCache = JSON.stringify(videos)
      result.youtube = { videos: videos.length }
    } catch (error) {
      errors.push(error instanceof Error ? error.message : 'YouTube sync failed')
    }
  }

  if (!username && !channelId) {
    return NextResponse.json(
      { error: 'Set a GitHub username or YouTube channel ID first.' },
      { status: 400 }
    )
  }

  siteSettings.socialSyncedAt = new Date().toISOString()
  await db.profile.update({
    where: { id: profile.id },
    data: { siteSettings: JSON.stringify(siteSettings) },
  })
  await logOperation({
    action: 'social-sync',
    entityType: 'settings',
    entityId: profile.id,
    details: `Social sync: ${JSON.stringify(result)}${errors.length ? ` errors: ${errors.join('; ')}` : ''}`,
  }).catch(() => {})

  return NextResponse.json({ syncedAt: siteSettings.socialSyncedAt, ...result, errors })
}
