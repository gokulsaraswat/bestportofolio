'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Search, FileText, FolderKanban, GraduationCap, Code2, ArrowRight,
  X,
} from 'lucide-react'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'

interface SearchResult {
  type: 'blog' | 'project' | 'course' | 'snippet'
  title: string
  slug: string
  description: string
}

/** Highlights the matched query substring within text using <mark>. */
function HighlightMatch({ text, query }: { text: string; query: string }) {
  if (!query.trim()) return <>{text}</>
  const q = query.trim()
  const idx = text.toLowerCase().indexOf(q.toLowerCase())
  if (idx === -1) return <>{text}</>
  return (
    <>
      {text.slice(0, idx)}
      <mark className="rounded bg-primary/20 px-0.5 text-foreground">{text.slice(idx, idx + q.length)}</mark>
      {text.slice(idx + q.length)}
    </>
  )
}

type SearchLists = [unknown[], unknown[], unknown[], unknown[]]
let searchCache: { at: number; lists: SearchLists } | null = null

async function loadSearchLists(): Promise<SearchLists | null> {
  if (searchCache && Date.now() - searchCache.at < 60_000) return searchCache.lists
  const getList = async (url: string): Promise<unknown[] | null> => {
    try {
      const r = await fetch(url)
      if (!r.ok) return null
      const data: unknown = await r.json()
      return Array.isArray(data) ? data.filter((d) => d && typeof d === 'object') : null
    } catch { return null }
  }
  const lists = await Promise.all([
    getList('/api/blogs?published=true'),
    getList('/api/projects'),
    getList('/api/courses'),
    getList('/api/snippets?published=true&limit=20'),
  ])
  if (lists.every((l) => l === null)) return null
  const filled = lists.map((l) => l ?? []) as SearchLists
  searchCache = { at: Date.now(), lists: filled }
  return filled
}

