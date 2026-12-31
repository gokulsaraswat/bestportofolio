'use client'

/**
 * Visitor customisation (GATE-Settings style, per-device): theme,
 * text size, reduced motion and music visibility. Stored only in
 * this browser (localStorage), applied via <html> data attributes
 * that globals.css keys off, and broadcast so widgets (music) react
 * without a reload. Opens from the navbar gear ('open-visitor-settings').
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { useTheme } from 'next-themes'
import { Bookmark, Contrast, Globe, Headphones, History, MessageCircle, Music, RotateCcw, Type, Wind, X } from 'lucide-react'
import { LANGUAGES, INDIAN_LANGUAGES } from '@/lib/i18n'
import { Button } from '@/components/ui/button'
import { useAppSettings } from '@/hooks/use-app-settings'

export interface VisitorPrefs {
  textSize: 'small' | 'medium' | 'large'
  reduceMotion: boolean
  hideMusic: boolean
  hideChat: boolean
  hideSaved: boolean
  hideListen: boolean
  hideRecent: boolean
  highContrast: boolean
  /** 0.8 tiny … 1.6 huge (slider). */
  textScale: number
  colourMode: 'green' | 'blue' | 'purple' | 'rose' | 'amber' | 'teal' | 'cyan' | 'lime' | 'orange' | 'pink' | 'indigo' | 'custom'
  customColour: string
  /** 0 = site default (admin musicExpandSeconds). */
  musicExpandSeconds: 0 | 10 | 15 | 20
  /** '' = auto (IP: India -> Hindi, else English). */
  language: string
  /** '' = admin font; else visitor pick wins. */
  font: string
  /** null = follow admin cursor setting. */
  cursorEffect: boolean | null
}

export const PREFS_KEY = 'portfolio-visitor-prefs'
export const PREFS_EVENT = 'visitor-prefs-changed'
/** Marks a theme the admin default applied, vs one the visitor picked. */
export const THEME_DEFAULT_KEY = 'portfolio-theme-from-default'

const DEFAULTS: VisitorPrefs = { textSize: 'medium', reduceMotion: false, hideMusic: false, hideChat: false, hideSaved: false, hideListen: false, hideRecent: false, highContrast: false, musicExpandSeconds: 0, textScale: 1, colourMode: 'green', customColour: '#4caf7d', language: '', font: '', cursorEffect: null }

export function loadPrefs(): VisitorPrefs {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}')
    const raw = (parsed && typeof parsed === 'object' ? parsed : {}) as Partial<VisitorPrefs>
    // Validate: a corrupt/old stored value must not put <html> into an
    // unknown state (e.g. textSize the CSS has no rule for).
    return {
      textSize: raw.textSize === 'small' || raw.textSize === 'large' ? raw.textSize : 'medium',
      reduceMotion: raw.reduceMotion === true,
      hideMusic: raw.hideMusic === true,
      hideChat: raw.hideChat === true,
      hideSaved: raw.hideSaved === true,
      hideListen: raw.hideListen === true,
      hideRecent: raw.hideRecent === true,
      highContrast: raw.highContrast === true,
      musicExpandSeconds: raw.musicExpandSeconds === 10 || raw.musicExpandSeconds === 15 || raw.musicExpandSeconds === 20 ? raw.musicExpandSeconds : 0,
      textScale: typeof raw.textScale === 'number' && Number.isFinite(raw.textScale) ? Math.min(1.6, Math.max(0.8, raw.textScale)) : 1,
      colourMode: (['blue', 'purple', 'rose', 'amber', 'teal', 'cyan', 'lime', 'orange', 'pink', 'indigo', 'custom'] as const).includes(raw.colourMode as never) ? raw.colourMode as VisitorPrefs['colourMode'] : 'green',
      customColour: typeof raw.customColour === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.customColour) ? raw.customColour : '#4caf7d',
      language: typeof raw.language === 'string' && /^[a-z]{2}$/.test(raw.language) ? raw.language : '',
      font: typeof raw.font === 'string' && ['geist', 'inter', 'system', 'serif', 'mono'].includes(raw.font) ? raw.font : '',
      cursorEffect: raw.cursorEffect === true ? true : raw.cursorEffect === false ? false : null,
    }
  } catch {
    return DEFAULTS
  }
}

