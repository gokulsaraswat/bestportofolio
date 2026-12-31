import { SITE_URL } from '@/lib/site-url'
import { getSiteSettings } from '@/lib/site-settings'
import { boolSetting, stringSetting } from '@/lib/settings-registry'

export const dynamic = 'force-dynamic'

/** llms.txt — same facts as the site, for AI crawlers. */
export async function GET() {
  const settings = await getSiteSettings()
  if (!boolSetting(settings, 'enableLlmsTxt')) {
    return new Response('Not found', { status: 404 })
  }
  // Single-line heading: stored newlines must not inject fake sections.
  const oneLine = (v: string) => v.replace(/\s+/g, ' ').trim()
  const name = oneLine(typeof settings.name === 'string' && settings.name ? settings.name : 'Gokul Saraswat')
  const title = oneLine(stringSetting(settings, 'title'))
  // Disabled sections are not advertised: llms.txt must match the site
  // visitors (and crawlers following these links) actually get.
  const pages: string[] = [`- [Home](${SITE_URL}/): featured systems, stack, writing and courses`]
  pages.push(`- [About](${SITE_URL}/about): story and experience`)
  if (boolSetting(settings, 'enableProjects')) pages.push(`- [Projects](${SITE_URL}/projects): systems built, with architecture notes`)
  if (boolSetting(settings, 'enableProjects')) pages.push(`- [GATE 2027 CS + DA](${SITE_URL}/projects/gate-2027-cs-da): personal GATE prep tracker — syllabus, PYQs, tests, progress (writer: Gokul Saraswat)`)
  if (boolSetting(settings, 'enableBlog')) pages.push(`- [Blog](${SITE_URL}/blog): articles and notes`)
  if (boolSetting(settings, 'enableCourses')) pages.push(`- [Courses](${SITE_URL}/courses): structured learning paths`)
  if (boolSetting(settings, 'enableSnippets')) pages.push(`- [Snippets](${SITE_URL}/snippets): reusable code`)
  pages.push(`- [Contact](${SITE_URL}/contact): get in touch`)
  const feeds: string[] = []
  if (boolSetting(settings, 'enableRss') && boolSetting(settings, 'enableBlog')) feeds.push(`- [RSS](${SITE_URL}/feed.xml)`)
  if (boolSetting(settings, 'enableJsonFeed') && boolSetting(settings, 'enableBlog')) feeds.push(`- [JSON Feed](${SITE_URL}/feed.json)`)
  feeds.push(`- [Sitemap](${SITE_URL}/sitemap.xml)`)
  const body = `# ${name} — ${title}

> APIs and services that stay up when traffic doesn't stay down:
> microservices, Kafka, Redis and system design.

## Pages
${pages.join('\n')}

## Feeds
${feeds.join('\n')}
`
  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
    },
  })
}
