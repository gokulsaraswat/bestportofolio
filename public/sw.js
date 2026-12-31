/* Gokul Saraswat portfolio service worker.
 * Strategy (deliberately conservative — content is DB-driven):
 * - Navigations: network-first, fall back to the cached page, then /offline.
 * - /_next/static + icons: cache-first (content-hashed / immutable).
 * - Images: stale-while-revalidate.
 * - NEVER cache /api/, /admin, or non-GET: admin/auth/chat/music data must
 *   always be live, and a stale admin shell must never be served offline.
 * Bump VERSION to invalidate every cache on deploy. */
const VERSION = 'v4-2027-01-01'
const STATIC_CACHE = `static-${VERSION}`
const PAGE_CACHE = `pages-${VERSION}`
const IMAGE_CACHE = `images-${VERSION}`
const PRECACHE = [
  '/',
  '/blog',
  '/courses',
  '/projects',
  '/projects/gate-2027-cs-da',
  '/snippets',
  '/saved',
  '/about',
  '/contact',
  '/offline',
  '/manifest.webmanifest',
  '/logo.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/maskable-512.png',
  '/icons/apple-touch-icon.png',
]

self.addEventListener('install', (event) => {
  // Tolerant precache: one failed asset (addAll is all-or-nothing)
  // must not block the whole worker from installing.
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => Promise.allSettled(PRECACHE.map((url) => cache.add(url))))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  const keep = new Set([STATIC_CACHE, PAGE_CACHE, IMAGE_CACHE])
  event.waitUntil(
    caches
      .keys()
      // Only our own caches: deleting every origin cache would wipe
      // other apps sharing this origin.
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => /^(static|pages|images)-/.test(k) && !keep.has(k))
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting()
})

// Only full, successful, non-redirected responses may be stored:
// cache.put rejects 206 partials (unhandled rejection) and a redirect
// landing on /admin or /api must never become the offline shell.
function cacheable(response) {
  if (!response || response.status !== 200) return false
  try {
    const final = new URL(response.url)
    return (
      final.origin === self.location.origin &&
      !final.pathname.startsWith('/api/') &&
      !final.pathname.startsWith('/admin')
    )
  } catch {
    return false
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/admin')) return

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (cacheable(response)) {
            const copy = response.clone()
            // Visited blog/course/project pages stay readable offline;
            // cap the page cache so it cannot grow without bound.
            caches.open(PAGE_CACHE).then(async (cache) => {
              await cache.put(request, copy)
              const keys = await cache.keys()
              await Promise.all(keys.slice(0, Math.max(0, keys.length - 80)).map((k) => cache.delete(k)))
            }).catch(() => {})
          }
          return response
        })
        .catch(async () => {
          const cached = await caches.match(request, { ignoreSearch: true })
          return cached || caches.match('/offline')
        }),
    )
    return
  }

  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/')) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (cacheable(response)) {
              const copy = response.clone()
              caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy)).catch(() => {})
            }
            return response
          }),
      ),
    )
    return
  }

  // Precached shell assets live in STATIC_CACHE; without this the
  // manifest/logo precache was never read back.
  if (PRECACHE.includes(url.pathname) && url.pathname !== '/') {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request)),
    )
    return
  }

  if (request.destination === 'image') {
    event.respondWith(
      caches.open(IMAGE_CACHE).then(async (cache) => {
        const cached = await cache.match(request)
        const network = fetch(request)
          .then(async (response) => {
            if (cacheable(response)) {
              await cache.put(request, response.clone()).catch(() => {})
              // Bound the image cache (was unbounded growth).
              const keys = await cache.keys()
              await Promise.all(keys.slice(0, Math.max(0, keys.length - 60)).map((k) => cache.delete(k)))
            }
            return response
          })
          .catch(() => cached)
        return cached || network
      }),
    )
  }
})
