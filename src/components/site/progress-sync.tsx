'use client'

import { useEffect } from 'react'
import { READING_LIST_KEY } from '@/lib/reading-list'
import { RECENT_KEY } from '@/lib/recently-viewed'

/**
 * Logged-in benefits (Ft): saved list + recently viewed follow the
 * account. On load, server progress merges into this device (union,
 * nothing lost); on leave, the merged state pushes back. Guests
 * keep pure localStorage exactly as before.
 */
function readArray(key: string): unknown[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function unionBy(a: unknown[], b: unknown[]): unknown[] {
  const seen = new Set<string>()
  const out: unknown[] = []
  for (const item of [...a, ...b]) {
    const id = JSON.stringify(item)
    if (!seen.has(id)) { seen.add(id); out.push(item) }
  }
  return out.slice(0, 200)
}

export function ProgressSync() {
  useEffect(() => {
    let cancelled = false
    const push = () => {
      const payload = JSON.stringify({
        saved: readArray(READING_LIST_KEY),
        recent: readArray(RECENT_KEY),
      })
      fetch('/api/progress', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: true,
      }).catch(() => {})
    }
    fetch('/api/progress')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data?.authenticated) return
        const server = (data.progress ?? {}) as Record<string, unknown>
        const saved = unionBy(
          Array.isArray(server.saved) ? server.saved : [],
          readArray(READING_LIST_KEY),
        )
        const recent = unionBy(
          Array.isArray(server.recent) ? server.recent : [],
          readArray(RECENT_KEY),
        )
        try {
          localStorage.setItem(READING_LIST_KEY, JSON.stringify(saved))
          localStorage.setItem(RECENT_KEY, JSON.stringify(recent))
        } catch { /* storage unavailable */ }
        push()
        window.addEventListener('pagehide', push)
      })
      .catch(() => {})
    return () => {
      cancelled = true
      window.removeEventListener('pagehide', push)
    }
  }, [])
  return null
}
