'use client'

import { useEffect, useRef, useState } from 'react'
import { Laptop, MonitorSmartphone, RotateCw, Smartphone, Tablet, X } from 'lucide-react'

export type PreviewDevice = 'phone' | 'tablet' | 'laptop'
const WIDTHS: Record<PreviewDevice, number> = { phone: 390, tablet: 768, laptop: 1280 }
const PATHS = [
  { label: 'Home', path: '/' }, { label: 'Projects', path: '/projects' },
  { label: 'Blog', path: '/blog' }, { label: 'Courses', path: '/courses' },
  { label: 'Snippets', path: '/snippets' }, { label: 'GATE 2027', path: '/projects/gate-2027-cs-da' },
  { label: 'About', path: '/about' }, { label: 'Saved', path: '/saved' },
  { label: 'Contact', path: '/contact' },
] as const

/**
 * Live site preview at phone/tablet/laptop widths. Unsaved Settings
 * edits are posted into the iframe (same-origin only); the public
 * useAppSettings hook merges them, so copy/colours/toggles preview
 * before Save. Private fields never cross: caller filters, receiver
 * filters again to public registry keys.
 */
export function SitePreview({
  settings, initialPath = '/', onClose, autoFocusClose = false,
}: {
  settings?: Record<string, unknown>
  initialPath?: string
  onClose?: () => void
  /** Fullscreen preview only: move focus to Close on open. Inline
      Settings preview leaves focus on its Preview toggle. */
  autoFocusClose?: boolean
}) {
  const [device, setDevice] = useState<PreviewDevice>('phone')
  // Select must agree with the iframe: unknown initial paths fall back.
  const [path, setPath] = useState(
    PATHS.some((p) => p.path === initialPath) ? initialPath : '/',
  )
  const [nonce, setNonce] = useState(0)
  const [boxW, setBoxW] = useState(0)
  const frameRef = useRef<HTMLIFrameElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const post = () => {
    if (!settings) return
    frameRef.current?.contentWindow?.postMessage(
      { type: 'portfolio-preview-settings', settings },
      window.location.origin,
    )
  }
  useEffect(() => {
    if (!settings) return
    const t = setTimeout(() => {
      frameRef.current?.contentWindow?.postMessage(
        { type: 'portfolio-preview-settings', settings },
        window.location.origin,
      )
    }, 120)
    return () => clearTimeout(t)
  }, [settings])
  useEffect(() => {
    const el = boxRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setBoxW(el.clientWidth))
    ro.observe(el); setBoxW(el.clientWidth)
    return () => ro.disconnect()
  }, [])

  const w = WIDTHS[device]
  const scale = boxW > 0 ? Math.min(1, boxW / w) : 1
  const devices = [
    { id: 'phone' as const, label: 'Phone', icon: Smartphone },
    { id: 'tablet' as const, label: 'Tablet', icon: Tablet },
    { id: 'laptop' as const, label: 'Laptop', icon: Laptop },
  ]
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-1.5 px-2 py-2">
        <MonitorSmartphone className="hidden h-4 w-4 shrink-0 text-primary min-[400px]:block" aria-hidden />
        <div className="flex shrink-0 rounded-full bg-muted p-0.5" role="group" aria-label="Preview device">
          {devices.map((d) => (
            <button key={d.id} type="button" aria-pressed={device === d.id} onClick={() => setDevice(d.id)}
              className={`inline-flex h-9 items-center gap-1 rounded-full px-2 text-xs font-medium sm:px-2.5 ${device === d.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}>
              <d.icon className="h-3.5 w-3.5" aria-hidden /><span className="max-sm:sr-only">{d.label}</span>
            </button>
          ))}
        </div>
        <select aria-label="Preview page" value={path} onChange={(e) => setPath(e.target.value)}
          className="h-9 min-w-0 flex-1 rounded-full border border-border bg-background px-2 text-xs sm:max-w-[10rem]">
          {PATHS.map((p) => <option key={p.path} value={p.path}>{p.label}</option>)}
        </select>
        <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground max-sm:hidden">{w}px{settings ? ' · live edits' : ''}</span>
        <button type="button" aria-label="Reload preview" onClick={() => setNonce((n) => n + 1)}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground">
          <RotateCw className="h-3.5 w-3.5" aria-hidden />
        </button>
        {onClose && (
          <button type="button" aria-label="Close preview" onClick={onClose} autoFocus={autoFocusClose}
            className="ml-auto grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground">
            <X className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>
      <div ref={boxRef} className="relative min-h-0 flex-1 overflow-hidden bg-muted/40">
        {/* Wait for the measured box: scale=1 before that flashed a
            1280px laptop frame overflowing a phone-width admin. */}
        {boxW > 0 && (
        <div className="mx-auto h-full" style={{ width: w * scale }}>
          <iframe
            key={`${path}-${nonce}`}
            ref={frameRef}
            src={path}
            title={`Site preview (${device})`}
            onLoad={post}
            className="origin-top-left border-0 bg-background shadow-xl"
            style={{ width: w, height: `${100 / scale}%`, transform: `scale(${scale})` }}
          />
        </div>
        )}
      </div>
    </div>
  )
}
