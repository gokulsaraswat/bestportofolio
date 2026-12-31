import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/site-url'
import { getSiteSettings } from '@/lib/site-settings'
import { boolSetting, stringSetting } from '@/lib/settings-registry'

/** robots.txt from admin SEO settings (Settings > SEO). */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const settings = await getSiteSettings()
  let origin = SITE_URL
  try {
    const url = new URL(stringSetting(settings, 'siteUrl'))
    if (url.protocol === 'https:') origin = url.origin
  } catch { /* keep live origin */ }
  if (!boolSetting(settings, 'robotsIndex')) {
    return { rules: { userAgent: '*', disallow: '/' } }
  }
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/admin-access-denied', '/api/'] },
    sitemap: `${origin}/sitemap.xml`,
  }
}
