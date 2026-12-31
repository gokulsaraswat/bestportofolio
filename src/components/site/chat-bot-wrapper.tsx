'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { ChatWidget } from '@/components/site/chat-widget'
import { loadPrefs, PREFS_EVENT, type VisitorPrefs } from '@/components/site/visitor-settings'

export function ChatBotWrapper() {
  const pathname = usePathname()
  const [visible, setVisible] = useState(false)
  const [checked, setChecked] = useState(false)
  const [visitorHidden, setVisitorHidden] = useState(false)

  useEffect(() => {
    setVisitorHidden(loadPrefs().hideChat)
    const onPrefs = (e: Event) => setVisitorHidden((e as CustomEvent<VisitorPrefs>).detail.hideChat)
    window.addEventListener(PREFS_EVENT, onPrefs)
    return () => window.removeEventListener(PREFS_EVENT, onPrefs)
  }, [])

  useEffect(() => {
    fetch('/api/chat-status')
      .then(r => r.json())
      .then(data => {
        setVisible(data.enabled === true)
        setChecked(true)
      })
      .catch(() => setChecked(true))
  }, [])

  // Don't render anything until we've checked
  if (!checked) return null
  // No Ask AI over /admin: it occluded the save bar and admin actions.
  if (!visible || visitorHidden || pathname?.startsWith('/admin')) return null

  return <ChatWidget />
}