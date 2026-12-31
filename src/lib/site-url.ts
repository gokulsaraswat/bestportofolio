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
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://bestportofolio.vercel.app'
).replace(/\/$/, '')