/** Readable text on a chosen primary: near-black on light colours
 *  (amber/lime/custom pastels), white on dark ones. Relative
 *  luminance per WCAG; junk input falls back to white. */
export function primaryForeground(hex: string): '#101613' | '#ffffff' {
  const m = /^#([0-9a-fA-F]{6})$/.exec(hex.trim())
  if (!m) return '#ffffff'
  const n = parseInt(m[1], 16)
  const lin = (v: number) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
  const lum = 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255)
  return lum > 0.32 ? '#101613' : '#ffffff'
}

function applyPrefs(prefs: VisitorPrefs) {
  const root = document.documentElement
  root.dataset.textSize = prefs.textSize
  root.dataset.reduceMotion = prefs.reduceMotion ? 'true' : 'false'
  root.dataset.highContrast = prefs.highContrast ? 'true' : 'false'
  root.style.fontSize = `${Math.round(prefs.textScale * 100)}%`
  root.dataset.colourMode = prefs.colourMode
  if (prefs.language) root.lang = prefs.language
  if (prefs.colourMode === 'custom') {
    root.style.setProperty('--primary', prefs.customColour)
    root.style.setProperty('--ring', prefs.customColour)
    root.style.setProperty('--primary-foreground', primaryForeground(prefs.customColour))
  } else {
    // Green included: a previous custom colour left inline --primary
    // behind, so switching back to green never took effect. Clearing
    // lets the CSS colour-mode / admin default underneath show.
    root.style.removeProperty('--primary')
    root.style.removeProperty('--ring')
    root.style.removeProperty('--primary-foreground')
  }
}

