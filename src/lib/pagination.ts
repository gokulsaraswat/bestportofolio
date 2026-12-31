/** Pure pagination helpers for content lists (blog/projects/courses/snippets). */

export interface PageSlice<T> {
  items: T[]
  page: number
  totalPages: number
  total: number
}

/** Clamp any junk page value into 1..totalPages. */
export function clampPage(page: unknown, totalPages: number): number {
  const n = typeof page === 'number' ? page : Number(page)
  if (!Number.isFinite(n)) return 1
  return Math.min(Math.max(1, Math.floor(n)), Math.max(1, totalPages))
}

export function paginate<T>(list: readonly T[], page: unknown, pageSize: number): PageSlice<T> {
  const size = Number.isFinite(pageSize) && pageSize > 0 ? Math.floor(pageSize) : 9
  const totalPages = Math.max(1, Math.ceil(list.length / size))
  const current = clampPage(page, totalPages)
  return {
    items: list.slice((current - 1) * size, current * size),
    page: current,
    totalPages,
    total: list.length,
  }
}

/**
 * Compact page-number window: 1 … 4 5 6 … 12. `null` renders an ellipsis.
 */
export function pageWindow(page: number, totalPages: number): (number | null)[] {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1)
  const keep = new Set([1, 2, totalPages - 1, totalPages, page - 1, page, page + 1])
  const sorted = [...keep].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b)
  const out: (number | null)[] = []
  for (const p of sorted) {
    if (out.length > 0 && typeof out[out.length - 1] === 'number' && p - (out[out.length - 1] as number) > 1) {
      out.push(null)
    }
    out.push(p)
  }
  return out
}

/** Parse ?page= from a query string; junk/missing = 1. */
export function parsePageParam(search: string): number {
  try {
    const raw = new URLSearchParams(search).get('page')
    const n = raw ? Number(raw) : NaN
    return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 1
  } catch {
    return 1
  }
}
