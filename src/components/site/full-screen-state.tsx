'use client'

import Link from 'next/link'
import { motion, useReducedMotion } from 'framer-motion'
import { Home, RotateCcw } from 'lucide-react'
import { useAppSettings } from '@/hooks/use-app-settings'
import { safeMediaSrc } from '@/lib/safe-url'
import { isVideoFile, isGif } from '@/lib/video-preview'

/**
 * Full-screen error / offline / 404 (Ft, most important): crazy
 * transparent animated GS SVG by default; admin can swap in any
 * video / GIF / SVG / image (errorMediaUrl / offlineMediaUrl) and
 * headings — same on phone, tablet, laptop. Reduced motion = calm.
 */
export function FullScreenState({
  kind,
  heading,
  message,
  onRetry,
  secondaryHref,
  secondaryLabel,
}: {
  kind: 'error' | 'offline' | 'notfound'
  heading: string
  message: string
  onRetry?: () => void
  secondaryHref?: string
  secondaryLabel?: string
}) {
  const settings = useAppSettings()
  const reduce = useReducedMotion()
  const mediaKey = kind === 'offline' ? 'offlineMediaUrl' : 'errorMediaUrl'
  const headingKey = kind === 'offline' ? 'offlineHeading' : kind === 'notfound' ? 'notFoundHeading' : 'errorHeading'
  const media = safeMediaSrc(typeof settings[mediaKey] === 'string' ? (settings[mediaKey] as string) : '')
  const adminHeading =
    typeof settings[headingKey] === 'string' && (settings[headingKey] as string).trim()
      ? (settings[headingKey] as string).slice(0, 80)
      : heading
  const copy = (key: string, fallback: string) =>
    typeof settings[key] === 'string' && (settings[key] as string).trim()
      ? (settings[key] as string) : fallback
  const adminMessage = copy(
    kind === 'offline' ? 'offlineText' : kind === 'notfound' ? 'notFoundText' : 'errorText', message)

  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-4 py-10 text-center">
      {/* Transparent animated backdrop */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {media && isVideoFile(media) ? (
          <video src={media} autoPlay={!reduce} muted loop playsInline className="h-full w-full object-cover opacity-35" />
        ) : media ? (
          // eslint-disable-next-line @next/next/no-img-element -- admin error/offline media (GIF/SVG/image)
          <img src={media} alt="" className={`h-full w-full object-cover opacity-35 ${isGif(media) ? '' : 'ken-burns'}`} />
        ) : (
          <svg viewBox="0 0 800 600" className="h-full w-full opacity-60" preserveAspectRatio="xMidYMid slice">
            <defs>
              <linearGradient id="gs-grad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.55" />
                <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.05" />
              </linearGradient>
            </defs>
            {[0, 1, 2].map((i) => (
              <motion.circle
                key={i}
                cx={200 + i * 200} cy={300} r={120 + i * 45}
                fill="none" stroke="url(#gs-grad)" strokeWidth="1.5" strokeDasharray="6 10"
                animate={reduce ? undefined : { rotate: i % 2 ? -360 : 360, scale: [1, 1.08, 1] }}
                transition={{ duration: 26 + i * 8, repeat: Infinity, ease: 'linear' }}
                style={{ transformOrigin: `${200 + i * 200}px 300px` }}
              />
            ))}
            <motion.text
              x="400" y="330" textAnchor="middle" fontSize="190" fontWeight="900"
              fill="url(#gs-grad)" letterSpacing="-8"
              animate={reduce ? undefined : { y: [330, 306, 330], rotate: [0, -2, 0] }}
              transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
            >
              GS
            </motion.text>
          </svg>
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-background/40 via-transparent to-background/70" />
      </div>

      <motion.div
        initial={reduce ? false : { opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', damping: 22, stiffness: 260 }}
        className="glass-mirror relative w-full max-w-md rounded-[2rem] px-6 py-10"
      >
        <p className="font-mono text-xs uppercase tracking-[0.3em] text-primary">
          {kind === 'offline' ? 'Offline' : kind === 'notfound' ? '404' : 'Oops'}
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{adminHeading}</h1>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">{adminMessage}</p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-2">
          {onRetry && (
            <button type="button" onClick={onRetry}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition-transform hover:scale-105 active:scale-95">
              <RotateCcw className="h-4 w-4" aria-hidden /> {copy('tryAgainLabel', 'Try again')}
            </button>
          )}
          <Link href="/"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border px-5 text-sm font-medium transition-all hover:scale-105 hover:border-primary/50 hover:text-primary active:scale-95">
            <Home className="h-4 w-4" aria-hidden /> {copy('goHomeLabel', 'Go home')}
          </Link>
          {secondaryHref && secondaryLabel && (
            <Link href={secondaryHref}
              className="inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition-transform hover:scale-105 active:scale-95">
              {secondaryLabel}
            </Link>
          )}
          {kind === 'offline' && (
            <Link href="/saved"
              className="inline-flex min-h-11 items-center rounded-full border border-border px-5 text-sm font-medium transition-all hover:scale-105 hover:border-primary/50 hover:text-primary active:scale-95">
              {copy('savedPagesLabel', 'Saved pages')}
            </Link>
          )}
        </div>
      </motion.div>
    </main>
  )
}
