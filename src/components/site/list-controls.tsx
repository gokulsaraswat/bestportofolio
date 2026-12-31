'use client'

/**
 * One-line list controls (Ft, 2026-12-31): search + dropdown filters in
 * a single horizontally scrollable row (44px targets, never wraps), and
 * compact pagination synced to ?page=. Used by blog / projects /
 * courses / snippets so filters stop eating vertical space.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, ChevronLeft, ChevronRight, Search, X } from 'lucide-react'
import { pageWindow, parsePageParam } from '@/lib/pagination'

/** The single straight filter row. Children never wrap; row scrolls. */
export function FilterBar({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div
      role="group"
      aria-label={label}
      className="filter-row mb-5 flex items-center gap-2 overflow-x-auto overscroll-x-contain pb-1"
    >
      {children}
    </div>
  )
}

export function FilterSearch({
  value, onChange, placeholder, label, inputRef,
}: {
  value: string; onChange: (v: string) => void; placeholder: string; label: string
  inputRef?: React.RefObject<HTMLInputElement | null>
}) {
  return (
    <div className="relative w-44 shrink-0 sm:w-56">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
      <input
        ref={inputRef}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className="min-h-11 w-full rounded-full border border-border bg-card py-2 pl-9 pr-9 text-base outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-ring/40 sm:text-sm"
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => onChange('')}
          className="absolute right-0 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:text-foreground"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  )
}

const selectCls =
  'min-h-11 shrink-0 appearance-none rounded-full border border-border bg-card py-2 pl-3.5 pr-8 text-sm font-medium outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-ring/40'

