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

export function TechChip({ name, large = false }: { name: string; large?: boolean }) {
  const [failed, setFailed] = useState(false)
  const icon = failed ? null : techIconUrl(name)
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-2 rounded-full border border-border bg-card font-medium transition-colors hover:border-primary/50 ${
        large ? 'px-4 py-2.5 text-sm' : 'px-3 py-1.5 text-xs'
      }`}
    >
      {icon && (
        // eslint-disable-next-line @next/next/no-img-element -- CDN brand mark, fixed size, hides on error
        <img
          src={icon}
          alt=""
          aria-hidden="true"
          width={large ? 20 : 16}
          height={large ? 20 : 16}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className={large ? 'h-5 w-5' : 'h-4 w-4'}
        />
      )}
      {name}
    </span>
  )
}

export function StackMarquee({
  items, label = 'Tech stack', speed = 'normal',
}: {
  items: string[]
  label?: string
  speed?: 'slow' | 'normal' | 'fast'
}) {
  const [touched, setTouched] = useState(false)
  const unique = [...new Set(items.map((i) => i.trim()).filter(Boolean))]
  if (unique.length === 0) return null
  const duration = speed === 'slow' ? '60s' : speed === 'fast' ? '24s' : '40s'
  const row = (hidden: boolean) => (
    <div className="flex shrink-0 items-center gap-2 pr-2" aria-hidden={hidden || undefined}>
      {unique.map((name) => (
        <TechChip key={name} name={name} large />
      ))}
    </div>
  )
  return (
    <div
      className="marquee-viewport overflow-hidden py-1"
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
