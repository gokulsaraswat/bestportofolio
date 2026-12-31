/**
 * Canonical site origin — single source of truth for metadataBase,
 * sitemap, JSON-LD and OG URLs.
 *
 * The custom domain (gokulsaraswat.com) does not currently resolve to
 * this deployment, so canonical/sitemap URLs pointing there sent
 * crawlers to a dead host. Default to the live Vercel origin; set
 * NEXT_PUBLIC_SITE_URL when the custom domain is connected and the
 * whole site follows with no code change.
 */
function resolveSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL
  if (raw) {
    try {
      const url = new URL(raw)
      const localHttp =
        url.protocol === 'http:' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1')
      // Origin only: a path/query/credentials in the env value would
      // corrupt every canonical/sitemap URL built from it, and an
      // unparseable value crashed metadataBase site-wide.
      if (url.protocol === 'https:' || localHttp) return url.origin
    } catch { /* fall through to the live default */ }
  }
  return 'https://bestportofolio.vercel.app'
}

export const SITE_URL = resolveSiteUrl()
