/**
 * Reading list ("save for later") — pure helpers, no DOM/React, so the
 * storage shape can be unit-checked with plain node. Items live only in
 * the visitor's browser (localStorage); nothing is sent to the server.
 * Hrefs are restricted to this site's content paths so a tampered
 * storage value can never turn the /saved page into an open redirect /
 * javascript: link farm.
 */

export type SavedKind = 'blog' | 'project' | 'course'

export interface SavedItem {
  kind: SavedKind
  slug: string
  title: string
  /** Short line shown under the title on /saved. */
  note: string
  href: string
  savedAt: number
}

export const READING_LIST_KEY = 'portfolio-reading-list'
export const READING_LIST_EVENT = 'reading-list-changed'

const KIND_PATH: Record<SavedKind, string> = {
  blog: '/blog/',
  project: '/projects/',
  course: '/courses/',
}

export function savedHref(kind: SavedKind, slug: string): string {
  return `${KIND_PATH[kind]}${encodeURIComponent(slug)}`
}

function cleanText(value: unknown, max: number): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : ''
}

/** Validate one stored/foreign value; null = drop it. */
export function sanitizeSavedItem(value: unknown): SavedItem | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const raw = value as Record<string, unknown>
  const kind = raw.kind
  if (kind !== 'blog' && kind !== 'project' && kind !== 'course') return null
  const slug = cleanText(raw.slug, 200)
  const title = cleanText(raw.title, 200)
  if (!slug || !title || slug.includes('/') || slug.includes('\\')) return null
  const savedAt =
    typeof raw.savedAt === 'number' && Number.isFinite(raw.savedAt) && raw.savedAt > 0
      ? Math.floor(raw.savedAt)
      : 0
  return {
    kind,
    slug,
    title,
    note: cleanText(raw.note, 240),
    // Href is always rebuilt from kind+slug, never trusted from storage.
    href: savedHref(kind, slug),
    savedAt,
  }
}

/** Parse the stored JSON; junk/corrupt values read as an empty list. */
export function parseReadingList(raw: string | null, max = 50): SavedItem[] {
  if (!raw) return []
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return []
  }
  if (!Array.isArray(parsed)) return []
  const seen = new Set<string>()
  const items: SavedItem[] = []
  for (const entry of parsed) {
    const item = sanitizeSavedItem(entry)
    if (!item) continue
    const id = `${item.kind}:${item.slug}`
    if (seen.has(id)) continue
    seen.add(id)
    items.push(item)
    if (items.length >= Math.max(1, Math.floor(max) || 50)) break
  }
  return items
}

export function isSaved(items: readonly SavedItem[], kind: SavedKind, slug: string): boolean {
  return items.some((item) => item.kind === kind && item.slug === slug)
}

/**
 * Toggle one item. New saves go first; the list is capped at `max`
 * (admin-editable) by dropping the oldest saves. Returns the next list
 * plus whether the item is now saved.
 */
export function toggleSaved(
  items: readonly SavedItem[],
  next: Omit<SavedItem, 'href' | 'savedAt'>,
  max = 50,
  now = Date.now(),
): { items: SavedItem[]; saved: boolean } {
  if (isSaved(items, next.kind, next.slug)) {
    return {
      items: items.filter((item) => !(item.kind === next.kind && item.slug === next.slug)),
      saved: false,
    }
  }
  const item = sanitizeSavedItem({ ...next, savedAt: now })
  if (!item) return { items: [...items], saved: false }
  const cap = Math.max(1, Math.floor(max) || 50)
  return { items: [item, ...items].slice(0, cap), saved: true }
}

/** Escape text that lands inside a Markdown link label / heading. */
function mdText(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/([\[\]])/g, '\\$1').replace(/\s+/g, ' ').trim()
}

/**
 * Export the reading list as portable Markdown (download/copy on
 * /saved). Only the rebuilt same-site hrefs are used, prefixed with
 * `origin` when it is a plain http(s) origin; anything else stays
 * relative so a tampered value cannot inject foreign links.
 */
export function readingListMarkdown(
  items: readonly SavedItem[],
  title: string,
  origin = '',
): string {
  const base = /^https?:\/\/[^\s/]+$/.test(origin) ? origin : ''
  const lines = [`# ${mdText(title) || 'Saved for later'}`, '']
  for (const item of items) {
    const note = item.note ? ` — ${mdText(item.note)}` : ''
    lines.push(`- [${mdText(item.title)}](${base}${item.href})${note}`)
  }
  if (items.length === 0) lines.push('_Nothing saved yet._')
  return `${lines.join('\n')}\n`
}

export type SavedSort = 'newest' | 'oldest' | 'title'
export type SavedFilter = 'all' | SavedKind
export const SAVED_VIEW_KEY = 'portfolio-saved-view'

/** Junk-safe parse of the per-device /saved sort+filter preference. */
export function parseSavedView(raw: string | null): { sort: SavedSort; filter: SavedFilter } {
  const fallback = { sort: 'newest' as SavedSort, filter: 'all' as SavedFilter }
  if (!raw) return fallback
  try {
    const v = JSON.parse(raw) as Record<string, unknown>
    if (!v || typeof v !== 'object' || Array.isArray(v)) return fallback
    return {
      sort: v.sort === 'oldest' || v.sort === 'title' ? v.sort : 'newest',
      filter: v.filter === 'blog' || v.filter === 'project' || v.filter === 'course' ? v.filter : 'all',
    }
  } catch {
    return fallback
  }
}

/** Filter by kind, then sort. Never mutates the stored order. */
export function viewSavedItems(
  items: readonly SavedItem[],
  sort: SavedSort,
  filter: SavedFilter,
): SavedItem[] {
  const rows = items.filter((item) => filter === 'all' || item.kind === filter)
  if (sort === 'oldest') return rows.sort((a, b) => a.savedAt - b.savedAt)
  if (sort === 'title')
    return rows.sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }))
  return rows.sort((a, b) => b.savedAt - a.savedAt)
}