export function VisitorSettings() {
  const appSettings = useAppSettings()
  const [open, setOpen] = useState(false)
  const dialogRef = useRef<HTMLDivElement>(null)
  const restoreFocusRef = useRef<HTMLElement | null>(null)
  const [prefs, setPrefs] = useState<VisitorPrefs>(DEFAULTS)
  const { theme, setTheme } = useTheme()

  useEffect(() => {
    const stored = loadPrefs()
    setPrefs(stored)
    applyPrefs(stored)
    const onOpen = () => {
      restoreFocusRef.current = document.activeElement as HTMLElement | null
      setOpen(true)
    }
    window.addEventListener('open-visitor-settings', onOpen)
    // Cross-tab: prefs changed in another tab apply here too (the
    // same-tab CustomEvent never fires in other tabs).
    const onStorage = (e: StorageEvent) => {
      // e.key === null is a full clear() in another tab: prefs are gone
      // there, so this tab must fall back too, not keep applying them.
      if (e.key !== null && e.key !== PREFS_KEY) return
      const next = loadPrefs()
      setPrefs(next)
      applyPrefs(next)
      window.dispatchEvent(new CustomEvent(PREFS_EVENT, { detail: next }))
    }
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener('open-visitor-settings', onOpen)
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
      // aria-modal was claimed while Tab escaped to the page behind.
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        )
        if (focusables.length === 0) return
        const first = focusables[0]
        const last = focusables[focusables.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    window.addEventListener('keydown', onKey)
    // Modal dialog: lock background scroll while open.
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      restoreFocusRef.current?.focus?.()
    }
  }, [open])

  const update = useCallback((next: VisitorPrefs) => {
    setPrefs(next)
    applyPrefs(next)
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(next))
    } catch { /* storage unavailable */ }
    window.dispatchEvent(new CustomEvent(PREFS_EVENT, { detail: next }))
  }, [])

  if (!open) return null

  const row = 'flex items-center justify-between gap-3 py-2'
  const chip = (active: boolean) =>
    `min-h-11 sm:min-h-9 rounded-full px-3 py-1.5 text-xs font-medium transition-all active:scale-95 ${
      active ? 'bg-primary text-primary-foreground' : 'bg-muted/60 hover:bg-primary/15'
    }`

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-background/50 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Display settings"
      onClick={() => setOpen(false)}
    >
      <div
        ref={dialogRef}
        className="glass-mirror settings-sheet max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto overscroll-contain rounded-3xl p-4 sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-base font-semibold">Display settings</h2>
          <Button autoFocus variant="ghost" size="icon" className="h-11 w-11 sm:h-9 sm:w-9" aria-label="Close settings" onClick={() => setOpen(false)}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        {appSettings.allowThemeToggle !== false && (
        <div className={row}>
          <span className="text-sm font-medium">Theme</span>
          <div className="flex gap-1.5" role="group" aria-label="Theme">
            {(['dark', 'light', 'system'] as const).map((value) => (
              <button key={value} type="button" aria-pressed={theme === value} className={chip(theme === value)} onClick={() => { try { localStorage.removeItem(THEME_DEFAULT_KEY) } catch { /* noop */ } setTheme(value) }}>
                {value[0].toUpperCase() + value.slice(1)}
              </button>
            ))}
          </div>
        </div>
        )}

        <div className="py-3">
          <div className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-2 text-sm font-medium"><Type className="h-4 w-4 text-primary" aria-hidden />Text size</span>
            <span className="text-xs tabular-nums text-muted-foreground">{Math.round(prefs.textScale * 100)}%</span>
          </div>
          <div className="mt-1 flex items-center gap-2">
            <span className="text-[10px]" aria-hidden="true">A</span>
            <input type="range" min={0.8} max={1.6} step={0.05} value={prefs.textScale}
              aria-label="Text size, tiny to huge"
              onChange={e => update({ ...prefs, textScale: Number(e.target.value) })}
              className="h-11 min-w-0 flex-1 accent-[var(--primary)]" />
            <span className="text-xl font-bold" aria-hidden="true">A</span>
          </div>
          <p className="truncate text-muted-foreground" style={{ fontSize: `${prefs.textScale}rem` }} aria-hidden="true">
            Live preview — systems that hold up.
          </p>
        </div>

        <div className={row}>
          <span className="text-sm font-medium">Colour</span>
          <div className="filter-row flex max-w-[72%] gap-1.5 py-1" role="group" aria-label="Colour mode">
            {([['green', '#4caf7d'], ['teal', '#14b8a6'], ['cyan', '#06b6d4'], ['blue', '#3b82f6'], ['indigo', '#6366f1'], ['purple', '#a855f7'], ['pink', '#ec4899'], ['rose', '#f43f5e'], ['orange', '#f97316'], ['amber', '#f59e0b'], ['lime', '#84cc16']] as const).map(([value, hex]) => (
              <button key={value} type="button" aria-label={`${value} colour mode`} aria-pressed={prefs.colourMode === value}
                onClick={() => update({ ...prefs, colourMode: value })}
                className={`h-11 w-11 rounded-full transition-transform hover:scale-110 active:scale-90 sm:h-9 sm:w-9 ${prefs.colourMode === value ? 'ring-2 ring-offset-2 ring-offset-background' : ''}`}
                style={{ background: hex, ['--tw-ring-color' as string]: hex }} />
            ))}
            <label className={`relative grid h-11 w-11 cursor-pointer place-items-center overflow-hidden rounded-full text-xs font-bold text-white transition-transform hover:scale-110 sm:h-9 sm:w-9 ${prefs.colourMode === 'custom' ? 'ring-2 ring-offset-2 ring-offset-background' : ''}`}
              style={{ background: `conic-gradient(#f43f5e,#f59e0b,#84cc16,#06b6d4,#6366f1,#ec4899,#f43f5e)` }}
              aria-label="Custom colour">
              +
              <input type="color" value={prefs.customColour} aria-label="Pick any colour"
                onChange={e => update({ ...prefs, colourMode: 'custom', customColour: e.target.value })}
                className="absolute inset-0 cursor-pointer opacity-0" />
            </label>
          </div>
        </div>

        <div className={row}>
          <span className="flex items-center gap-2 text-sm font-medium"><Wind className="h-4 w-4 text-primary" aria-hidden />Reduce motion</span>
          <button
            type="button"
            role="switch"
            aria-label="Reduce motion"
            aria-checked={prefs.reduceMotion}
            className={chip(prefs.reduceMotion)}
            onClick={() => update({ ...prefs, reduceMotion: !prefs.reduceMotion })}
          >
            {prefs.reduceMotion ? 'On' : 'Off'}
          </button>
        </div>

        <div className={row}>
          <span className="flex items-center gap-2 text-sm font-medium"><Music className="h-4 w-4 text-primary" aria-hidden />Music player</span>
          <button
            type="button"
            role="switch"
            aria-label="Music player"
            aria-checked={!prefs.hideMusic}
            className={chip(!prefs.hideMusic)}
            onClick={() => update({ ...prefs, hideMusic: !prefs.hideMusic })}
          >
            {prefs.hideMusic ? 'Hidden' : 'Shown'}
          </button>
        </div>

        {appSettings.enableMusic !== false && !prefs.hideMusic && (
        <div className={`${row} flex-wrap`}>
          <span className="flex items-center gap-2 text-sm font-medium"><Music className="h-4 w-4 shrink-0 text-primary" aria-hidden />Player stays open</span>
          <div className="filter-row flex max-w-full gap-1.5" role="group" aria-label="Music player expanded seconds">
            {([0, 10, 15, 20] as const).map((value) => (
              <button key={value} type="button" aria-pressed={prefs.musicExpandSeconds === value} className={chip(prefs.musicExpandSeconds === value)} onClick={() => update({ ...prefs, musicExpandSeconds: value })}>
                {value === 0 ? 'Default' : `${value}s`}
              </button>
            ))}
          </div>
        </div>
        )}

        <div className={row}>
          <span className="flex items-center gap-2 text-sm font-medium"><MessageCircle className="h-4 w-4 text-primary" aria-hidden />Ask AI chat</span>
          <button type="button" role="switch" aria-label="Ask AI chat" aria-checked={!prefs.hideChat} className={chip(!prefs.hideChat)} onClick={() => update({ ...prefs, hideChat: !prefs.hideChat })}>
            {prefs.hideChat ? 'Hidden' : 'Shown'}
          </button>
        </div>

        {appSettings.enableReadingList !== false && (
        <div className={row}>
          <span className="flex items-center gap-2 text-sm font-medium"><Bookmark className="h-4 w-4 text-primary" aria-hidden />{typeof appSettings.readingListTitle === 'string' && appSettings.readingListTitle.trim() ? appSettings.readingListTitle.slice(0, 40) : 'Saved for later'}</span>
          <button type="button" role="switch" aria-label="Saved for later" aria-checked={!prefs.hideSaved} className={chip(!prefs.hideSaved)} onClick={() => update({ ...prefs, hideSaved: !prefs.hideSaved })}>
            {prefs.hideSaved ? 'Hidden' : 'Shown'}
          </button>
        </div>
        )}

        {appSettings.enableListen !== false && (
        <div className={row}>
          <span className="flex items-center gap-2 text-sm font-medium"><Headphones className="h-4 w-4 text-primary" aria-hidden />Listen to posts</span>
          <button type="button" role="switch" aria-label="Listen to posts" aria-checked={!prefs.hideListen} className={chip(!prefs.hideListen)} onClick={() => update({ ...prefs, hideListen: !prefs.hideListen })}>
            {prefs.hideListen ? 'Hidden' : 'Shown'}
          </button>
        </div>
        )}

        {appSettings.enableRecentlyViewed !== false && (
        <div className={row}>
          <span className="flex items-center gap-2 text-sm font-medium"><History className="h-4 w-4 text-primary" aria-hidden />{typeof appSettings.recentlyViewedTitle === 'string' && appSettings.recentlyViewedTitle.trim() ? appSettings.recentlyViewedTitle.slice(0, 40) : 'Continue exploring'}</span>
          <button type="button" role="switch" aria-label="Continue exploring" aria-checked={!prefs.hideRecent} className={chip(!prefs.hideRecent)} onClick={() => update({ ...prefs, hideRecent: !prefs.hideRecent })}>
            {prefs.hideRecent ? 'Hidden' : 'Shown'}
          </button>
        </div>
        )}

        <div className={row}>
          <span className="flex items-center gap-2 text-sm font-medium"><Contrast className="h-4 w-4 text-primary" aria-hidden />High contrast</span>
          <button type="button" role="switch" aria-label="High contrast" aria-checked={prefs.highContrast} className={chip(prefs.highContrast)} onClick={() => update({ ...prefs, highContrast: !prefs.highContrast })}>
            {prefs.highContrast ? 'On' : 'Off'}
          </button>
        </div>

        {appSettings.enableLanguages !== false && (
        <div className="py-2">
          <span className="flex items-center gap-2 text-sm font-medium"><Globe className="h-4 w-4 text-primary" aria-hidden />Language</span>
          <div className="filter-row mt-2 flex gap-1.5" role="group" aria-label="Language">
            <button type="button" aria-pressed={!prefs.language} className={chip(!prefs.language)} onClick={() => update({ ...prefs, language: '' })}>Auto</button>
            {LANGUAGES.map((l) => (
              <button key={l.code} type="button" aria-pressed={prefs.language === l.code} className={chip(prefs.language === l.code)}
                onClick={() => update({ ...prefs, language: l.code })}>{l.native}</button>
            ))}
          </div>
          <p className="mt-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Indian languages</p>
          <div className="filter-row mt-1 flex gap-1.5" role="group" aria-label="Indian languages">
            {INDIAN_LANGUAGES.map((l) => (
              <button key={l.code} type="button" aria-pressed={prefs.language === l.code} className={chip(prefs.language === l.code)}
                onClick={() => update({ ...prefs, language: l.code })}>{l.native}</button>
            ))}
          </div>
        </div>
        )}

        <div className={row}>
          <span className="flex items-center gap-2 text-sm font-medium"><Type className="h-4 w-4 text-primary" aria-hidden />Font</span>
          <div className="filter-row flex max-w-[72%] gap-1.5" role="group" aria-label="Font">
            <button type="button" aria-pressed={!prefs.font} className={chip(!prefs.font)} onClick={() => update({ ...prefs, font: '' })}>Site</button>
            {(['geist', 'inter', 'system', 'serif', 'mono'] as const).map((f) => (
              <button key={f} type="button" aria-pressed={prefs.font === f} className={chip(prefs.font === f)}
                onClick={() => update({ ...prefs, font: f })}>{f[0].toUpperCase() + f.slice(1)}</button>
            ))}
          </div>
        </div>

        <div className={row}>
          <span className="flex items-center gap-2 text-sm font-medium"><Wind className="h-4 w-4 text-primary" aria-hidden />Cursor effect</span>
          <div className="flex gap-1.5" role="group" aria-label="Cursor effect">
            {([[null, 'Site'], [true, 'On'], [false, 'Off']] as const).map(([value, label]) => (
              <button key={label} type="button" aria-pressed={prefs.cursorEffect === value} className={chip(prefs.cursorEffect === value)}
                onClick={() => update({ ...prefs, cursorEffect: value })}>{label}</button>
            ))}
          </div>
        </div>

        <div className={row}>
          <span className="flex items-center gap-2 text-sm font-medium"><RotateCcw className="h-4 w-4 text-primary" aria-hidden />Reset</span>
          <button type="button" className={chip(false)} onClick={() => { update(DEFAULTS); const d = appSettings.defaultTheme === 'light' || appSettings.defaultTheme === 'system' ? appSettings.defaultTheme : 'dark'; try { localStorage.setItem(THEME_DEFAULT_KEY, d) } catch { /* noop */ } setTheme(d) }}>
            Defaults
          </button>
        </div>
      </div>
    </div>
  )
}

