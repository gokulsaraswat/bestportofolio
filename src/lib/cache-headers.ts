import type { NextRequest } from 'next/server'

/**
 * CDN caching for public, unauthenticated GETs only.
 *
 * Every public API call currently pays a ~1.4s database round-trip.
 * Anonymous responses are identical for everyone, so they may be
 * shared-cached briefly (30s fresh, stale-while-revalidate after).
 * Any request carrying cookies (admin session) bypasses the shared
 * cache entirely, so drafts/admin views can never be cached or
 * served to visitors.
 */
export function publicCacheHeaders(request: NextRequest): Record<string, string> {
  if (request.headers.get('cookie')) {
    return { 'Cache-Control': 'private, no-store' }
  }
  return {
    'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120',
  }
}
