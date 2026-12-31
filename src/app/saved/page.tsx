'use client'

/**
 * /saved — the visitor's reading list, stored only on this device.
 * De-boxed hairline rows, icon-first actions, phone-first.
 */

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowUpDown, ArrowRight, Bookmark, ClipboardCopy, Code2, Download, FileText, FolderKanban, GraduationCap, Trash2, X } from 'lucide-react'
import { Navbar, Footer } from '@/components/site/navbar'
import { useAppSettings } from '@/hooks/use-app-settings'
import { useReadingList } from '@/components/site/save-button'
import { parseSavedView, readingListMarkdown, viewSavedItems, READING_LIST_EVENT, READING_LIST_KEY, SAVED_VIEW_KEY, type SavedFilter, type SavedKind, type SavedSort } from '@/lib/reading-list'
import { RecentlyViewedList } from '@/components/site/recently-viewed'

const KIND_META: Record<SavedKind, { label: string; icon: typeof FileText }> = {
  blog: { label: 'Post', icon: FileText },
  project: { label: 'Project', icon: FolderKanban },
  course: { label: 'Course', icon: GraduationCap },
}

export default function SavedPage() {
  const settings = useAppSettings()
  const max =
    typeof settings.readingListMax === 'number' && Number.isFinite(settings.readingListMax)
      ? Math.min(200, Math.max(5, Math.floor(settings.readingListMax)))
      : 50
  const items = useReadingList(max)
  const [confirmingClear, setConfirmingClear] = useState(false)
  const [exportStatus, setExportStatus] = useState('')
  const [view, setView] = useState<{ sort: SavedSort; filter: SavedFilter }>({ sort: 'newest', filter: 'all' })
  useEffect(() => {
    try {
      setView(parseSavedView(localStorage.getItem(SAVED_VIEW_KEY)))
    } catch {
      /* storage blocked */
    }
  }, [])
  const updateView = (next: { sort: SavedSort; filter: SavedFilter }) => {
    setView(next)
    try {
      localStorage.setItem(SAVED_VIEW_KEY, JSON.stringify(next))
    } catch {
      /* storage blocked */
    }
  }
  const visibleItems = viewSavedItems(items, view.sort, view.filter)

  const title =
    typeof settings.readingListTitle === 'string' && settings.readingListTitle.trim()
      ? settings.readingListTitle.trim().slice(0, 60)
      : 'Saved for later'

  const exportLabel =
    typeof settings.savedExportLabel === 'string' && settings.savedExportLabel.trim()
      ? settings.savedExportLabel.trim().slice(0, 40)
      : 'Export list'
  const exportMarkdown = () =>
    readingListMarkdown(items, title, typeof window !== 'undefined' ? window.location.origin : '')
  const downloadExport = () => {
    const url = URL.createObjectURL(new Blob([exportMarkdown()], { type: 'text/markdown' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'saved-for-later.md'
    a.click()
    URL.revokeObjectURL(url)
    setExportStatus('Markdown file downloaded.')
  }
  const copyExport = async () => {
    try {
      await navigator.clipboard.writeText(exportMarkdown())
      setExportStatus('Markdown copied to clipboard.')
    } catch {
      setExportStatus('Copy failed — use the download instead.')
    }
  }

  const persist = (next: typeof items) => {
    try {
      localStorage.setItem(READING_LIST_KEY, JSON.stringify(next))
    } catch {
      /* storage blocked */
    }
    window.dispatchEvent(new CustomEvent(READING_LIST_EVENT))
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 px-4 py-20">
        <div className="mx-auto max-w-3xl">
          <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-primary">
            <Bookmark className="h-3.5 w-3.5" aria-hidden /> On this device
          </p>
          <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
            {items.length > 0 && settings.enableReadingList !== false && (
              confirmingClear ? (
                <span className="flex items-center gap-1">
                  <button
                    type="button"
                    autoFocus
                    onClick={() => {
                      persist([])
                      setConfirmingClear(false)
                    }}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-destructive px-4 text-sm font-medium text-white hover:opacity-90"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden /> Clear all
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingClear(false)}
                    className="inline-flex min-h-11 items-center rounded-full px-4 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
                  >
                    Keep
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmingClear(true)}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" aria-hidden /> Clear
                </button>
              )
            )}
          </div>

          {settings.enableReadingList === false ? (
            <p role="status" className="mt-8 border-y border-dashed border-border py-10 text-center text-sm text-muted-foreground">
              {title} is turned off right now. Anything you saved stays on this device.
            </p>
          ) : items.length === 0 ? (
            <div className="mt-8 border-y border-dashed border-border py-10 text-center">
              <Bookmark className="mx-auto h-6 w-6 text-primary/70" aria-hidden />
              <p className="mt-3 text-sm text-muted-foreground">
                Nothing saved yet. Tap the bookmark on any post, project or course and it lands here.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {[
                  { href: '/blog', label: 'Browse posts', icon: FileText },
                  { href: '/projects', label: 'Browse projects', icon: FolderKanban },
                  { href: '/snippets', label: 'Browse snippets', icon: Code2 },
                ].map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border px-4 text-sm font-medium text-muted-foreground transition-colors hover:border-primary/60 hover:text-primary"
                  >
                    <link.icon className="h-4 w-4" aria-hidden /> {link.label}
                  </Link>
                ))}
              </div>
            </div>
          ) : (
            <>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <p className="text-sm text-muted-foreground">
                  {visibleItems.length} of {items.length} saved · up to {max} kept on this device
                </p>
                {settings.enableSavedExport !== false && (
                  <span className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={downloadExport}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border px-3 text-sm font-medium text-muted-foreground transition-colors hover:border-primary/60 hover:text-primary"
                    >
                      <Download className="h-4 w-4" aria-hidden /> {exportLabel}
                    </button>
                    <button
                      type="button"
                      onClick={copyExport}
                      aria-label={`Copy ${title} as Markdown`}
                      className="grid h-11 w-11 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-primary"
                    >
                      <ClipboardCopy className="h-4 w-4" aria-hidden />
                    </button>
                  </span>
                )}
              </div>
              {exportStatus && (
                <p role="status" className="mt-1 text-xs text-muted-foreground">{exportStatus}</p>
              )}
              {settings.enableSavedSort !== false && (
                <div className="mt-4 flex flex-wrap items-center gap-1.5" role="group" aria-label="Sort and filter saved items">
                  <ArrowUpDown className="h-4 w-4 text-muted-foreground" aria-hidden />
                  {(
                    [
                      { id: 'newest', label: 'Newest' },
                      { id: 'oldest', label: 'Oldest' },
                      { id: 'title', label: 'Title' },
                    ] as { id: SavedSort; label: string }[]
                  ).map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={view.sort === option.id}
                      onClick={() => updateView({ ...view, sort: option.id })}
                      className={`inline-flex min-h-11 items-center rounded-full border px-3 text-sm font-medium transition-colors ${view.sort === option.id ? 'border-primary/60 text-primary' : 'border-border text-muted-foreground hover:text-foreground'}`}
                    >
                      {option.label}
                    </button>
                  ))}
                  <span aria-hidden className="mx-1 h-5 w-px bg-border" />
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'blog', label: 'Posts' },
                      { id: 'project', label: 'Projects' },
                      { id: 'course', label: 'Courses' },
                    ] as { id: SavedFilter; label: string }[]
                  ).map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={view.filter === option.id}
                      onClick={() => updateView({ ...view, filter: option.id })}
                      className={`inline-flex min-h-11 items-center rounded-full border px-3 text-sm font-medium transition-colors ${view.filter === option.id ? 'border-primary/60 text-primary' : 'border-border text-muted-foreground hover:text-foreground'}`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              )}
              {visibleItems.length === 0 ? (
                <p role="status" className="mt-6 border-y border-dashed border-border py-8 text-center text-sm text-muted-foreground">
                  Nothing saved in this group yet.
                </p>
              ) : (
              <ul className="mt-6 divide-y divide-border border-y border-border">
                {visibleItems.map((item) => {
                  const meta = KIND_META[item.kind]
                  return (
                    <li key={`${item.kind}:${item.slug}`} className="flex items-center gap-3 py-2">
                      <Link
                        href={item.href}
                        className="group flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-lg px-1 py-2"
                      >
                        <meta.icon className="h-5 w-5 shrink-0 text-primary" aria-hidden />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium group-hover:text-primary">{item.title}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {meta.label}
                            {item.note ? ` · ${item.note}` : ''}
                            {item.savedAt
                              ? ` · saved ${new Date(item.savedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`
                              : ''}
                          </span>
                        </span>
                        <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden />
                      </Link>
                      <button
                        type="button"
                        aria-label={`Remove “${item.title}” from ${title}`}
                        onClick={() => persist(items.filter((entry) => entry !== item))}
                        className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-destructive"
                      >
                        <X className="h-4 w-4" aria-hidden />
                      </button>
                    </li>
                  )
                })}
              </ul>
              )}
            </>
          )}
          <RecentlyViewedList />
        </div>
      </main>
      <Footer />
    </div>
  )
}
