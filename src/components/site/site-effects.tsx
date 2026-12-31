'use client'

/**
 * Admin-gated visual effects: particle background and custom cursor.
 * Both were stored-only settings before; they now render for real,
 * only when the admin enables them, never on touch devices, and
 * never when the visitor asked for reduced motion.
 */

import { useEffect, useRef, useState } from 'react'
import { useAppSettings } from '@/hooks/use-app-settings'
import { loadPrefs, PREFS_EVENT } from '@/components/site/visitor-settings'

function effectsAllowed(): boolean {
  if (typeof window === 'undefined') return false
  if (!window.matchMedia('(pointer: fine)').matches) return false
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  try {
    if (loadPrefs().reduceMotion) return false
  } catch { /* prefs unavailable */ }
  return true
}

function usePrefsTick(): number {
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const onPrefs = () => setTick((t) => t + 1)
    window.addEventListener(PREFS_EVENT, onPrefs)
    return () => window.removeEventListener(PREFS_EVENT, onPrefs)
  }, [])
  return tick
}

export function Particles() {
  const settings = useAppSettings()
  // effectsAllowed() reads prefs once per effect run: without this,
  // toggling Reduce motion in Display settings left particles/cursor
  // running until reload.
  const prefsTick = usePrefsTick()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const enabled = settings.enableParticles === true && settings.enableAnimations !== false

  useEffect(() => {
    if (!enabled || !effectsAllowed()) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let raf = 0
    let w = 0
    let h = 0
    const resize = () => {
      w = canvas.width = window.innerWidth
      h = canvas.height = window.innerHeight
    }
    resize()
    window.addEventListener('resize', resize)

    const color =
      typeof settings.primaryColor === 'string' ? settings.primaryColor : '#4caf7d'
    const dots = Array.from({ length: 48 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.25,
      vy: (Math.random() - 0.5) * 0.25,
      r: Math.random() * 1.6 + 0.4,
    }))

    const tick = () => {
      if (document.hidden) { raf = requestAnimationFrame(tick); return }
      ctx.clearRect(0, 0, w, h)
      ctx.fillStyle = color
      for (const d of dots) {
        d.x = (d.x + d.vx + w) % w
        d.y = (d.y + d.vy + h) % h
        ctx.globalAlpha = 0.35
        ctx.beginPath()
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [enabled, settings.primaryColor, prefsTick])

  if (!enabled) return null
  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0"
    />
  )
}

export function CustomCursor() {
  const settings = useAppSettings()
  const prefsTick = usePrefsTick()
  const dotRef = useRef<HTMLDivElement>(null)
  const ringRef = useRef<HTMLDivElement>(null)
  const visitorCursor = loadPrefs().cursorEffect
  const enabled = visitorCursor !== null && visitorCursor !== undefined ? visitorCursor : settings.enableCustomCursor === true
  const magnetic = settings.cursorMagneticSnap !== false

  useEffect(() => {
    if (!enabled || !effectsAllowed()) return
    const dot = dotRef.current
    const ring = ringRef.current
    if (!dot || !ring) return

    document.documentElement.classList.add('custom-cursor-on')
    let x = -100
    let y = -100
    let rx = -100
    let ry = -100
    let raf = 0

    const onMove = (event: MouseEvent) => {
      x = event.clientX
      y = event.clientY
      dot.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`
      if (magnetic) {
        const target = (event.target as HTMLElement | null)?.closest(
          'a, button, [role="button"], input, select, textarea, label'
        ) as HTMLElement | null
        if (target) {
          const rect = target.getBoundingClientRect()
          rx = rect.left + rect.width / 2
          ry = rect.top + rect.height / 2
          ring.style.width = `${Math.max(rect.width, 36)}px`
          ring.style.height = `${Math.max(rect.height, 36)}px`
          ring.style.borderRadius = '12px'
          return
        }
      }
      ring.style.width = '36px'
      ring.style.height = '36px'
      ring.style.borderRadius = '9999px'
    }
    const tick = () => {
      if (!magnetic || ring.style.borderRadius === '9999px') {
        rx += (x - rx) * 0.18
        ry += (y - ry) * 0.18
      }
      ring.style.transform = `translate(${rx}px, ${ry}px) translate(-50%, -50%)`
      raf = requestAnimationFrame(tick)
    }
    window.addEventListener('mousemove', onMove, { passive: true })
    raf = requestAnimationFrame(tick)
    return () => {
      document.documentElement.classList.remove('custom-cursor-on')
      window.removeEventListener('mousemove', onMove)
      cancelAnimationFrame(raf)
    }
  }, [enabled, magnetic, prefsTick])

  if (!enabled) return null
  return (
    <>
      <div
        ref={dotRef}
        aria-hidden="true"
        className="pointer-events-none fixed left-0 top-0 z-[100] hidden h-1.5 w-1.5 rounded-full bg-primary md:block"
      />
      <div
        ref={ringRef}
        aria-hidden="true"
        className="pointer-events-none fixed left-0 top-0 z-[100] hidden h-9 w-9 rounded-full border border-primary/60 transition-[width,height,border-radius] duration-200 md:block"
      />
    </>
  )
}
