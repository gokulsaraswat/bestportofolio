'use client'

import { useEffect, useState } from 'react'
import { Download, Share, X } from 'lucide-react'
import { useAppSettings } from '@/hooks/use-app-settings'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const DISMISS_KEY = 'pwa-install-dismissed-at'
const DISMISS_DAYS = 14

function recentlyDismissed() {
  try {
    const at = Number(localStorage.getItem(DISMISS_KEY))
    return at > 0 && Date.now() - at < DISMISS_DAYS * 24 * 60 * 60 * 1000
  } catch {
    return false
  }
}

/**
 * PWA glue: registers /sw.js (production only) and offers install.
 * Chrome/Android: captures beforeinstallprompt and shows our own card
 * instead of the mini-infobar. iOS Safari never fires that event, so
 * iPhone/iPad visitors get the Share -> Add to Home Screen steps.
 * Hidden when already installed (standalone) or dismissed <14 days ago.
 * Never shown in /admin (installing is a visitor action).
 */
export function Pwa() {
  const settings = useAppSettings()
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null)
  const [iosHint, setIosHint] = useState(false)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (settings.loading) return
    if (settings.enablePwa === false) {
      // Admin turned the PWA off: unregister so offline cache stops.
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations()
          .then((regs) => regs.forEach((reg) => reg.unregister()))
          .catch(() => {})
      }
      return
    }
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
        // Offline support is progressive enhancement; never break the page.
      })
    }

    if (settings.enablePwaInstallPrompt === false) return
    if (window.location.pathname.startsWith('/admin')) return
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as { standalone?: boolean }).standalone === true
    if (standalone || recentlyDismissed()) return

    const onPrompt = (e: Event) => {
      e.preventDefault()
      setInstallEvent(e as BeforeInstallPromptEvent)
      setVisible(true)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)

    const isIos = /iphone|ipad|ipod/i.test(window.navigator.userAgent)
    const isSafari = /safari/i.test(window.navigator.userAgent) && !/crios|fxios/i.test(window.navigator.userAgent)
    let timer: ReturnType<typeof setTimeout> | undefined
    if (isIos && isSafari) {
      // Let the visitor read first; don't cover the hero on arrival.
      timer = setTimeout(() => {
        setIosHint(true)
        setVisible(true)
      }, (typeof settings.pwaInstallDelaySec === 'number' ? settings.pwaInstallDelaySec : 20) * 1000)
    }
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      if (timer) clearTimeout(timer)
    }
  }, [settings.loading, settings.enablePwa, settings.enablePwaInstallPrompt, settings.pwaInstallDelaySec])

  if (!visible || (!installEvent && !iosHint)) return null

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()))
    } catch {
      // Private mode: dismissal just won't persist.
    }
    setVisible(false)
  }

  const install = async () => {
    if (!installEvent) return
    await installEvent.prompt()
    const { outcome } = await installEvent.userChoice
    setInstallEvent(null)
    if (outcome === 'accepted') setVisible(false)
    else dismiss()
  }

  return (
    <div
      role="region"
      aria-label="Install this site as an app"
      className="glass fixed bottom-[calc(9.75rem+env(safe-area-inset-bottom))] left-1/2 z-40 flex w-[min(92vw,24rem)] -translate-x-1/2 items-center gap-3 rounded-2xl border p-3 shadow-2xl md:bottom-24"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
        {iosHint ? <Share className="h-5 w-5" aria-hidden="true" /> : <Download className="h-5 w-5" aria-hidden="true" />}
      </span>
      <p className="min-w-0 flex-1 text-sm leading-snug">
        <span className="font-semibold">Install {typeof settings.pwaShortName === 'string' && settings.pwaShortName ? settings.pwaShortName : 'Gokul Saraswat'}</span>
        <span className="block text-xs text-muted-foreground">
          {iosHint
            ? 'Tap Share, then “Add to Home Screen”. Works offline after that.'
            : 'One tap, home-screen app, works offline.'}
        </span>
      </p>
      {installEvent && (
        <button
          type="button"
          onClick={install}
          className="min-h-11 shrink-0 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground"
        >
          Install
        </button>
      )}
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss install prompt"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  )
}
