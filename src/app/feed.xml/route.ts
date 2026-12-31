import { db } from '@/lib/db'
import { SITE_URL } from '@/lib/site-url'
import { getSiteSettings } from '@/lib/site-settings'
import { boolSetting, stringSetting } from '@/lib/settings-registry'
import { HIDDEN_PUBLIC_SLUGS } from '@/lib/public-content'

export const dynamic = 'force-dynamic'

function esc(value: string): string {
  return value
    // Control chars pasted into a title make the whole feed invalid XML.
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\uFFFE\uFFFF]/g, '')
    .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** RSS 2.0 for published writing — generated from the same DB source. */
export async function GET() {
  const settings = await getSiteSettings()
  if (!boolSetting(settings, 'enableRss') || !boolSetting(settings, 'enableBlog')) {
    return new Response('Not found', { status: 404 })
  }
  const now = new Date()
  const blogs = await db.blogPost
    .findMany({
      where: { slug: { notIn: [...HIDDEN_PUBLIC_SLUGS.blogs] }, OR: [{ published: true }, { scheduledAt: { lte: now } }] },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: { title: true, slug: true, excerpt: true, createdAt: true },
    })
    .catch(() => [])

  const items = blogs
    .map(
      (blog) => `    <item>
      <title>${esc(blog.title)}</title>
      <link>${SITE_URL}/blog/${esc(encodeURIComponent(blog.slug))}</link>
      <guid isPermaLink="true">${SITE_URL}/blog/${esc(encodeURIComponent(blog.slug))}</guid>
      <description>${esc(blog.excerpt || '')}</description>
      <pubDate>${new Date(blog.createdAt).toUTCString()}</pubDate>
    </item>`,
    )
    .join('\n')

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Gokul Saraswat — Writing</title>
    <link>${SITE_URL}/blog</link>
    <description>Backend SDE — Java / Spring Boot. Notes on APIs, microservices and system design.</description>
    <language>en</language>${blogs[0] ? `
    <lastBuildDate>${new Date(blogs[0].createdAt).toUTCString()}</lastBuildDate>` : ''}
${items}
  </channel>
</rss>`

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      // Feed readers poll: a minute of shared cache spares the DB query
      // per poll; stale-while-revalidate keeps it fresh after that.
      'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
    },
  })
}
