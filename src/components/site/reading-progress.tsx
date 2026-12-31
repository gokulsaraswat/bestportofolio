'use client'

import { useAppSettings } from '@/hooks/use-app-settings'

import { useEffect, useState } from 'react'

function ReadingProgressInner() {
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    let raf = 0
    function update() {
      raf = 0
      const docHeight = document.documentElement.scrollHeight - window.innerHeight
      // Short page: reset instead of keeping a stale bar from before
      // content shrank / the window grew.
      setProgress(docHeight > 0 ? Math.min(Math.max((window.scrollY / docHeight) * 100, 0), 100) : 0)
    }
    function schedule() {
      if (!raf) raf = requestAnimationFrame(update)
    }
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    update()
    return () => {
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])

  const rounded = Math.round(progress)

  return (
    <>
      {/* Top progress bar */}
      <div
        className="fixed top-0 left-0 right-0 z-50 h-0.5 bg-primary/20"
        role="progressbar"
        aria-valuenow={rounded}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Reading progress"
      >
        <div
          className="h-full bg-primary transition-[width] duration-150 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>

    </>
  )
}

/** Admin toggle: Settings > Content (showReadingProgress). */
export function ReadingProgress() {
  const settings = useAppSettings()
  if (settings.showReadingProgress === false) return null
  return <ReadingProgressInner />
}
