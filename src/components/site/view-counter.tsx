'use client'

import { useAppSettings } from '@/hooks/use-app-settings'

import { useState, useEffect } from 'react'
import { Eye } from 'lucide-react'

/**
 * ViewCounter — privacy-friendly view counter using localStorage.
 * Increments once per page visit (per entity) per browser.
 * No tracking, no cookies, no backend — purely local engagement signal.
 */
function ViewCounterInner({ id, label = 'views' }: { id: string; label?: string }) {
  const [count, setCount] = useState<number | null>(null)

  useEffect(() => {
    try {
      const key = `views:${id}`
      const today = new Date().toDateString()
      const seenKey = `viewed:${id}:${today}`
      // One seen-key per entity per day accumulated forever; drop every
      // stale one (any entity) so localStorage does not grow unbounded.
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i)
        if (k?.startsWith('viewed:') && !k.endsWith(`:${today}`)) localStorage.removeItem(k)
      }
      const raw = localStorage.getItem(key)
      const parsed = raw ? parseInt(raw, 10) : 0
      // A hand-edited/corrupt value must not render as -5 or 1e21 views.
      const current = Number.isFinite(parsed) ? Math.min(Math.max(parsed, 0), 1_000_000_000) : 0

      // Increment once per day per entity
      if (!localStorage.getItem(seenKey)) {
        const next = current + 1
        localStorage.setItem(key, String(next))
        localStorage.setItem(seenKey, '1')
        setCount(next)
      } else {
        setCount(current)
      }
    } catch {
      setCount(null)
    }
  }, [id])

  if (count === null) return null

  return (
    <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
      <Eye className="h-3.5 w-3.5" />
      {count.toLocaleString('en-US')} {label}
    </span>
  )
}

/** Admin toggle: Settings > Content (showViewCounter). */
export function ViewCounter(props: Parameters<typeof ViewCounterInner>[0]) {
  const settings = useAppSettings()
  if (settings.showViewCounter === false) return null
  return <ViewCounterInner {...props} />
}
