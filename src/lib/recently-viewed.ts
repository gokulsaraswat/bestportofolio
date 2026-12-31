/**
 * Recently viewed ("Continue exploring") — pure helpers, no DOM/React.
 * Per-device history of opened posts/projects/courses, stored only in
 * the visitor's browser; nothing is sent to the server. Reuses the
 * reading-list item shape/sanitiser so hrefs are always rebuilt from
 * kind+slug and tampered storage cannot inject foreign links.
 */

import { sanitizeSavedItem, type SavedItem, type SavedKind } from './reading-list'

export const RECENT_KEY = 'portfolio-recently-viewed'
export const RECENT_EVENT = 'recently-viewed-changed'

/** Parse stored JSON; junk/corrupt values read as an empty list. */
export function parseRecentlyViewed(raw: string | null, max = 6): SavedItem[] {
  if (!raw) return []
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return []
  }
  if (!Array.isArray(parsed)) return []
  const cap = Math.max(1, Math.floor(max) || 6)
  const seen = new Set<string>()
  const items: SavedItem[] = []
  for (const entry of parsed) {
    const item = sanitizeSavedItem(entry)
    if (!item) continue
    const id = `${item.kind}:${item.slug}`
    if (seen.has(id)) continue
    seen.add(id)
    items.push(item)
    if (items.length >= cap) break
  }
  return items
}

/**
 * Record one view: newest first, re-viewing moves the item to the
 * front (no duplicates), capped at `max` (admin-editable).
 */
export function recordView(
  items: readonly SavedItem[],
  next: { kind: SavedKind; slug: string; title: string; note?: string },
  max = 6,
  now = Date.now(),
): SavedItem[] {
  const item = sanitizeSavedItem({ ...next, note: next.note ?? '', savedAt: now })
  if (!item) return [...items]
  const cap = Math.max(1, Math.floor(max) || 6)
  return [item, ...items.filter((e) => !(e.kind === item.kind && e.slug === item.slug))].slice(0, cap)
}
