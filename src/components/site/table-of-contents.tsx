'use client'

import { useAppSettings } from '@/hooks/use-app-settings'

import { useEffect, useState, useCallback, useRef } from 'react'
import { List } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Drawer,
  DrawerTrigger,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
  DrawerClose,
} from '@/components/ui/drawer'
import { cn } from '@/lib/utils'

interface Heading {
  id: string
  text: string
  level: 2 | 3
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    // \w is ASCII-only: Hindi/Unicode headings all collapsed to the
    // heading-N fallback. Keep letters/numbers/marks of any script.
    .replace(/[^\p{L}\p{N}\p{M}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

function ensureHeadingIds(container: HTMLElement | null): Heading[] {
  if (!container) return []

  const headings = container.querySelectorAll('h2, h3')
  const items: Heading[] = []

  // Ids assigned during this pass. Needed because a heading we just renamed is
  // not yet distinguishable from a pre-existing element by getElementById alone.
  const assigned = new Set<string>()

  headings.forEach((heading, index) => {
    const el = heading as HTMLElement
    const base = slugify(el.textContent || '') || `heading-${index}`

    // The previous implementation looped `while (document.getElementById(el.id))`.
    // Because `el` is itself in the document, that lookup always resolved to `el`,
    // so the condition could never become false — it renamed the element forever
    // and hung the renderer. Any article containing an h2 or h3 froze the page.
    // A collision only counts when some *other* element already owns the id.
    const taken = (id: string) => {
      if (assigned.has(id)) return true
      const existing = document.getElementById(id)
      return existing !== null && existing !== el
    }

    let id = base
    let counter = 2
    while (taken(id)) {
      id = `${base}-${counter}`
      counter++
    }

    el.id = id
    assigned.add(id)

    items.push({
      id,
      text: el.textContent || 'Heading',
      level: el.tagName === 'H2' ? 2 : 3,
    })
  })

  return items
}

function TableOfContentsInner({ containerRef }: { containerRef: React.RefObject<HTMLElement | null> }) {
  const copySettings = useAppSettings()
  const tocHeading = typeof copySettings.tocHeading === 'string' && copySettings.tocHeading.trim() ? copySettings.tocHeading : 'On this page'
  const [headings, setHeadings] = useState<Heading[]>([])
  const [activeId, setActiveId] = useState<string>('')
  const [mobileOpen, setMobileOpen] = useState(false)
  const observerRef = useRef<IntersectionObserver | null>(null)
  const mutationRef = useRef<MutationObserver | null>(null)

  const updateHeadings = useCallback(() => {
    const items = ensureHeadingIds(containerRef.current)
    // The MutationObserver fires on every DOM change inside the article, and a
    // fresh array would re-render (and re-create the IntersectionObserver) each
    // time. Only update when the heading list actually changed.
    setHeadings((prev) => {
      if (
        prev.length === items.length &&
        prev.every((h, i) => h.id === items[i].id && h.text === items[i].text)
      ) {
        return prev
      }
      return items
    })
  }, [containerRef])

  // Set up MutationObserver to detect when headings are added/removed
  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    updateHeadings()

    mutationRef.current = new MutationObserver(() => {
      updateHeadings()
    })

    mutationRef.current.observe(container, {
      childList: true,
      subtree: true,
    })

    return () => {
      mutationRef.current?.disconnect()
    }
  }, [containerRef, updateHeadings])

  // Set up IntersectionObserver to track active heading
  useEffect(() => {
    if (headings.length === 0) return

    // Clean up previous observer
    observerRef.current?.disconnect()

    const observer = new IntersectionObserver(
      (entries) => {
        // Find the topmost visible heading
        const visibleEntries = entries.filter((e) => e.isIntersecting)
        if (visibleEntries.length > 0) {
          // Sort by top position, pick the one closest to top
          const sorted = visibleEntries.sort(
            (a, b) => a.boundingClientRect.top - b.boundingClientRect.top
          )
          setActiveId(sorted[0].target.id)
        }
      },
      {
        rootMargin: '-80px 0px -70% 0px',
        threshold: 0,
      }
    )

    observerRef.current = observer

    headings.forEach((h) => {
      const el = document.getElementById(h.id)
      if (el) observer.observe(el)
    })

    return () => {
      observer.disconnect()
    }
  }, [headings])

  const handleClick = (id: string) => {
    const el = document.getElementById(id)
    if (el) {
      const top = el.getBoundingClientRect().top + window.scrollY - 80
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      window.scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' })
      // Keep the URL shareable at the section without a second jump.
      window.history.replaceState(null, '', `#${id}`)
      setMobileOpen(false)
    }
  }

  if (headings.length === 0) return null

  const tocContent = (
    <nav aria-label="Table of contents">
      <ul className="space-y-0.5">
        {headings.map((h) => {
          const isActive = activeId === h.id
          return (
            <li key={h.id}>
              <button
                onClick={() => handleClick(h.id)}
                className={cn(
                  'flex min-h-11 w-full items-center text-left text-sm leading-relaxed transition-all hover:text-foreground border-l-2',
                  h.level === 3 ? 'pl-4' : 'pl-3',
                  isActive
                    ? 'text-primary font-medium border-primary bg-primary/5'
                    : 'text-muted-foreground border-transparent hover:border-border'
                )}
                aria-current={isActive ? 'true' : undefined}
              >
                {h.text}
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )

  return (
    <>
      {/* Desktop: sticky sidebar */}
      <aside className="hidden lg:block" aria-label="Table of contents">
        <div className="sticky top-24">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
            {tocHeading}
          </p>
          <ScrollArea className="max-h-[calc(100dvh-8rem)]">
            <div className="pr-4">{tocContent}</div>
          </ScrollArea>
        </div>
      </aside>

      {/* Mobile: drawer trigger button */}
      {/* Left stack above the music orb: right side is Ask AI + hint + back-to-top. */}
      <div className="lg:hidden fixed bottom-[calc(8.25rem+env(safe-area-inset-bottom))] left-4 z-40 md:bottom-24 md:left-6">
        <Drawer open={mobileOpen} onOpenChange={setMobileOpen}>
          <DrawerTrigger asChild>
            <Button
              size="icon"
              className="glass-mirror h-11 w-11 rounded-full text-primary shadow-lg"
              aria-label="Table of contents"
            >
              <List className="h-4 w-4" />
            </Button>
          </DrawerTrigger>
          <DrawerContent>
            <DrawerHeader>
              <DrawerTitle>Table of Contents</DrawerTitle>
              <DrawerDescription>Jump to a section</DrawerDescription>
            </DrawerHeader>
            <div className="px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <ScrollArea className="max-h-[60vh]">
                {tocContent}
              </ScrollArea>
            </div>
            <DrawerClose asChild>
              <Button variant="outline" className="mx-4 mb-4 w-[calc(100%-2rem)]">
                Close
              </Button>
            </DrawerClose>
          </DrawerContent>
        </Drawer>
      </div>
    </>
  )
}
/** Admin toggle: Settings > Content (showToc). */
export function TableOfContents(props: Parameters<typeof TableOfContentsInner>[0]) {
  const settings = useAppSettings()
  if (settings.showToc === false) return null
  return <TableOfContentsInner {...props} />
}