const FONT_STACKS: Record<string, string> = {
  geist: "var(--font-geist-sans), system-ui, sans-serif",
  inter: "Inter, system-ui, sans-serif",
  system: "system-ui, -apple-system, 'Segoe UI', sans-serif",
  serif: "Georgia, 'Times New Roman', serif",
  mono: "var(--font-geist-mono), ui-monospace, monospace",
}

// Registry coerce accepts 3/4/6/8-digit hex; the applier must too,
// or an admin colour saved fine and then silently never applied.
const HEX = /^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/

/**
 * Applies admin site settings that are presentational, live:
 * animations, rounded corners, primary/accent colours, font family,
 * layout width, default theme (only until the visitor picks their
 * own), and maintenance mode (overlay everywhere except /admin).
 */
export function SiteSettingsApplier() {
  const settings = useAppSettings()
  const { theme, setTheme } = useTheme()
  const pathname = usePathname() ?? ''
  // Re-run the colour precedence when the visitor changes colour:
  // switching back to green must restore the admin default at once,
  // not on next reload.
  const [prefsTick, setPrefsTick] = useState(0)
  useEffect(() => {
    const onPrefs = () => setPrefsTick(t => t + 1)
    window.addEventListener(PREFS_EVENT, onPrefs)
    return () => window.removeEventListener(PREFS_EVENT, onPrefs)
  }, [])

  useEffect(() => {
    const root = document.documentElement
    root.dataset.adminMotion = settings.enableAnimations === false ? 'off' : 'on'
    root.dataset.rounded = settings.roundedCorners === false ? 'false' : 'true'
    root.dataset.layout = settings.layoutStyle === 'compact' || settings.layoutStyle === 'wide' ? settings.layoutStyle : 'modern'
    // Clearing a setting in admin must clear it here too: only ever
    // setting left the old colour/font stuck for the whole SPA session.
    // Visitor's own colour pick beats the admin default: only the
    // green (site-default) mode lets primaryColor through, and a
    // custom pick re-applies itself here so a settings reload can
    // never silently overwrite it.
    const visitor = loadPrefs()
    if (visitor.colourMode === 'custom') {
      root.style.setProperty('--primary', visitor.customColour)
      root.style.setProperty('--ring', visitor.customColour)
      root.style.setProperty('--primary-foreground', primaryForeground(visitor.customColour))
    } else if (visitor.colourMode !== 'green') {
      root.style.removeProperty('--primary')
      root.style.removeProperty('--ring')
      root.style.removeProperty('--primary-foreground')
    } else if (typeof settings.primaryColor === 'string' && HEX.test(settings.primaryColor)) {
      root.style.setProperty('--primary', settings.primaryColor)
      root.style.setProperty('--ring', settings.primaryColor)
      root.style.removeProperty('--primary-foreground')
    } else {
      root.style.removeProperty('--primary')
      root.style.removeProperty('--ring')
      root.style.removeProperty('--primary-foreground')
    }
    if (typeof settings.accentColor === 'string' && HEX.test(settings.accentColor)) {
      root.style.setProperty('--accent', settings.accentColor)
    } else {
      root.style.removeProperty('--accent')
    }
    const fontKey = loadPrefs().font || String(settings.fontFamily ?? 'geist')
    const stack = Object.hasOwn(FONT_STACKS, fontKey) ? FONT_STACKS[fontKey] : undefined
    if (stack) root.style.setProperty('--site-font', stack)
    else root.style.removeProperty('--site-font')
  }, [settings.enableAnimations, settings.roundedCorners, settings.layoutStyle, settings.primaryColor, settings.accentColor, settings.fontFamily, prefsTick])

  // Admin default theme applies only while the visitor has never
  // chosen a theme themselves (next-themes stores their pick).
  useEffect(() => {
    if (settings.loading) return
    try {
      // setTheme() itself writes localStorage 'theme', so the old
      // "no stored theme" test made the FIRST admin default permanent:
      // later default changes never reached anyone. A marker records
      // "this stored value came from the default"; a visitor pick
      // (stored value no longer matching the marker, or marker cleared
      // by the pickers) stops the default from overriding it.
      const stored = localStorage.getItem('theme')
      const fromDefault = localStorage.getItem(THEME_DEFAULT_KEY)
      const visitorPicked = Boolean(stored) && stored !== fromDefault
      if (!visitorPicked && (settings.defaultTheme === 'dark' || settings.defaultTheme === 'light' || settings.defaultTheme === 'system')) {
        localStorage.setItem(THEME_DEFAULT_KEY, settings.defaultTheme)
        if (theme !== settings.defaultTheme) setTheme(settings.defaultTheme)
      }
    } catch { /* storage unavailable */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.loading, settings.defaultTheme])

  if (settings.maintenanceMode === true && pathname && !pathname.startsWith('/admin')) {
    return (
      <div className="fixed inset-0 z-[90] flex items-center justify-center bg-background p-6 text-center" role="alert">
        <div>
          <p className="text-2xl font-bold">{typeof settings.name === 'string' && settings.name ? settings.name.slice(0, 80) : 'Gokul Saraswat'}</p>
          <p className="mt-2 text-muted-foreground">
            {typeof settings.maintenanceMessage === 'string' && settings.maintenanceMessage
              ? settings.maintenanceMessage.slice(0, 300)
              : 'Back soon — doing a quick upgrade.'}
          </p>
        </div>
      </div>
    )
  }
  return null
}
