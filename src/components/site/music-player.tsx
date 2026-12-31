'use client'

/**
 * Persistent opt-in music mini-player (root layout, every page).
 * - Never autoplays and never starts on unrelated clicks: audio is only
 *   created/loaded after the visitor presses Play (preload none).
 * - Track defaults to /background-music.mp3 (verified in public/) unless
 *   admin settings provide musicUrl; hidden only when enableMusic=false.
 * - Volume + position persist in localStorage; playback itself does not
 *   auto-resume after reload. Pauses when the tab is hidden and resumes
 *   on return only if it was playing. Media Session API wired for
 *   lock-screen / headset controls.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { Music, Pause, Play, Volume2, VolumeX } from 'lucide-react'
import { useMounted } from '@/hooks/use-mounted'
import { loadPrefs, PREFS_EVENT, type VisitorPrefs } from '@/components/site/visitor-settings'

const DEFAULT_TRACK = '/background-music.mp3'
const STORAGE_KEY = 'portfolio-music'

interface StoredState {
  volume?: number
  position?: number
  track?: string
}

function loadStored(): StoredState {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') as StoredState
  } catch {
    return {}
  }
}

export function MusicPlayer() {
  const mounted = useMounted()
  const [track, setTrack] = useState<string | null>(null)
  const [enabled, setEnabled] = useState(true)
  const [visitorHidden, setVisitorHidden] = useState(false)
  const [ready, setReady] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(false)
  const [progress, setProgress] = useState(0)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const wasPlayingRef = useRef(false)
  const volumeRef = useRef(0.3)
  const mutedRef = useRef(false)

  useEffect(() => {
    setVisitorHidden(loadPrefs().hideMusic)
    const onPrefs = (e: Event) => {
      setVisitorHidden((e as CustomEvent<VisitorPrefs>).detail.hideMusic)
    }
    window.addEventListener(PREFS_EVENT, onPrefs)
    return () => window.removeEventListener(PREFS_EVENT, onPrefs)
  }, [])

  useEffect(() => {
    fetch('/api/settings')
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        setEnabled(data?.enableMusic !== false)
        setTrack(typeof data?.musicUrl === 'string' && data.musicUrl ? data.musicUrl : DEFAULT_TRACK)
        setReady(true)
      })
      .catch(() => {
        setTrack(DEFAULT_TRACK)
        setReady(true)
      })
  }, [])

  const persist = useCallback(() => {
    const audio = audioRef.current
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          volume: volumeRef.current,
          position: audio ? audio.currentTime : 0,
          track: track ?? DEFAULT_TRACK,
        } satisfies StoredState),
      )
    } catch { /* storage unavailable */ }
  }, [track])

  const ensureAudio = useCallback((): HTMLAudioElement | null => {
    if (!track) return null
    if (audioRef.current && audioRef.current.src.endsWith(track)) return audioRef.current
    const stored = loadStored()
    volumeRef.current = typeof stored.volume === 'number' ? stored.volume : 0.3
    const audio = new Audio()
    audio.preload = 'none'
    audio.loop = true
    audio.volume = volumeRef.current
    audio.muted = mutedRef.current
    audio.src = track
    audio.addEventListener('timeupdate', () => {
      if (audio.duration > 0) setProgress(audio.currentTime / audio.duration)
    })
    audio.addEventListener('play', () => setPlaying(true))
    audio.addEventListener('pause', () => setPlaying(false))
    audio.addEventListener('loadedmetadata', () => {
      if (stored.track === track && typeof stored.position === 'number' && stored.position > 0) {
        audio.currentTime = Math.min(stored.position, Math.max(0, audio.duration - 1))
      }
    })
    audioRef.current = audio
    return audio
  }, [track])

  const play = useCallback(() => {
    const audio = ensureAudio()
    if (!audio) return
    void audio.play().catch(() => setPlaying(false))
  }, [ensureAudio])

  const pause = useCallback(() => {
    audioRef.current?.pause()
    persist()
  }, [persist])

  // Pause on hidden; resume on visible only if it was playing.
  useEffect(() => {
    const onVisibility = () => {
      const audio = audioRef.current
      if (!audio) return
      if (document.hidden) {
        wasPlayingRef.current = !audio.paused
        if (wasPlayingRef.current) {
          audio.pause()
          persist()
        }
      } else if (wasPlayingRef.current) {
        wasPlayingRef.current = false
        void audio.play().catch(() => {})
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [persist])

  // Media Session: lock-screen / headset controls.
  useEffect(() => {
    if (!('mediaSession' in navigator)) return
    navigator.mediaSession.metadata = new MediaMetadata({
      title: 'Background music',
      artist: 'Gokul Saraswat — portfolio',
    })
    navigator.mediaSession.setActionHandler('play', play)
    navigator.mediaSession.setActionHandler('pause', pause)
    navigator.mediaSession.setActionHandler('stop', pause)
    return () => {
      navigator.mediaSession.setActionHandler('play', null)
      navigator.mediaSession.setActionHandler('pause', null)
      navigator.mediaSession.setActionHandler('stop', null)
    }
  }, [play, pause])

  useEffect(() => {
    if ('mediaSession' in navigator) {
      navigator.mediaSession.playbackState = playing ? 'playing' : 'paused'
    }
  }, [playing])

  // Persist position periodically while playing + on unmount.
  useEffect(() => {
    if (!playing) return
    const id = setInterval(persist, 5000)
    return () => clearInterval(id)
  }, [playing, persist])

  if (!mounted || !ready || !enabled || visitorHidden || !track) return null

  const toggleMute = () => {
    const next = !muted
    mutedRef.current = next
    setMuted(next)
    // Only touch the element if it already exists: muting before the
    // first Play must not create/load audio (preload-none promise).
    if (audioRef.current) audioRef.current.muted = next
  }

  return (
    <div className="glass fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] left-4 z-40 flex items-center gap-1 rounded-full border py-1 pl-1 pr-2 shadow-lg md:bottom-6 md:left-6">
      <button
        type="button"
        onClick={playing ? pause : play}
        aria-label={playing ? 'Pause background music' : 'Play background music'}
        aria-pressed={playing}
        className="flex h-11 w-11 items-center justify-center rounded-full bg-primary md:h-10 md:w-10 text-primary-foreground transition-transform hover:scale-105"
      >
        {playing ? <Pause className="h-4 w-4" /> : <Play className="ml-0.5 h-4 w-4" />}
      </button>
      <span className="hidden items-center gap-1.5 px-1 text-xs font-medium sm:inline-flex">
        <Music className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
        Music
      </span>
      <span
        className="relative hidden h-1 w-14 overflow-hidden rounded-full bg-muted md:block"
        role="progressbar"
        aria-label="Music progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress * 100)}
      >
        <span
          className="absolute inset-y-0 left-0 bg-primary"
          style={{ width: `${Math.round(progress * 100)}%` }}
        />
      </span>
      <button
        type="button"
        onClick={toggleMute}
        aria-label={muted ? 'Unmute music' : 'Mute music'}
        aria-pressed={muted}
        className="flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground md:h-9 md:w-9 transition-colors hover:text-foreground"
      >
        {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
      </button>
    </div>
  )
}