export function GlobalSearch() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const router = useRouter()

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey) && !e.altKey) {
        // While typing in a field Ctrl+K belongs to the editor (insert
        // link in MDX/admin), not to site search.
        const t = e.target as HTMLElement | null
        if (!open && t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return
        e.preventDefault()
        setOpen(prev => !prev)
      }
    }
    window.addEventListener('keydown', down)
    return () => window.removeEventListener('keydown', down)
  }, [open])

  // Declared before the effect that calls it: it was defined further down the
  // component and referenced here, and was also missing from the dependency
  // array, so the listener could close over a stale router.
  const handleSelect = useCallback((result: SearchResult) => {
    setOpen(false)
    setQuery('')
    const pathMap = { blog: '/blog/', project: '/projects/', course: '/courses/', snippet: '/snippets?view=' }
    router.push(pathMap[result.type] + encodeURIComponent(result.slug))
  }, [router])

  // Keyboard navigation within results (arrow keys + Enter)
  useEffect(() => {
    if (!open) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.isComposing) return
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        // Math.max(0, …): with no results this used to set -1, and the
        // index stayed -1 when results arrived (Enter then did nothing).
        setActiveIndex(prev => Math.max(0, Math.min(prev + 1, results.length - 1)))
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setActiveIndex(prev => Math.max(prev - 1, 0))
      } else if (e.key === 'Enter' && results[activeIndex]) {
        // Enter on the clear/close button must do that button's job, not
        // also open the highlighted result.
        if ((e.target as HTMLElement | null)?.closest('button')) return
        e.preventDefault()
        handleSelect(results[activeIndex])
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, results, activeIndex, handleSelect])

  // Reset active index when results change
  useEffect(() => {
    setActiveIndex(0)
  }, [query])

  useEffect(() => {
    if (activeIndex >= results.length) setActiveIndex(Math.max(0, results.length - 1))
  }, [results.length, activeIndex])

  useEffect(() => {
    document.getElementById(`global-search-option-${activeIndex}`)?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex])

  useEffect(() => {
    if (!query.trim()) { setResults([]); setLoadError(false); return }
    let cancelled = false
    const timer = setTimeout(async () => {
      setLoading(true); setLoadError(false)
      try {
        // One disabled section (its list API 404s by design) must not
        // take the whole search down; only a total failure is an error.
        // Lists are cached briefly: every keystroke pause used to
        // re-download all four collections in full.
        const lists = await loadSearchLists()
        if (cancelled) return
        if (!lists) { setResults([]); setLoadError(true); return }
        const [blogsRes, projectsRes, coursesRes, snippetsRes] = lists

        const q = query.trim().toLowerCase()
        const text = (v: unknown) => (typeof v === 'string' ? v : '')
        const all: SearchResult[] = [
          ...blogsRes.map((b: { title: string; slug: string; excerpt: string }) => ({ type: 'blog' as const, title: text(b.title), slug: b.slug, description: text(b.excerpt) })),
          ...projectsRes.map((p: { title: string; slug: string; shortDesc: string }) => ({ type: 'project' as const, title: text(p.title), slug: p.slug, description: text(p.shortDesc) })),
          ...coursesRes.map((c: { title: string; slug: string; description: string }) => ({ type: 'course' as const, title: text(c.title), slug: c.slug, description: text(c.description) })),
          ...snippetsRes.map((s: { title: string; slug: string; description: string }) => ({ type: 'snippet' as const, title: text(s.title), slug: s.slug, description: text(s.description) })),
        ].filter(item => typeof item.slug === 'string' && item.slug && (
          item.title.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q)
        )).slice(0, 10)

        setResults(all)
      } catch {
        if (!cancelled) { setResults([]); setLoadError(true) }
      } finally { if (!cancelled) setLoading(false) }
    }, 200)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [query])

  const typeIcons = { blog: FileText, project: FolderKanban, course: GraduationCap, snippet: Code2 }
  const typeLabels = { blog: 'Blog', project: 'Project', course: 'Course', snippet: 'Snippet' }

  return (
    <>
      {/* Trigger Button */}
      <button
        onClick={() => setOpen(true)}
        aria-label="Search"
        className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full text-muted-foreground hover:text-foreground transition-colors md:min-h-0 md:min-w-[180px] md:justify-start md:rounded-lg md:border md:px-3 md:py-1.5 md:text-sm md:hover:border-primary/50"
      >
        <Search className="h-3.5 w-3.5" />
        <span className="hidden flex-1 text-left md:block">Search...</span>
        <kbd className="pointer-events-none hidden h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground">
          <span className="text-xs">Ctrl</span>K
        </kbd>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg p-0 gap-0 overflow-hidden">
          <DialogTitle className="sr-only">Search</DialogTitle>

          {/* Search Input */}
          <div className="flex items-center border-b px-4">
            <Search className="h-4 w-4 text-muted-foreground shrink-0" />
            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search blogs, projects, courses, snippets..."
              aria-label="Search blogs, projects, courses, snippets"
              role="combobox"
              aria-expanded={results.length > 0}
              aria-controls="global-search-results"
              aria-activedescendant={results.length > 0 ? `global-search-option-${activeIndex}` : undefined}
              className="flex-1 bg-transparent py-3 px-3 text-base outline-none placeholder:text-muted-foreground sm:text-sm"
              autoFocus
            />
            {query && (
              <button type="button" aria-label="Clear search" onClick={() => setQuery('')} className="flex min-h-11 min-w-11 items-center justify-center text-muted-foreground hover:text-foreground">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Results */}
          <div className="max-h-[min(400px,60dvh)] overflow-y-auto" id="global-search-results" role="listbox" aria-label="Search results">
            {loading && (
              <div className="px-4 py-8 text-center text-sm text-muted-foreground">Searching...</div>
            )}

            <span className="sr-only" role="status">
              {!loading && query ? (results.length > 0 ? `${results.length} result${results.length === 1 ? '' : 's'}` : 'No results') : ''}
            </span>
            {!loading && query && results.length === 0 && (
              <div className="px-4 py-8 text-center text-sm text-muted-foreground" role={loadError ? 'alert' : undefined}>
                {loadError ? 'Search is unavailable right now. Try again in a moment.' : <>No results for &ldquo;{query}&rdquo;</>}
              </div>
            )}

            {!loading && !query && (
              <div className="px-4 py-8 text-center text-sm text-muted-foreground">
                Type to search across all content
              </div>
            )}

            <AnimatePresence mode="wait">
              <motion.div
                key={query}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
              >
                {results.map((result, idx) => {
                  const Icon = typeIcons[result.type]
                  const isActive = idx === activeIndex
                  return (
                    <button
                      key={result.slug + result.type}
                      id={`global-search-option-${idx}`}
                      role="option"
                      aria-selected={isActive}
                      tabIndex={-1}
                      onClick={() => handleSelect(result)}
                      onMouseEnter={() => setActiveIndex(idx)}
                      className={`w-full flex items-center gap-3 px-4 py-3 transition-colors text-left border-b last:border-0 ${isActive ? 'bg-accent' : 'hover:bg-accent'}`}
                    >
                      <div className={`rounded-md p-1.5 shrink-0 ${isActive ? 'bg-primary/15' : 'bg-muted'}`}>
                        <Icon className={`h-4 w-4 ${isActive ? 'text-primary' : 'text-muted-foreground'}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate"><HighlightMatch text={result.title} query={query} /></p>
                        <p className="text-xs text-muted-foreground truncate"><HighlightMatch text={result.description} query={query} /></p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
                          {typeLabels[result.type]}
                        </span>
                        <ArrowRight className={`h-3 w-3 ${isActive ? 'text-primary' : 'text-muted-foreground'}`} />
                      </div>
                    </button>
                  )
                })}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Footer */}
          <div className="border-t px-4 py-2 flex items-center gap-4 text-[10px] text-muted-foreground flex-wrap">
            <span className="flex items-center gap-1"><kbd className="rounded border bg-muted px-1">↑↓</kbd> to navigate</span>
            <span className="flex items-center gap-1"><kbd className="rounded border bg-muted px-1">↵</kbd> to select</span>
            <span className="flex items-center gap-1"><kbd className="rounded border bg-muted px-1">Esc</kbd> to close</span>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}