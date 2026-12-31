'use client'

/**
 * Animated tech-stack strip: brand logos (Simple Icons CDN) + name in a
 * seamless marquee. Pauses on hover/focus/touch, honours
 * prefers-reduced-motion (globals.css .marquee-* rules: static wrap),
 * unknown tech falls back to a plain text chip. One slim line — it
 * never eats vertical space.
 */

import { useState } from 'react'
import { techIconUrl } from '@/lib/tech-icons'

export function TechChip({ name, large = false, onSelect }: { name: string; large?: boolean; onSelect?: (name: string) => void }) {
  const [failed, setFailed] = useState(false)
  const icon = failed ? null : techIconUrl(name)
  const inner = (<>
      {icon && (
        // eslint-disable-next-line @next/next/no-img-element -- CDN brand mark, fixed size, hides on error
        <img src={icon} alt="" aria-hidden="true" width={large ? 20 : 16} height={large ? 20 : 16}
          loading="lazy" decoding="async" onError={() => setFailed(true)} className={large ? 'h-5 w-5' : 'h-4 w-4'} />
      )}
      {name}
    </>)
  if (onSelect) return (
    <button type="button" onClick={() => onSelect(name)} aria-label={`Filter by ${name}`}
      className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-card font-medium transition-all hover:scale-105 hover:bg-primary/10 active:scale-95 ${large ? 'px-4 py-2.5 text-sm' : 'px-3 py-1.5 text-xs'}`}>
      {inner}
    </button>
  )
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-2 rounded-full bg-card font-medium transition-colors hover:bg-primary/10 ${
        large ? 'px-4 py-2.5 text-sm' : 'px-3 py-1.5 text-xs'
      }`}
    >
      {inner}
    </span>
  )
}

export function StackMarquee({
  items, label = 'Tech stack', speed = 'normal', onSelect,
}: {
  items: string[]
  label?: string
  speed?: 'slow' | 'normal' | 'fast'
  onSelect?: (name: string) => void
}) {
  const [touched, setTouched] = useState(false)
  const unique = [...new Set(items.map((i) => i.trim()).filter(Boolean))]
  if (unique.length === 0) return null
  const duration = speed === 'slow' ? '60s' : speed === 'fast' ? '24s' : '40s'
  const row = (hidden: boolean) => (
    <div className="flex shrink-0 items-center gap-2 pr-2" aria-hidden={hidden || undefined}>
      {unique.map((name) => (
        <TechChip key={name} name={name} large onSelect={hidden ? undefined : onSelect} />
      ))}
    </div>
  )
  return (
    <div
      className="marquee-viewport filter-row overflow-x-auto py-1"
      role="region"
      aria-label={label}
      onTouchStart={() => setTouched(true)}
      onTouchEnd={() => setTouched(false)}
      onTouchCancel={() => setTouched(false)}
    >
      <div
        className="marquee-track"
        data-direction="left"
        style={{
          ['--marquee-duration' as string]: duration,
          animationPlayState: touched ? 'paused' : undefined,
        }}
      >
        {row(false)}
        {row(true)}
      </div>
    </div>
  )
}
