import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getFeatureToggles, getSiteSettings } from '@/lib/site-settings'
import { boolSetting } from '@/lib/settings-registry'

export const dynamic = 'force-dynamic'

/**
 * GET /api/health — public uptime/status probe. Reports only whether
 * the app and DB respond and which public features are enabled; no
 * private data, counts, or env details. Admin can hide it entirely
 * with the enableHealthEndpoint setting (then it 404s).
 */
export async function GET() {
  const settings = await getSiteSettings()
  if (!boolSetting(settings, 'enableHealthEndpoint')) {
    return new Response('Not found', { status: 404 })
  }
  const [dbOk, toggles] = await Promise.all([
    db.profile.findFirst({ select: { id: true } }).then(() => true).catch(() => false),
    getFeatureToggles(),
  ])
  const body = {
    ok: dbOk,
    database: dbOk ? 'up' : 'down',
    features: {
      blog: boolSetting(settings, 'enableBlog'),
      projects: boolSetting(settings, 'enableProjects'),
      courses: boolSetting(settings, 'enableCourses'),
      snippets: boolSetting(settings, 'enableSnippets'),
      contact: toggles?.contactEnabled === true,
      comments: toggles?.commentsEnabled === true,
      chat: toggles?.chatEnabled === true,
      music: boolSetting(settings, 'enableMusic'),
      rss: boolSetting(settings, 'enableRss'),
      jsonFeed: boolSetting(settings, 'enableJsonFeed'),
      pwa: boolSetting(settings, 'enablePwa'),
      readingList: boolSetting(settings, 'enableReadingList'),
      listen: boolSetting(settings, 'enableListen'),
      savedExport: boolSetting(settings, 'enableSavedExport'),
      savedSort: boolSetting(settings, 'enableSavedSort'),
      recentlyViewed: boolSetting(settings, 'enableRecentlyViewed'),
      heroBackground: boolSetting(settings, 'showHero'),
      stackMarquee: boolSetting(settings, 'enableStackMarquee'),
      listFilters: boolSetting(settings, 'showListFilters'),
      pagination: boolSetting(settings, 'enablePagination'),
      sampleContent: boolSetting(settings, 'showSampleContent'),
      printView: boolSetting(settings, 'enablePrintView'),
    },
    time: new Date().toISOString(),
  }
  return NextResponse.json(body, {
    status: dbOk ? 200 : 503,
    headers: { 'Cache-Control': 'no-store' },
  })
}
