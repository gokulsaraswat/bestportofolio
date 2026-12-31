import { db } from '@/lib/db'
import { SITE_URL } from '@/lib/site-url'
import { getSiteSettings } from '@/lib/site-settings'
import { boolSetting } from '@/lib/settings-registry'
import { HIDDEN_PUBLIC_SLUGS } from '@/lib/public-content'

export const dynamic = 'force-dynamic'

/** JSON Feed 1.1 for published writing — same DB source as /feed.xml. */
export async function GET() {
  const settings = await getSiteSettings()
  if (!boolSetting(settings, 'enableJsonFeed') || !boolSetting(settings, 'enableBlog')) {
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

  const feed = {
    version: 'https://jsonfeed.org/version/1.1',
    title: 'Gokul Saraswat — Writing',
    home_page_url: `${SITE_URL}/blog`,
    feed_url: `${SITE_URL}/feed.json`,
    description: 'Backend SDE — Java / Spring Boot. Notes on APIs, microservices and system design.',
    language: 'en',
    items: blogs.map((blog) => {
      const url = `${SITE_URL}/blog/${encodeURIComponent(blog.slug)}`
      return {
        id: url,
        url,
        title: blog.title,
        summary: blog.excerpt || '',
        date_published: new Date(blog.createdAt).toISOString(),
      }
    }),
  }

  return new Response(JSON.stringify(feed), {
    headers: {
      'Content-Type': 'application/feed+json; charset=utf-8',
      'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
    },
  })
}
