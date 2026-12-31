'use client'

/**
 * Save-for-later bookmark (reading list). Icon-first glass pill;
 * `overlay` floats on card media, `inline` sits in a detail header row.
 * Admin can disable/rename/cap it (Settings > Features), visitors can
 * hide it per-device (display settings). Storage is local only.
 */

import { useEffect, useState } from 'react'
import { Bookmark, BookmarkCheck } from 'lucide-react'
import { useAppSettings } from '@/hooks/use-app-settings'
import { loadPrefs, PREFS_EVENT, type VisitorPrefs } from '@/components/site/visitor-settings'
import {
  isSaved,
  parseReadingList,
  READING_LIST_EVENT,
  READING_LIST_KEY,
  toggleSaved,
  type SavedKind,
} from '@/lib/reading-list'

export function useReadingList(max: number) {
  const [items, setItems] = useState<ReturnType<typeof parseReadingList>>([])
  useEffect(() => {
    const read = () => {
      try {
        setItems(parseReadingList(localStorage.getItem(READING_LIST_KEY), max))
      } catch {
        setItems([])
      }
    }
    read()
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === READING_LIST_KEY) read()
    }
    window.addEventListener(READING_LIST_EVENT, read)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener(READING_LIST_EVENT, read)
      window.removeEventListener('storage', onStorage)
    }
  }, [max])
  return items
}

export function SaveButton({
  kind,
  slug,
  title,
  note = '',
  variant = 'overlay',
}: {
  kind: SavedKind
  slug: string
  title: string
  note?: string
  variant?: 'overlay' | 'inline'
}) {
  const settings = useAppSettings()
  const max =
    typeof settings.readingListMax === 'number' && Number.isFinite(settings.readingListMax)
      ? Math.min(200, Math.max(5, Math.floor(settings.readingListMax)))
      : 50
  const items = useReadingList(max)
  const [visitorHidden, setVisitorHidden] = useState(false)
  const [announce, setAnnounce] = useState('')

  useEffect(() => {
    setVisitorHidden(loadPrefs().hideSaved)
    const onPrefs = (e: Event) => {
      const detail = (e as CustomEvent<VisitorPrefs>).detail
      if (detail) setVisitorHidden(detail.hideSaved === true)
    }
    window.addEventListener(PREFS_EVENT, onPrefs)
    return () => window.removeEventListener(PREFS_EVENT, onPrefs)
  }, [])

  if (settings.enableReadingList === false || visitorHidden) return null

  const saved = isSaved(items, kind, slug)
  const listTitle =
    typeof settings.readingListTitle === 'string' && settings.readingListTitle.trim()
      ? settings.readingListTitle.trim().slice(0, 40)
      : 'Saved for later'

  const onClick = (e: React.MouseEvent) => {
    // Cards navigate on click; saving must never navigate.
    e.preventDefault()
    e.stopPropagation()
    const next = toggleSaved(items, { kind, slug, title, note }, max)
    try {
      localStorage.setItem(READING_LIST_KEY, JSON.stringify(next.items))
    } catch {
      /* storage full/blocked: state below still reflects this tab */
    }
    window.dispatchEvent(new CustomEvent(READING_LIST_EVENT))
    setAnnounce(next.saved ? `Saved to ${listTitle}` : `Removed from ${listTitle}`)
  }

  const Icon = saved ? BookmarkCheck : Bookmark
  return (
    <>
      <button
        type="button"
        onClick={onClick}
        aria-pressed={saved}
        aria-label={saved ? `Remove “${title}” from ${listTitle}` : `Save “${title}” to ${listTitle}`}
        title={saved ? `Saved · ${listTitle}` : listTitle}
        className={
          variant === 'overlay'
            ? `absolute right-3 top-3 z-10 grid h-11 w-11 place-items-center rounded-full border backdrop-blur-md transition-colors ${
                saved
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border/60 bg-background/70 text-foreground hover:border-primary/60 hover:text-primary'
              }`
            : `inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors ${
                saved
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border text-muted-foreground hover:border-primary/60 hover:text-primary'
              }`
        }
      >
        <Icon className="h-4.5 w-4.5" aria-hidden />
        {variant === 'inline' && <span>{saved ? 'Saved' : 'Save'}</span>}
      </button>
      <span role="status" className="sr-only">
        {announce}
      </span>
    </>
  )
}
