'use client'

/**
 * Continue exploring — per-device recently viewed posts/projects/
 * courses. `RecentViewTracker` (mounted on detail pages) records the
 * view; `RecentlyViewedList` renders the hairline row list on /saved.
 * Admin can disable/rename/cap it (Settings > Features); visitors can
 * hide it per-device (display settings) and clear it on /saved.
 * Storage is local only; hrefs are rebuilt from kind+slug.
 */

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, FileText, FolderKanban, GraduationCap, History, Trash2 } from 'lucide-react'
import { useAppSettings } from '@/hooks/use-app-settings'
import { loadPrefs, PREFS_EVENT, type VisitorPrefs } from '@/components/site/visitor-settings'
import type { SavedKind } from '@/lib/reading-list'
import { parseRecentlyViewed, recordView, RECENT_EVENT, RECENT_KEY } from '@/lib/recently-viewed'

const KIND_META: Record<SavedKind, { label: string; icon: typeof FileText }> = {
  blog: { label: 'Post', icon: FileText },
  project: { label: 'Project', icon: FolderKanban },
  course: { label: 'Course', icon: GraduationCap },
}

function recentMax(settings: Record<string, unknown>): number {
  const v = settings.recentlyViewedMax
  return typeof v === 'number' && Number.isFinite(v)
    ? Math.min(12, Math.max(1, Math.floor(v)))
    : 6
}

function useVisitorHidden() {
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    setHidden(loadPrefs().hideRecent)
    const onPrefs = (e: Event) => {
      const detail = (e as CustomEvent<VisitorPrefs>).detail
      if (detail) setHidden(detail.hideRecent === true)
    }
    window.addEventListener(PREFS_EVENT, onPrefs)
    return () => window.removeEventListener(PREFS_EVENT, onPrefs)
  }, [])
  return hidden
}

export function RecentViewTracker({
  kind,
  slug,
  title,
  note = '',
}: {
  kind: SavedKind
  slug: string
  title: string
  note?: string
}) {
  const settings = useAppSettings()
  const hidden = useVisitorHidden()
  const enabled = settings.enableRecentlyViewed !== false && !hidden
  const max = recentMax(settings as Record<string, unknown>)

  useEffect(() => {
    if (!enabled || !slug || !title) return
    try {
      const next = recordView(
        parseRecentlyViewed(localStorage.getItem(RECENT_KEY), max),
        { kind, slug, title, note },
        max,
      )
      localStorage.setItem(RECENT_KEY, JSON.stringify(next))
      window.dispatchEvent(new CustomEvent(RECENT_EVENT))
    } catch {
      /* storage blocked: history simply does not persist */
    }
  }, [enabled, kind, slug, title, note, max])

  return null
}

export function RecentlyViewedList() {
  const settings = useAppSettings()
  const hidden = useVisitorHidden()
  const max = recentMax(settings as Record<string, unknown>)
  const [items, setItems] = useState<ReturnType<typeof parseRecentlyViewed>>([])

  useEffect(() => {
    const read = () => {
      try {
        setItems(parseRecentlyViewed(localStorage.getItem(RECENT_KEY), max))
      } catch {
        setItems([])
      }
    }
    read()
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === RECENT_KEY) read()
    }
    window.addEventListener(RECENT_EVENT, read)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener(RECENT_EVENT, read)
      window.removeEventListener('storage', onStorage)
    }
  }, [max])

  if (settings.enableRecentlyViewed === false || hidden || items.length === 0) return null

  const title =
    typeof settings.recentlyViewedTitle === 'string' && settings.recentlyViewedTitle.trim()
      ? settings.recentlyViewedTitle.trim().slice(0, 60)
      : 'Continue exploring'

  const clear = () => {
    try {
      localStorage.removeItem(RECENT_KEY)
    } catch {
      /* storage blocked */
    }
    window.dispatchEvent(new CustomEvent(RECENT_EVENT))
  }

  return (
    <section aria-label={title} className="mt-12">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="flex items-center gap-2 text-xl font-bold tracking-tight">
          <History className="h-5 w-5 text-primary" aria-hidden /> {title}
        </h2>
        <button
          type="button"
          onClick={clear}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-destructive"
        >
          <Trash2 className="h-4 w-4" aria-hidden /> Clear history
        </button>
      </div>
      <ul className="mt-4 divide-y divide-border border-y border-border">
        {items.map((item) => {
          const meta = KIND_META[item.kind]
          return (
            <li key={`${item.kind}:${item.slug}`}>
              <Link
                href={item.href}
                className="group flex min-h-11 items-center gap-3 rounded-lg px-1 py-2"
              >
                <meta.icon className="h-5 w-5 shrink-0 text-primary" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium group-hover:text-primary">{item.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {meta.label}
                    {item.note ? ` · ${item.note}` : ''}
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden />
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
