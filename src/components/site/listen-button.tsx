'use client'

/**
 * Listen to a blog post (Web Speech API, on-device voices only — no
 * network, no audio file). Play / pause / resume / stop + speed chips.
 * Admin can disable/rename/set the default speed (Settings > Features);
 * visitors can hide it per-device (display settings). Hidden entirely
 * where speechSynthesis is unavailable instead of a dead button.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { Headphones, Pause, Play, Square } from 'lucide-react'
import { useAppSettings } from '@/hooks/use-app-settings'
import { loadPrefs, PREFS_EVENT, type VisitorPrefs } from '@/components/site/visitor-settings'
import { chunkSpeechText, markdownToSpeechText } from '@/lib/listen-text'

const RATES = [0.9, 1, 1.15, 1.3] as const
type Status = 'idle' | 'playing' | 'paused'

export function ListenButton({ title, content }: { title: string; content: string }) {
  const settings = useAppSettings()
  const [supported, setSupported] = useState(false)
  const [visitorHidden, setVisitorHidden] = useState(false)
  const [status, setStatus] = useState<Status>('idle')
  const [rate, setRate] = useState<number>(1)
  const rateTouched = useRef(false)
  const generation = useRef(0)

  const defaultRate =
    typeof settings.listenDefaultRate === 'number' && Number.isFinite(settings.listenDefaultRate)
      ? Math.min(2, Math.max(0.5, settings.listenDefaultRate))
      : 1

  useEffect(() => {
    setSupported('speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined')
    setVisitorHidden(loadPrefs().hideListen)
    const onPrefs = (e: Event) => {
      const detail = (e as CustomEvent<VisitorPrefs>).detail
      if (detail) setVisitorHidden(detail.hideListen === true)
    }
    window.addEventListener(PREFS_EVENT, onPrefs)
    return () => window.removeEventListener(PREFS_EVENT, onPrefs)
  }, [])

  // Admin default speed applies until the visitor picks their own.
  useEffect(() => {
    if (!rateTouched.current) setRate(defaultRate)
  }, [defaultRate])

  const stop = useCallback(() => {
    generation.current += 1
    try {
      window.speechSynthesis?.cancel()
    } catch {
      /* no engine */
    }
    setStatus('idle')
  }, [])

  // Leaving the post (or hiding the feature) must not keep talking.
  useEffect(() => stop, [stop, title])
  useEffect(() => {
    if (visitorHidden || settings.enableListen === false) stop()
  }, [visitorHidden, settings.enableListen, stop])

  if (!supported || settings.enableListen === false || visitorHidden) return null

  const label =
    typeof settings.listenLabel === 'string' && settings.listenLabel.trim()
      ? settings.listenLabel.trim().slice(0, 30)
      : 'Listen'

  const play = () => {
    if (status === 'paused') {
      window.speechSynthesis.resume()
      setStatus('playing')
      return
    }
    const chunks = chunkSpeechText(markdownToSpeechText(`${title}. ${content}`))
    if (chunks.length === 0) return
    const gen = ++generation.current
    window.speechSynthesis.cancel()
    chunks.forEach((chunk, index) => {
      const utterance = new SpeechSynthesisUtterance(chunk)
      utterance.rate = rate
      if (index === chunks.length - 1) {
        utterance.onend = () => {
          if (generation.current === gen) setStatus('idle')
        }
        utterance.onerror = () => {
          if (generation.current === gen) setStatus('idle')
        }
      }
      window.speechSynthesis.speak(utterance)
    })
    setStatus('playing')
  }

  const pause = () => {
    window.speechSynthesis.pause()
    setStatus('paused')
  }

  const pickRate = (next: number) => {
    rateTouched.current = true
    setRate(next)
    // Rate is per-utterance; restart from the top at the new speed
    // rather than silently keeping the old one for queued chunks.
    if (status !== 'idle') {
      stop()
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2" aria-label={`${label} to this post`}>
      {status === 'playing' ? (
        <button
          type="button"
          onClick={pause}
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
        >
          <Pause className="h-4 w-4" aria-hidden /> Pause
        </button>
      ) : (
        <button
          type="button"
          onClick={play}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border px-4 text-sm font-medium text-muted-foreground transition-colors hover:border-primary/60 hover:text-primary"
        >
          {status === 'paused' ? (
            <Play className="h-4 w-4" aria-hidden />
          ) : (
            <Headphones className="h-4 w-4" aria-hidden />
          )}
          {status === 'paused' ? 'Resume' : label}
        </button>
      )}
      {status !== 'idle' && (
        <button
          type="button"
          onClick={stop}
          aria-label="Stop listening"
          className="grid h-11 w-11 place-items-center rounded-full border border-border text-muted-foreground transition-colors hover:border-primary/60 hover:text-primary"
        >
          <Square className="h-4 w-4" aria-hidden />
        </button>
      )}
      <span className="flex items-center gap-1" role="group" aria-label="Listening speed">
        {RATES.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={rate === value}
            onClick={() => pickRate(value)}
            className={`min-h-11 rounded-full px-2.5 text-xs font-medium transition-colors sm:min-h-9 ${
              rate === value
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-accent hover:text-foreground'
            }`}
          >
            {value}×
          </button>
        ))}
      </span>
      <span role="status" className="sr-only">
        {status === 'playing' ? 'Reading this post aloud' : status === 'paused' ? 'Paused' : ''}
      </span>
    </div>
  )
}
