'use client'

/**
 * Visitor customisation (GATE-Settings style, per-device): theme,
 * text size, reduced motion and music visibility. Stored only in
 * this browser (localStorage), applied via <html> data attributes
 * that globals.css keys off, and broadcast so widgets (music) react
 * without a reload. Opens from the navbar gear ('open-visitor-settings').
 */

import { useCallback, useEffect, useState } from 'react'
import { useTheme } from 'next-themes'
import { Contrast, MessageCircle, Music, RotateCcw, Type, Wind, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAppSettings } from '@/hooks/use-app-settings'

export interface VisitorPrefs {
  textSize: 'small' | 'medium' | 'large'
  reduceMotion: boolean
  hideMusic: boolean
  hideChat: boolean
  highContrast: boolean
}

export const PREFS_KEY = 'portfolio-visitor-prefs'
export const PREFS_EVENT = 'visitor-prefs-changed'

const DEFAULTS: VisitorPrefs = { textSize: 'medium', reduceMotion: false, hideMusic: false, hideChat: false, highContrast: false }

export function loadPrefs(): VisitorPrefs {
  try {
    return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') as Partial<VisitorPrefs>) }
  } catch {
    return DEFAULTS
  }
}

function applyPrefs(prefs: VisitorPrefs) {
  const root = document.documentElement
  root.dataset.textSize = prefs.textSize
  root.dataset.reduceMotion = prefs.reduceMotion ? 'true' : 'false'
  root.dataset.highContrast = prefs.highContrast ? 'true' : 'false'
}

export function VisitorSettings() {
  const [open, setOpen] = useState(false)
  const [prefs, setPrefs] = useState<VisitorPrefs>(DEFAULTS)
  const { theme, setTheme } = useTheme()

  useEffect(() => {
    const stored = loadPrefs()
    setPrefs(stored)
    applyPrefs(stored)
    const onOpen = () => setOpen(true)
    window.addEventListener('open-visitor-settings', onOpen)
    return () => window.removeEventListener('open-visitor-settings', onOpen)
  }, [])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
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

  const row = 'flex items-center justify-between gap-4 py-3 border-b last:border-0'
  const chip = (active: boolean) =>
    `min-h-11 sm:min-h-9 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
      active ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:border-primary/50'
    }`

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-background/60 p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Display settings"
      onClick={() => setOpen(false)}
    >
      <div
        className="glass w-full max-w-md rounded-2xl border p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-base font-semibold">Display settings</h2>
          <Button variant="ghost" size="icon" className="h-11 w-11 sm:h-9 sm:w-9" aria-label="Close settings" onClick={() => setOpen(false)}>
            <X className="h-4 w-4" />
          </Button>
        </div>
        <p className="mb-2 text-xs text-muted-foreground">Saved on this device only.</p>

        <div className={row}>
          <span className="text-sm font-medium">Theme</span>
          <div className="flex gap-1.5" role="group" aria-label="Theme">
            {(['dark', 'light', 'system'] as const).map((value) => (
              <button key={value} type="button" aria-pressed={theme === value} className={chip(theme === value)} onClick={() => setTheme(value)}>
                {value[0].toUpperCase() + value.slice(1)}
              </button>
            ))}
          </div>
        </div>

        <div className={row}>
          <span className="flex items-center gap-2 text-sm font-medium"><Type className="h-4 w-4 text-primary" aria-hidden />Text size</span>
          <div className="flex gap-1.5" role="group" aria-label="Text size">
            {(['small', 'medium', 'large'] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={prefs.textSize === value}
                className={chip(prefs.textSize === value)}
                onClick={() => update({ ...prefs, textSize: value })}
              >
                {value === 'small' ? 'S' : value === 'medium' ? 'M' : 'L'}
              </button>
            ))}
          </div>
        </div>

        <div className={row}>
          <span className="flex items-center gap-2 text-sm font-medium"><Wind className="h-4 w-4 text-primary" aria-hidden />Reduce motion</span>
          <button
            type="button"
            role="switch"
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
            aria-checked={!prefs.hideMusic}
            className={chip(!prefs.hideMusic)}
            onClick={() => update({ ...prefs, hideMusic: !prefs.hideMusic })}
          >
            {prefs.hideMusic ? 'Hidden' : 'Shown'}
          </button>
        </div>

        <div className={row}>
          <span className="flex items-center gap-2 text-sm font-medium"><MessageCircle className="h-4 w-4 text-primary" aria-hidden />Ask AI chat</span>
          <button type="button" role="switch" aria-checked={!prefs.hideChat} className={chip(!prefs.hideChat)} onClick={() => update({ ...prefs, hideChat: !prefs.hideChat })}>
            {prefs.hideChat ? 'Hidden' : 'Shown'}
          </button>
        </div>

        <div className={row}>
          <span className="flex items-center gap-2 text-sm font-medium"><Contrast className="h-4 w-4 text-primary" aria-hidden />High contrast</span>
          <button type="button" role="switch" aria-checked={prefs.highContrast} className={chip(prefs.highContrast)} onClick={() => update({ ...prefs, highContrast: !prefs.highContrast })}>
            {prefs.highContrast ? 'On' : 'Off'}
          </button>
        </div>

        <div className={row}>
          <span className="flex items-center gap-2 text-sm font-medium"><RotateCcw className="h-4 w-4 text-primary" aria-hidden />Reset</span>
          <button type="button" className={chip(false)} onClick={() => { update(DEFAULTS); setTheme('dark') }}>
            Defaults
          </button>
        </div>
      </div>
    </div>
  )
}

/**
 * Applies admin site settings that are presentational: animations and
 * rounded corners. (Colours/hero copy stay design-token driven; the
 * settings screen labels those as stored-only.)
 */
export function SiteSettingsApplier() {
  const settings = useAppSettings()
  useEffect(() => {
    const root = document.documentElement
    root.dataset.adminMotion = settings.enableAnimations === false ? 'off' : 'on'
    root.dataset.rounded = settings.roundedCorners === false ? 'false' : 'true'
  }, [settings.enableAnimations, settings.roundedCorners])
  return null
}
