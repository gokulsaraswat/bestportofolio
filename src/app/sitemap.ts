import { db } from '@/lib/db'
import type { MetadataRoute } from 'next'

import { SITE_URL } from '@/lib/site-url'
import { getSiteSettings } from '@/lib/site-settings'
import { boolSetting, stringSetting } from '@/lib/settings-registry'
import { HIDDEN_PUBLIC_SLUGS } from '@/lib/public-content'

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
  const [blogs, projects, courses, snippets] = await Promise.all([
    db.blogPost.findMany({ where: { published: true, slug: { notIn: [...HIDDEN_PUBLIC_SLUGS.blogs] } }, select: { slug: true, updatedAt: true } }),
    db.project.findMany({ where: { slug: { notIn: [...HIDDEN_PUBLIC_SLUGS.projects] } }, select: { slug: true, updatedAt: true } }),
    db.course.findMany({ select: { slug: true, updatedAt: true } }),
    db.codeSnippet.findMany({ where: { published: true, slug: { notIn: [...HIDDEN_PUBLIC_SLUGS.snippets] } }, select: { slug: true, updatedAt: true } }),
  ])

  // Use the most recent content update as the last-modified date for listing pages
  const allUpdateTimes = [
    ...blogs.map(b => b.updatedAt),
    ...projects.map(p => p.updatedAt),
    ...courses.map(c => c.updatedAt),
    ...snippets.map(s => s.updatedAt),
  ]
  const lastContentUpdate = allUpdateTimes.length > 0
    ? new Date(Math.max(...allUpdateTimes.map(d => new Date(d).getTime())))
    : new Date()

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
    url: `${BASE_URL}/blog/${b.slug}`,
    lastModified: new Date(b.updatedAt),
    changeFrequency: 'monthly' as const,
    priority: 0.7,
  }))

  const projectPages: MetadataRoute.Sitemap = projects.map(p => ({
    url: `${BASE_URL}/projects/${p.slug}`,
    lastModified: new Date(p.updatedAt),
    changeFrequency: 'monthly' as const,
    priority: 0.7,
  }))

  const coursePages: MetadataRoute.Sitemap = courses.map(c => ({
    url: `${BASE_URL}/courses/${c.slug}`,
    lastModified: new Date(c.updatedAt),
    changeFrequency: 'monthly' as const,
    priority: 0.7,
  }))

  const snippetPages: MetadataRoute.Sitemap = snippets.map(s => ({
    url: `${BASE_URL}/snippets?view=${s.slug}`,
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