/** Native dropdown — compact, keyboard/screen-reader native, 44px. */
export function FilterSelect({
  label, value, onChange, options,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  options: { value: string; label: string }[]
}) {
  const active = options.some((o) => o.value === value && o.value !== '' && o.value !== 'all')
  return (
    <span className="relative shrink-0">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${selectCls} ${active ? 'border-primary bg-primary/10 text-primary' : ''}`}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
    </span>
  )
}

/**
 * Multi-select dropdown (tags/skills): one button in the row, checkbox
 * panel below it. Selection count shows on the button; max enforced.
 */
export function MultiFilter({
  label, options, selected, onToggle, onClear, max = 5,
}: {
  label: string
  options: string[]
  selected: string[]
  onToggle: (v: string) => void
  onClear: () => void
  max?: number
}) {
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState<{ top: number; left: number; width: number } | null>(null)
  const ref = useRef<HTMLSpanElement>(null)
  const btnRef = useRef<HTMLButtonElement>(null)

  // Panel is position:fixed — the one-line FilterBar is overflow-x-auto,
  // which clips absolutely-positioned children vertically, so an absolute
  // dropdown inside it was cut off / unreachable.
  const place = useCallback(() => {
    const r = btnRef.current?.getBoundingClientRect()
    if (!r) return
    const width = Math.min(256, window.innerWidth - 16)
    const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8))
    const panelH = Math.min(256, window.innerHeight * 0.6)
    const top = r.bottom + 4 + panelH > window.innerHeight && r.top - panelH - 4 > 8
      ? r.top - panelH - 4
      : r.bottom + 4
    setPos({ top, left, width })
  }, [])

  useEffect(() => {
    if (!open) return
    place()
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setOpen(false); btnRef.current?.focus() }
    }
    const onScroll = (e: Event) => {
      if (ref.current && e.target instanceof Node && ref.current.contains(e.target)) return
      setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', place)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', place)
    }
  }, [open, place])

  if (options.length === 0) return null
  return (
    <span ref={ref} className="relative shrink-0">
      <button
        ref={btnRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-medium transition-colors ${
          selected.length > 0
            ? 'border-primary bg-primary/10 text-primary'
            : 'border-border bg-card hover:border-primary/50'
        }`}
      >
        {label}
        {selected.length > 0 && <span className="text-xs">({selected.length}/{max})</span>}
        <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
      </button>
      {open && pos && (
        <span
          role="listbox"
          aria-multiselectable="true"
          aria-label={label}
          style={{ top: pos.top, left: pos.left, width: pos.width }}
          className="fixed z-50 block max-h-[min(16rem,60dvh)] overflow-y-auto overscroll-contain rounded-2xl border border-border bg-popover p-1 text-popover-foreground shadow-lg"
        >
          <span className="flex items-center justify-between px-2.5 py-1.5 text-xs text-muted-foreground">
            <span>Up to {max}</span>
            {selected.length > 0 && (
              <button type="button" onClick={onClear} className="font-medium text-primary hover:underline">
                Clear
              </button>
            )}
          </span>
          {options.map((option) => {
            const isSelected = selected.includes(option)
            const disabled = !isSelected && selected.length >= max
            return (
              <button
                key={option}
                type="button"
                role="option"
                aria-selected={isSelected}
                disabled={disabled}
                onClick={() => onToggle(option)}
                className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-sm transition-colors ${
                  isSelected
                    ? 'bg-primary/10 text-primary'
                    : disabled
                      ? 'cursor-not-allowed text-muted-foreground/50'
                      : 'hover:bg-accent'
                }`}
              >
                <span className="truncate">{option}</span>
                {isSelected && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
              </button>
            )
          })}
        </span>
      )}
    </span>
  )
}

/** Result count + clear-all, kept inside the same one line. */
export function FilterMeta({ count, noun, onClear }: { count: number; noun: string; onClear?: () => void }) {
  return (
    <span className="ml-auto inline-flex shrink-0 items-center gap-2 pl-2 text-xs text-muted-foreground">
      {count} {noun}{count === 1 ? '' : 's'}
      {onClear && (
        <button type="button" onClick={onClear} className="inline-flex min-h-11 items-center font-medium text-primary hover:underline">
          Clear
        </button>
      )}
    </span>
  )
}

/**
 * Page state synced to ?page= (replaceState — no router remount, back
 * button keeps working via popstate). Changing filters resets to 1 via
 * the returned resetPage.
 */
export function usePageParam(): [number, (page: number) => void, () => void] {
  const [page, setPageState] = useState(1)

  useEffect(() => {
    const sync = () => setPageState(parsePageParam(window.location.search))
    sync()
    window.addEventListener('popstate', sync)
    return () => window.removeEventListener('popstate', sync)
  }, [])

  const setPage = useCallback((next: number) => {
    const target = Math.max(1, Math.floor(next) || 1)
    setPageState(target)
    const url = new URL(window.location.href)
    if (target <= 1) url.searchParams.delete('page')
    else url.searchParams.set('page', String(target))
    window.history.replaceState(null, '', url)
  }, [])

  const resetPage = useCallback(() => setPage(1), [setPage])
  return [page, setPage, resetPage]
}

export function Pagination({
  page, totalPages, onPage,
}: {
  page: number; totalPages: number; onPage: (page: number) => void
}) {
  if (totalPages <= 1) return null
  const btn =
    'inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border px-2.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40'
  return (
    <nav aria-label="Pagination" className="filter-row mt-8 flex items-center justify-center gap-1.5 overflow-x-auto pb-1">
      <button type="button" className={btn} disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page">
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      </button>
      {pageWindow(page, totalPages).map((p, i) =>
        p === null ? (
          <span key={`gap-${i}`} className="px-1 text-muted-foreground" aria-hidden="true">…</span>
        ) : (
          <button
            key={p}
            type="button"
            onClick={() => onPage(p)}
            aria-current={p === page ? 'page' : undefined}
            aria-label={`Page ${p}`}
            className={`${btn} ${p === page ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:border-primary/50'}`}
          >
            {p}
          </button>
        ),
      )}
      <button type="button" className={btn} disabled={page >= totalPages} onClick={() => onPage(page + 1)} aria-label="Next page">
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </nav>
  )
}
