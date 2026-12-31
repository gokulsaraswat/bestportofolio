/**
 * Shared `?limit=` parsing for list APIs.
 *
 * Strict digits only: parseInt("10abc") silently meant 10 and
 * parseInt("1e3") meant 1, so a caller asking for one thing got
 * another. Invalid values mean "no explicit limit" (the route's own
 * default applies); valid values clamp to 1..max.
 */
export function parseListLimit(raw: string | null, max = 1000): number | undefined {
  if (!raw || !/^\d+$/.test(raw)) return undefined
  const value = Number(raw)
  if (!Number.isSafeInteger(value)) return max
  return Math.min(Math.max(value, 1), max)
}

/** `?count=true` asks a list API for `{ count }` instead of the rows. */
export function wantsCount(searchParams: URLSearchParams): boolean {
  return searchParams.get('count') === 'true'
}
