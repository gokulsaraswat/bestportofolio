'use client'

import { useEffect, useState } from 'react'
import { loadPrefs, PREFS_EVENT, type VisitorPrefs } from '@/components/site/visitor-settings'
import { translate } from '@/lib/i18n'

/** Current chrome language: visitor pick, else IP default (IN -> Hindi). */
export function useLanguage() {
  const [lang, setLang] = useState('en')
  useEffect(() => {
    const apply = (prefs: VisitorPrefs) => {
      if (prefs.language) {
        setLang(prefs.language)
        document.documentElement.lang = prefs.language
      }
    }
    const stored = loadPrefs()
    if (stored.language) apply(stored)
    else {
      fetch('/api/locale').then((r) => (r.ok ? r.json() : null)).then((data) => {
        if (data?.language && data.language !== 'en') {
          setLang(data.language)
          document.documentElement.lang = data.language
        }
      }).catch(() => {})
    }
    const onPrefs = (e: Event) => apply((e as CustomEvent<VisitorPrefs>).detail)
    window.addEventListener(PREFS_EVENT, onPrefs)
    return () => window.removeEventListener(PREFS_EVENT, onPrefs)
  }, [])
  return { lang, t: (key: string) => translate(lang, key) }
}
