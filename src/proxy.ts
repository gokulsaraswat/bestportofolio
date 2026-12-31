import { NextRequest, NextResponse } from 'next/server'
import { SESSION_COOKIE, verifySessionToken } from '@/lib/session'

/**
 * Edge proxy: rate limiting + the outer half of admin authorisation.
 *
 * (The `middleware` file convention is deprecated in Next 16 and renamed to
 * `proxy`; this is the same interface under the new name.)
 *
 * The previous version accepted any request carrying an arbitrary
 * `x-admin-auth` header, and waved through anything same-origin — which
 * included every curl request, since those send no Origin header at all.
 * It now verifies a real signed session cookie.
 *
 * This is defence in depth, not the only check: each mutating route handler
 * independently calls requireAdmin(). A proxy can be bypassed by internal
 * rewrites, so it must never be the sole gate.
 */

const buckets = new Map<string, { count: number; resetAt: number }>()

const LIMITS = {
  auth: { max: 10, windowMs: 15 * 60 * 1000 },
  // The chat endpoint is anonymous and spends Gemini quota on every call,
  // so it needs its own ceiling.
  chat: { max: 20, windowMs: 10 * 60 * 1000 },
  contact: { max: 5, windowMs: 60 * 60 * 1000 },
  comments: { max: 10, windowMs: 60 * 60 * 1000 },
  visit: { max: 30, windowMs: 60 * 60 * 1000 },
} as const

function clientIp(request: NextRequest): string {
  // x-real-ip is set by the platform (Vercel) and cannot be prepended by
  // the client; the first x-forwarded-for entry can, which would let an
  // attacker rotate fake IPs past every rate limit below. Fall back to
  // the LAST forwarded entry (appended by the nearest trusted proxy).
  const real = request.headers.get('x-real-ip')?.trim()
  if (real) return real
  const forwarded = request.headers.get('x-forwarded-for')?.split(',').map((s) => s.trim()).filter(Boolean)
  return forwarded?.[forwarded.length - 1] || 'unknown'
}

function isRateLimited(key: keyof typeof LIMITS, ip: string): boolean {
  const { max, windowMs } = LIMITS[key]
  const now = Date.now()
  const id = `${key}:${ip}`
  const entry = buckets.get(id)

  // Opportunistic cleanup BEFORE inserting: with unique (or spoofed) IPs
  // every request takes the new-entry path, so cleaning up only for
  // existing entries let the map grow without bound.
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) {
      if (now > v.resetAt) buckets.delete(k)
    }
    // Hard cap: unexpired unique-IP entries otherwise grow the map for a
    // full window. Evict oldest-inserted (Map order) beyond the cap.
    while (buckets.size > 10000) {
      const oldest = buckets.keys().next().value
      if (oldest === undefined || oldest === id) break
      buckets.delete(oldest)
    }
  }

  if (!entry || now > entry.resetAt) {
    buckets.set(id, { count: 1, resetAt: now + windowMs })
    return false
  }

  entry.count++
  return entry.count > max
}

/**
 * Endpoints the public site legitimately writes to without being an admin.
 * Each is rate limited above, and each guards its own privileged methods
 * (for example DELETE /api/comments/[id] still requires a session).
 */
const PUBLIC_WRITE_ROUTES = [
  '/api/contact', // contact form
  '/api/comments', // visitors posting comments
  '/api/auth', // sign in / sign out / change own password
  '/api/chat', // the public RAG assistant
  '/api/visit', // visitor counter (no-op while disabled)
]

const MUTATING_METHODS = new Set(['POST', 'PUT', 'DELETE', 'PATCH'])

/** Maps a public path to its rate-limit bucket, if it has one. */
function rateLimitKey(pathname: string, method: string): keyof typeof LIMITS | null {
  if (method !== 'POST') return null
  // /api/auth/password verifies the current password, so it shares the
  // login bucket — it was previously unlimited for a stolen session.
  if (pathname === '/api/auth' || pathname === '/api/auth/password' || pathname === '/api/auth/oauth') return 'auth'
  if (pathname === '/api/chat') return 'chat'
  if (pathname === '/api/contact') return 'contact'
  if (pathname === '/api/comments') return 'comments'
  if (pathname === '/api/visit') return 'visit'
  return null
}

export async function proxy(request: NextRequest) {
  // Normalise spellings (/api/chat/, /api/%63hat) so they cannot dodge
  // the rate-limit buckets or the public-write list below.
  let pathname = request.nextUrl.pathname
  try { pathname = decodeURIComponent(pathname) } catch { /* keep raw */ }
  // Collapse duplicate separators too: /api//chat and /api/chat// (and
  // backslash spellings) must land in the same rate-limit bucket and
  // public-write list as /api/chat, however the router spells them.
  pathname = pathname.replace(/\\/g, '/').replace(/\/{2,}/g, '/')
  if (pathname.length > 1 && pathname.endsWith('/')) pathname = pathname.replace(/\/+$/, '')

  const limitKey = rateLimitKey(pathname, request.method)
  if (limitKey && isRateLimited(limitKey, clientIp(request))) {
    return NextResponse.json(
      {
        success: false,
        error:
          limitKey === 'auth'
            ? 'Too many login attempts. Please try again later.'
            : 'Too many requests. Please slow down and try again shortly.',
      },
      { status: 429, headers: { 'Retry-After': '60' } }
    )
  }

  // Guard every mutating API call except the explicitly public ones.
  if (pathname.startsWith('/api/') && MUTATING_METHODS.has(request.method)) {
    const isPublicWrite = PUBLIC_WRITE_ROUTES.some(
      (route) => pathname === route || pathname.startsWith(route + '/')
    )

    if (!isPublicWrite) {
      const session = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value)
      if (!session) {
        return NextResponse.json({ error: 'Unauthorized. Admin sign-in required.' }, { status: 401 })
      }
      // Signed in with a credential we already know is compromised — the only
      // action allowed is replacing it.
      if (session.mustChangePassword) {
        return NextResponse.json(
          { error: 'Password change required before performing this action.' },
          { status: 403 }
        )
      }
    }
  }

  const response = NextResponse.next()
  if (pathname.startsWith('/admin')) {
    response.headers.set('X-Frame-Options', 'SAMEORIGIN')
    response.headers.set('Cache-Control', 'no-store, must-revalidate')
  }
  return response
}

export const config = {
  matcher: ['/api/:path*', '/admin/:path*'],
}
