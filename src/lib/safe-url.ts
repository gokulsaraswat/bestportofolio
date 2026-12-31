/**
 * URL safety for admin-entered / stored values rendered as hrefs,
 * iframe srcs or downloads on public pages.
 *
 * Content authors are not all super-admins (granular permissions let a
 * limited account edit blogs/projects/snippets/settings), so a stored
 * `javascript:` / `data:text/html` / protocol-relative value must never
 * reach the DOM as a clickable or embeddable URL. Pure functions, no
 * imports — safe on server and client, unit-testable standalone.
 */

// Whitespace/control chars and backslashes are how browsers get tricked
// into reinterpreting a URL (`/\evil.com` is protocol-relative,
// `java\tscript:` still executes). Reject them outright.
const UNSAFE_CHARS = /[\s\\\u0000-\u001f\u007f]/

function parseHttpUrl(value: string): URL | null {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
    // Credentialed URLs are phishing-shaped; never legitimate here.
    if (url.username || url.password) return null
    if (url.hostname !== 'localhost') {
      // Real DNS labels only: `.evil.com`, `evil..com`, `-evil.com` and
      // `foo_bar.com` all contain a dot yet are not legitimate hosts.
      const labels = url.hostname.split('.')
      if (labels.length < 2) return null
      if (!labels.every((l) => /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(l))) return null
    }
    return url
  } catch {
    return null
  }
}

/**
 * A value safe to put in an <a href>: http(s) without credentials,
 * root-relative paths, in-page fragments, mailto:/tel:. Everything
 * else (javascript:, data:, vbscript:, blob:, file:, //host, /\host)
 * returns null so callers can hide the link instead of rendering it.
 */
export function safeHref(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed || UNSAFE_CHARS.test(trimmed)) return null
  if (trimmed.startsWith('#')) return trimmed
  if (trimmed.startsWith('/')) {
    return trimmed.startsWith('//') ? null : trimmed
  }
  // No ?subject=/&cc= prefill params: a stored email value must not be
  // able to compose mail to third parties from a visitor's click.
  if (/^mailto:[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/i.test(trimmed)) return trimmed
  if (/^tel:\+?[\d().-]+$/i.test(trimmed)) return trimmed
  return parseHttpUrl(trimmed) ? trimmed : null
}

/** Stored email -> mailto href, or null: rejects ?cc=/&subject= prefill injection. */
export function safeMailto(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim().replace(/^mailto:/i, '')
  return safeHref(`mailto:${trimmed}`)
}

/** <img src>: http(s), root-relative, or raster data: only (safeHref also
 * allows mailto/tel/#). data:image/svg+xml is excluded — an SVG can carry
 * script; raster base64 from the admin uploader cannot. */
export function safeMediaSrc(value: unknown): string | null {
  if (typeof value === 'string' && /^data:image\/(?:png|jpe?g|gif|webp|avif);base64,[a-z0-9+/=\s]+$/i.test(value.trim())) {
    return value.trim()
  }
  const href = safeHref(value)
  return href && (href.startsWith('/') || /^https?:\/\//i.test(href)) ? href : null
}

/** Hostname of an http(s) URL, or null when not a safe http(s) URL. */
export function httpHostname(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed || UNSAFE_CHARS.test(trimmed)) return null
  return parseHttpUrl(trimmed)?.hostname.toLowerCase() ?? null
}

/** https-only URL for iframe embeds (custom embed src). */
export function safeEmbedUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed || UNSAFE_CHARS.test(trimmed)) return null
  const url = parseHttpUrl(trimmed)
  return url && url.protocol === 'https:' ? trimmed : null
}

/** <video src>: http(s) or root-relative only (no data: — uploads that
 * large do not belong in the settings blob; host and paste the URL). */
export function safeVideoSrc(value: unknown): string | null {
  const href = safeHref(value)
  return href && (href.startsWith('/') || /^https?:\/\//i.test(href)) ? href : null
}
