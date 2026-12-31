import { db } from '@/lib/db'
import type { MetadataRoute } from 'next'

import { SITE_URL } from '@/lib/site-url'
import { getSiteSettings } from '@/lib/site-settings'
import { boolSetting, stringSetting } from '@/lib/settings-registry'
import { HIDDEN_PUBLIC_SLUGS } from '@/lib/public-content'
import { GATE_SLUG } from '@/lib/gate-project'

export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const settings = await getSiteSettings()
  if (!boolSetting(settings, 'robotsIndex')) return []
  let BASE_URL = SITE_URL
  try {
    const url = new URL(stringSetting(settings, 'siteUrl'))
    if (url.protocol === 'https:') BASE_URL = url.origin
  } catch { /* keep live origin */ }
  const on = (key: Parameters<typeof boolSetting>[1]) => boolSetting(settings, key)
  // A DB blip must not 500 the sitemap: fall back to the static pages.
  const now = new Date()
  const [blogs, projects, courses, snippets] = await Promise.all([
    // Scheduled-live rows (published=false, scheduledAt passed) are public
    // on the site/feed; published:true alone dropped them from the sitemap.
    db.blogPost.findMany({ take: 10000, where: { slug: { notIn: [...HIDDEN_PUBLIC_SLUGS.blogs] }, OR: [{ published: true }, { scheduledAt: { lte: now } }] }, select: { slug: true, updatedAt: true } }).catch(() => []),
    db.project.findMany({ take: 10000, where: { slug: { notIn: [...HIDDEN_PUBLIC_SLUGS.projects] } }, select: { slug: true, updatedAt: true } }).catch(() => []),
    db.course.findMany({ take: 10000, select: { slug: true, updatedAt: true } }).catch(() => []),
    db.codeSnippet.findMany({ take: 10000, where: { slug: { notIn: [...HIDDEN_PUBLIC_SLUGS.snippets] }, OR: [{ published: true }, { scheduledAt: { lte: now } }] }, select: { slug: true, updatedAt: true } }).catch(() => []),
  ])

  // Use the most recent content update as the last-modified date for listing pages
  const allUpdateTimes = [
    ...blogs.map(b => b.updatedAt),
    ...projects.map(p => p.updatedAt),
    ...courses.map(c => c.updatedAt),
    ...snippets.map(s => s.updatedAt),
  ]
  // Loop, not Math.max(...spread): tens of thousands of rows overflow
  // the argument stack and 500 the sitemap.
  let lastMs = 0
  for (const d of allUpdateTimes) {
    const t = new Date(d).getTime()
    if (Number.isFinite(t) && t > lastMs) lastMs = t
  }
  const lastContentUpdate = lastMs > 0 ? new Date(lastMs) : new Date()

  const staticPages: MetadataRoute.Sitemap = [
    { url: BASE_URL, lastModified: lastContentUpdate, changeFrequency: 'weekly', priority: 1 },
    { url: `${BASE_URL}/about`, lastModified: lastContentUpdate, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${BASE_URL}/projects`, lastModified: lastContentUpdate, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${BASE_URL}/blog`, lastModified: lastContentUpdate, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${BASE_URL}/courses`, lastModified: lastContentUpdate, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${BASE_URL}/snippets`, lastModified: lastContentUpdate, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${BASE_URL}/contact`, lastModified: lastContentUpdate, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${BASE_URL}/privacy`, lastModified: lastContentUpdate, changeFrequency: 'yearly', priority: 0.3 },
  ]

  const blogPages: MetadataRoute.Sitemap = blogs.map(b => ({
    url: `${BASE_URL}/blog/${encodeURIComponent(b.slug)}`,
    lastModified: new Date(b.updatedAt),
    changeFrequency: 'monthly' as const,
    priority: 0.7,
  }))

  const projectPages: MetadataRoute.Sitemap = projects.map(p => ({
    url: `${BASE_URL}/projects/${encodeURIComponent(p.slug)}`,
    lastModified: new Date(p.updatedAt),
    changeFrequency: 'monthly' as const,
    priority: 0.7,
  }))

  // Built-in GATE project is public from code until its DB row lands.
  if (!projects.some((p) => p.slug === GATE_SLUG)) {
    projectPages.push({
      url: `${BASE_URL}/projects/${GATE_SLUG}`,
      lastModified: lastContentUpdate,
      changeFrequency: 'monthly',
      priority: 0.8,
    })
  }

  const coursePages: MetadataRoute.Sitemap = courses.map(c => ({
    url: `${BASE_URL}/courses/${encodeURIComponent(c.slug)}`,
    lastModified: new Date(c.updatedAt),
    changeFrequency: 'monthly' as const,
    priority: 0.7,
  }))

  const snippetPages: MetadataRoute.Sitemap = snippets.map(s => ({
    url: `${BASE_URL}/snippets?view=${encodeURIComponent(s.slug)}`,
    lastModified: new Date(s.updatedAt),
    changeFrequency: 'monthly' as const,
    priority: 0.6,
  }))

  const sectionOn: Record<string, boolean> = {
    '/about': on('enableAbout'),
    '/projects': on('enableProjects'),
    '/blog': on('enableBlog'),
    '/courses': on('enableCourses'),
    '/snippets': on('enableSnippets'),
    '/contact': on('enableContact'),
  }
  return [
    ...staticPages.filter((page) => {
      const path = page.url.replace(BASE_URL, '') || '/'
      return sectionOn[path] !== false
    }),
    ...(on('enableBlog') ? blogPages : []),
    ...(on('enableProjects') ? projectPages : []),
    ...(on('enableCourses') ? coursePages : []),
    ...(on('enableSnippets') ? snippetPages : []),
  ]
}
