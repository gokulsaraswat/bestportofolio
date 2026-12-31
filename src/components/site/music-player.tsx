'use client'

/**
 * Persistent opt-in music player (root layout, every public page;
 * hidden in /admin where the playlist manager has its own preview).
 *
 * - Arrival (Ft): music is default ON and attempts to play, but shows
 *   the play/pause orb ONLY initially (never always open/big, no
 *   arrival preview). Three states exactly: (1) orb only; (2) click
 *   the orb (play/pause) -> a horizontal glassy mini player animates
 *   out; (3) click the mini player's background / expand area -> the
 *   full glassy player shows above it. Mini/full auto-collapse back
 *   to the orb after musicExpandSeconds (admin 10/15/20, visitor-
 *   overridable); interaction inside resets the timer. Browsers usually block
 *   autoplay-with-sound: then it honestly shows Play (never a fake
 *   "Playing"). Play/pause interaction re-expands + re-times collapse.
 *   Data-saver skips the autoplay attempt; reduced motion skips the
 *   animation, not the timing.
 * - Playlist comes from admin settings (musicPlaylist, legacy musicUrl,
 *   else the built-in tracks in public/); hidden when the admin set
 *   enableMusic=false, the playlist is explicitly empty/all-disabled,
 *   or the visitor hid it in Display settings.
 * - Track, position, volume, mute, shuffle and repeat persist in
 *   localStorage; SPA navigation keeps playing (root layout), reload
 *   restores track+position paused, ready for one tap.
 * - Keeps playing when the tab/app is backgrounded (that is the point
 *   of background music); Media Session gives lock-screen/headset
 *   play/pause/next/prev/seek with per-track metadata.
 * - Data-saver / slow-connection: nothing is fetched before Play and
 *   the next track is never prefetched. Reduced motion (OS or visitor
 *   setting) disables the equaliser animation.
 * - Phone layout: bottom-left above the thumb nav (safe-area aware),
 *   44px targets; the expanded panel is lifted above the Ask AI
 *   launcher + hint stack (bottom-right, z-50) so neither occludes
 *   the other's controls, and scrolls internally on short screens.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ChevronDown,
  ChevronUp,
  Music,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useMounted } from '@/hooks/use-mounted'
import { useAppSettings } from '@/hooks/use-app-settings'
import { resolvePlaylist, sanitizeDefaultVolume, type MusicTrack } from '@/lib/music'
import { loadPrefs, PREFS_EVENT, type VisitorPrefs } from '@/components/site/visitor-settings'

const STORAGE_KEY = 'portfolio-music'
type RepeatMode = 'off' | 'all' | 'one'

interface StoredState {
  volume?: number
  muted?: boolean
  trackId?: string
  /** Legacy single-track field (pre-playlist player). */
  track?: string
  position?: number
  shuffle?: boolean
  repeat?: RepeatMode
}

function loadStored(): StoredState {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as StoredState)
      : {}
  } catch {
    return {}
  }
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

function sameTrackUrl(audio: HTMLAudioElement, url: string): boolean {
  // endsWith() matched a different track whose URL merely ends with this
  // one (/a.mp3 vs /x/a.mp3) and missed encoded URLs (spaces), restarting
  // playback. Compare resolved absolute URLs exactly.
  try { return audio.src === new URL(url, window.location.href).href } catch { return false }
}

function isDataSaver(): boolean {
  const conn = (navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string }
  }).connection
  return Boolean(conn?.saveData || conn?.effectiveType === '2g' || conn?.effectiveType === 'slow-2g')
}

export function MusicPlayer() {
  const mounted = useMounted()
  const pathname = usePathname()
  const settings = useAppSettings()
  const playlist = useMemo(() => resolvePlaylist(settings), [settings])
  const enabled = settings.enableMusic !== false

  const [visitorHidden, setVisitorHidden] = useState(false)
  const [reduceMotion, setReduceMotion] = useState(false)
  const [dataSaver, setDataSaver] = useState(false)
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [buffering, setBuffering] = useState(false)
  const [muted, setMuted] = useState(false)
  const [volume, setVolume] = useState(0.3)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [view, setView] = useState<'orb' | 'mini' | 'full'>('orb')
  const expanded = view !== 'orb'
  const [shuffle, setShuffle] = useState(false)
  const [repeat, setRepeat] = useState<RepeatMode>('all')
  const [error, setError] = useState<string | null>(null)
  const [autoplayBlocked, setAutoplayBlocked] = useState(false)
  const [visitorExpandSeconds, setVisitorExpandSeconds] = useState(0)
  const collapseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const arrivalDoneRef = useRef(false)

  const audioRef = useRef<HTMLAudioElement | null>(null)
  const indexRef = useRef(0)
  const playlistRef = useRef<MusicTrack[]>(playlist)
  const shuffleRef = useRef(false)
  const repeatRef = useRef<RepeatMode>('all')
  const volumeRef = useRef(0.3)
  const mutedRef = useRef(false)
  const pendingPositionRef = useRef<number | null>(null)
  const errorSkipsRef = useRef(0)
  const playSeqRef = useRef(0)
  const initialisedRef = useRef(false)
  const orbRef = useRef<HTMLButtonElement>(null)
  const miniExpandRef = useRef<HTMLButtonElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const autoplayStartRef = useRef(0)

  useEffect(() => { playlistRef.current = playlist })
  const track: MusicTrack | undefined = playlist[Math.min(index, playlist.length - 1)]
  useEffect(() => {
    if (indexRef.current > playlist.length - 1) {
      indexRef.current = Math.max(0, playlist.length - 1)
      setIndex(indexRef.current)
    }
  }, [playlist.length])

  useEffect(() => {
    const prefs = loadPrefs()
    setVisitorHidden(prefs.hideMusic)
    setVisitorExpandSeconds(prefs.musicExpandSeconds)
    setReduceMotion(
      prefs.reduceMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    )
    setDataSaver(isDataSaver())
    const onPrefs = (e: Event) => {
      const next = (e as CustomEvent<VisitorPrefs>).detail
      setVisitorHidden(next.hideMusic)
      setVisitorExpandSeconds(next.musicExpandSeconds)
      setReduceMotion(
        next.reduceMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      )
    }
    window.addEventListener(PREFS_EVENT, onPrefs)
    return () => window.removeEventListener(PREFS_EVENT, onPrefs)
  }, [])

  const adminExpandSeconds = [10, 15, 20].includes(Number(settings.musicExpandSeconds))
    ? Number(settings.musicExpandSeconds)
    : 10
  const expandSeconds = visitorExpandSeconds || adminExpandSeconds
  const expandSecondsRef = useRef(expandSeconds)
  useEffect(() => { expandSecondsRef.current = expandSeconds })
  const scheduleCollapse = useCallback((seconds?: number) => {
    if (collapseTimerRef.current) clearTimeout(collapseTimerRef.current)
    collapseTimerRef.current = setTimeout(() => {
      // Auto-collapse unmounts the panel: if focus was inside it, hand
      // focus to the orb instead of dropping it on <body>.
      const focusInside = containerRef.current?.contains(document.activeElement)
      setView('orb')
      if (focusInside) requestAnimationFrame(() => orbRef.current?.focus())
    }, (seconds ?? expandSecondsRef.current) * 1000)
  }, [])
  // Orb click opens the horizontal mini player; play/pause inside
  // mini/full keeps that state. Only the mini background/expand
  // area opens the full player above it.
  const showPlayer = useCallback((seconds?: number) => { setView((v) => (v === 'orb' ? 'mini' : v)); scheduleCollapse(seconds) }, [scheduleCollapse])
  const showFull = useCallback(() => { setView('full'); scheduleCollapse() }, [scheduleCollapse])
  // Full player's chevron steps back to the horizontal mini player
  // (auto-collapse still returns to the orb after settings seconds).
  const collapse = useCallback(() => {
    setView('mini')
    scheduleCollapse()
    requestAnimationFrame(() => miniExpandRef.current?.focus())
  }, [scheduleCollapse])
  useEffect(() => () => { if (collapseTimerRef.current) clearTimeout(collapseTimerRef.current) }, [])
  // Visitor/admin changing 10/15/20 while expanded re-times the
  // already-running collapse instead of keeping the old deadline.
  const viewRef = useRef(view)
  useEffect(() => { viewRef.current = view })
  useEffect(() => { if (viewRef.current !== 'orb') scheduleCollapse() }, [expandSeconds, scheduleCollapse])

  // Escape collapses the expanded panel (keyboard parity with chat/search).
  useEffect(() => {
    if (!expanded) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      // Only when focus is in the player: a global handler collapsed it
      // (and yanked focus to the orb) when Escape closed chat/search.
      if (!containerRef.current?.contains(document.activeElement)) return
      if (view === 'full') { setView('mini'); scheduleCollapse(); requestAnimationFrame(() => miniExpandRef.current?.focus()) }
      else { if (collapseTimerRef.current) clearTimeout(collapseTimerRef.current); setView('orb'); requestAnimationFrame(() => orbRef.current?.focus()) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [expanded, view, scheduleCollapse])


  const persist = useCallback(() => {
    // Before settings load, refs hold defaults: persisting then (e.g.
    // pagehide on a quick bounce) would clobber the visitor's stored
    // volume/track/position with factory values.
    if (!initialisedRef.current) return
    const current = playlistRef.current[indexRef.current]
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          volume: volumeRef.current,
          muted: mutedRef.current,
          trackId: current?.id,
          position: audioRef.current ? audioRef.current.currentTime : (pendingPositionRef.current ?? 0),
          shuffle: shuffleRef.current,
          repeat: repeatRef.current,
        } satisfies StoredState),
      )
    } catch { /* storage unavailable */ }
  }, [])

  // Restore visitor state once settings (hence the playlist) are known.
  useEffect(() => {
    if (settings.loading || initialisedRef.current) return
    initialisedRef.current = true
    const stored = loadStored()
    // sanitizeDefaultVolume rejects NaN/Infinity: a stored NaN volume
    // reached audio.volume = NaN, which throws and killed Play.
    const startVolume =
      sanitizeDefaultVolume(stored.volume) ??
      sanitizeDefaultVolume(settings.musicDefaultVolume) ??
      0.3
    volumeRef.current = startVolume
    setVolume(startVolume)
    mutedRef.current = stored.muted === true
    setMuted(mutedRef.current)
    shuffleRef.current = typeof stored.shuffle === 'boolean' ? stored.shuffle : settings.musicDefaultShuffle === true
    setShuffle(shuffleRef.current)
    const startRepeat =
      stored.repeat === 'off' || stored.repeat === 'all' || stored.repeat === 'one'
        ? stored.repeat
        : settings.musicDefaultRepeat === 'off' || settings.musicDefaultRepeat === 'one'
          ? settings.musicDefaultRepeat
          : 'all'
    repeatRef.current = startRepeat
    setRepeat(startRepeat)
    const restored = playlist.findIndex(
      (t) => t.id === stored.trackId || (stored.track !== undefined && t.url === stored.track),
    )
    if (restored > 0) {
      indexRef.current = restored
      setIndex(restored)
    }
    if (typeof stored.position === 'number' && Number.isFinite(stored.position) && stored.position > 0) {
      pendingPositionRef.current = stored.position
      setCurrentTime(stored.position)
    }
  }, [settings.loading, settings.musicDefaultVolume, settings.musicDefaultShuffle, settings.musicDefaultRepeat, playlist])

  const pickNextIndex = useCallback((from: number, direction: 1 | -1): number => {
    const list = playlistRef.current
    if (list.length <= 1) return 0
    if (shuffleRef.current && direction === 1) {
      let next = from
      while (next === from) next = Math.floor(Math.random() * list.length)
      return next
    }
    return (from + direction + list.length) % list.length
  }, [])

  const loadAndPlayRef = useRef<(i: number, restore: boolean) => void>(() => {})

  const loadAndPlay = useCallback(
    (nextIndex: number, restorePosition: boolean) => {
      const list = playlistRef.current
      const next = list[nextIndex]
      if (!next) return
      indexRef.current = nextIndex
      setIndex(nextIndex)
      setError(null)
      setDuration(0)
      if (!restorePosition) {
        pendingPositionRef.current = null
        setCurrentTime(0)
      }
      let audio = audioRef.current
      if (!audio) {
        audio = new Audio()
        audio.preload = 'none'
        audioRef.current = audio
        audio.addEventListener('timeupdate', () => setCurrentTime(audio!.currentTime))
        audio.addEventListener('loadedmetadata', () => {
          setDuration(Number.isFinite(audio!.duration) ? audio!.duration : 0)
          const pending = pendingPositionRef.current
          if (pending !== null && pending > 0 && audio!.duration > 0) {
            audio!.currentTime = Math.min(pending, Math.max(0, audio!.duration - 1))
          }
          pendingPositionRef.current = null
        })
        audio.addEventListener('durationchange', () =>
          setDuration(Number.isFinite(audio!.duration) ? audio!.duration : 0),
        )
        audio.addEventListener('play', () => { setPlaying(true); setBuffering(false) })
        audio.addEventListener('playing', () => { setPlaying(true); setBuffering(false); setAutoplayBlocked(false); errorSkipsRef.current = 0 })
        audio.addEventListener('pause', () => setPlaying(false))
        audio.addEventListener('waiting', () => setBuffering(true))
        audio.addEventListener('ended', () => {
          const listNow = playlistRef.current
          if (repeatRef.current === 'one') {
            audio!.currentTime = 0
            void audio!.play().catch(() => { setPlaying(false); setBuffering(false) })
            return
          }
          const atEnd = indexRef.current >= listNow.length - 1
          if (atEnd && repeatRef.current === 'off' && !shuffleRef.current) {
            setPlaying(false)
            pendingPositionRef.current = 0
            setCurrentTime(0)
            persist()
            return
          }
          loadAndPlayRef.current(pickNextIndex(indexRef.current, 1), false)
        })
        audio.addEventListener('error', () => {
          setBuffering(false)
          setPlaying(false)
          const listNow = playlistRef.current
          // Skip a broken track once per track, never loop forever.
          if (listNow.length > 1 && errorSkipsRef.current < listNow.length - 1) {
            errorSkipsRef.current += 1
            loadAndPlayRef.current(pickNextIndex(indexRef.current, 1), false)
          } else {
            setError('Could not load this track — try the next one.')
          }
        })
      }
      audio.volume = volumeRef.current
      audio.muted = mutedRef.current
      if (!sameTrackUrl(audio, next.url)) {
        audio.src = next.url
      }
      setBuffering(true)
      // Rapid next/prev: the interrupted play() rejects with AbortError
      // after the new track is already playing — only the latest
      // attempt may clear the playing/buffering state.
      const seq = ++playSeqRef.current
      void audio.play().catch(() => {
        if (playSeqRef.current === seq) { setPlaying(false); setBuffering(false); setAutoplayBlocked(true) }
      })
      persist()
    },
    [persist, pickNextIndex],
  )
  useEffect(() => { loadAndPlayRef.current = loadAndPlay })

  const play = useCallback(() => {
    const audio = audioRef.current
    if (audio && track && sameTrackUrl(audio, track.url)) {
      // A seek made before metadata loaded lives in pendingPositionRef;
      // resuming the already-loaded element must apply it, not ignore it.
      const pending = pendingPositionRef.current
      if (pending !== null && audio.duration > 0) {
        audio.currentTime = Math.min(pending, Math.max(0, audio.duration - 1))
        pendingPositionRef.current = null
      }
      // A track that errored stays in the error state: play() alone
      // never retries the load, so Play looked dead. Reload first.
      if (audio.error) { setError(null); audio.load() }
      setBuffering(true)
      const seq = ++playSeqRef.current
      void audio.play().catch(() => {
        if (playSeqRef.current === seq) { setPlaying(false); setBuffering(false); setAutoplayBlocked(true) }
      })
      return
    }
    loadAndPlay(indexRef.current, pendingPositionRef.current !== null)
  }, [loadAndPlay, track])

  const pause = useCallback(() => {
    audioRef.current?.pause()
    // Pausing mid-buffer left "Loading…" up forever (only 'playing'
    // cleared it, and a paused element never fires it).
    setBuffering(false)
    persist()
  }, [persist])

  // Ft: music default ON; browsers block autoplay with sound, so if
  // the arrival attempt was blocked, the visitor's first interaction
  // anywhere starts it (honest fallback: note + Play button remain).
  useEffect(() => {
    // Embedded (admin site-preview iframe / Space): never start audio
    // from a click meant for the page being previewed; orb Play works.
    if (window.self !== window.top) return
    if (!autoplayBlocked || playing || !enabled || visitorHidden) return
    const start = () => { autoplayStartRef.current = Date.now(); setAutoplayBlocked(false); play() }
    // Pointer only: a first Tab/keypress must not blast music at a
    // keyboard visitor; they can reach the orb and press Play.
    window.addEventListener('pointerdown', start, { once: true })
    return () => window.removeEventListener('pointerdown', start)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoplayBlocked, playing, enabled, visitorHidden])

  const togglePlay = useCallback(() => {
    setAutoplayBlocked(false)
    showPlayer()
    // The tap that unblocked autoplay also lands as this click:
    // pointerdown already started playback, so don't pause it again.
    if (Date.now() - autoplayStartRef.current < 700) return
    if (playing) pause(); else play()
  }, [playing, pause, play, showPlayer])

  // Orb click (Ft 3-state): while playing it only animates out the
  // horizontal mini player — pausing here punished the expand tap.
  // While paused/blocked the orb is the Play button: start + expand.
  const orbClick = useCallback(() => {
    if (playing) { showPlayer(); return }
    togglePlay()
  }, [playing, showPlayer, togglePlay])

  // Arrival on ANY public route (landing on /projects must not mean
  // silent): attempt play once (default ON) but stay orb-only — the
  // full player appears only when the visitor clicks play/pause.
  // Prefs/data-saver are read synchronously: state from the prefs
  // effect may not have landed yet on a fast (cached-settings) load,
  // which would start music a visitor had hidden / data-saver on.
  useEffect(() => {
    if (arrivalDoneRef.current || settings.loading || !track) return
    // Decide once, at arrival: landing on /admin (or hidden/disabled/
    // embedded) must not leave the attempt armed, or navigating to a
    // public page later restarted music the visitor had paused.
    arrivalDoneRef.current = true
    if (!enabled || visitorHidden || pathname?.startsWith('/admin')) return
    if (window.self !== window.top) return // preview/embed: no autoplay attempt
    if (!loadPrefs().hideMusic && !isDataSaver()) play()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.loading, enabled, visitorHidden, track, pathname])

  const next = useCallback(() => {
    errorSkipsRef.current = 0
    loadAndPlay(pickNextIndex(indexRef.current, 1), false)
  }, [loadAndPlay, pickNextIndex])

  const prev = useCallback(() => {
    const audio = audioRef.current
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0
      setCurrentTime(0)
      return
    }
    errorSkipsRef.current = 0
    loadAndPlay(pickNextIndex(indexRef.current, -1), false)
  }, [loadAndPlay, pickNextIndex])

  const seek = useCallback((value: number) => {
    if (!Number.isFinite(value)) return
    value = Math.max(0, duration > 0 ? Math.min(value, duration) : value)
    setCurrentTime(value)
    const audio = audioRef.current
    if (audio && duration > 0) {
      audio.currentTime = value
    } else {
      pendingPositionRef.current = value
    }
  }, [duration])

  const changeVolume = useCallback((raw: number) => {
    const value = sanitizeDefaultVolume(raw)
    if (value === null) return
    volumeRef.current = value
    setVolume(value)
    if (value > 0 && mutedRef.current) {
      mutedRef.current = false
      setMuted(false)
      if (audioRef.current) audioRef.current.muted = false
    }
    if (audioRef.current) audioRef.current.volume = value
    persist()
  }, [persist])

  const toggleMute = useCallback(() => {
    const nextMuted = !mutedRef.current
    mutedRef.current = nextMuted
    setMuted(nextMuted)
    // Only touch the element if it exists: muting before the first
    // Play must not create/load audio (preload-none promise).
    if (audioRef.current) audioRef.current.muted = nextMuted
    persist()
  }, [persist])

  const toggleShuffle = useCallback(() => {
    shuffleRef.current = !shuffleRef.current
    setShuffle(shuffleRef.current)
    persist()
  }, [persist])

  const cycleRepeat = useCallback(() => {
    const order: RepeatMode[] = ['all', 'one', 'off']
    repeatRef.current = order[(order.indexOf(repeatRef.current) + 1) % order.length]
    setRepeat(repeatRef.current)
    persist()
  }, [persist])

  const timeRef = useRef({ currentTime: 0, duration: 0 })
  useEffect(() => { timeRef.current = { currentTime, duration } })

  // Media Session: lock-screen / headset controls + per-track metadata.
  const playerVisible = enabled && !visitorHidden && !pathname?.startsWith('/admin')
  useEffect(() => {
    if (!('mediaSession' in navigator)) return
    if (!track || !playerVisible) {
      // Hidden/disabled/admin: lock-screen controls must not start music
      // the visitor (or admin) turned off, and no stale metadata stays.
      navigator.mediaSession.metadata = null
      navigator.mediaSession.playbackState = 'none'
      for (const action of ['play', 'pause', 'stop', 'nexttrack', 'previoustrack', 'seekto', 'seekforward', 'seekbackward'] as const) {
        try { navigator.mediaSession.setActionHandler(action, null) } catch { /* unsupported */ }
      }
      return
    }
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: track.artist || 'Gokul Saraswat — portfolio',
      album: 'Portfolio music',
    })
    navigator.mediaSession.setActionHandler('play', play)
    navigator.mediaSession.setActionHandler('pause', pause)
    navigator.mediaSession.setActionHandler('stop', pause)
    navigator.mediaSession.setActionHandler('nexttrack', playlist.length > 1 ? next : null)
    navigator.mediaSession.setActionHandler('previoustrack', playlist.length > 1 ? prev : null)
    navigator.mediaSession.setActionHandler('seekto', (details) => {
      if (typeof details.seekTime === 'number') seek(details.seekTime)
    })
    navigator.mediaSession.setActionHandler('seekforward', () => {
      // duration 0 = metadata not loaded: min(0, t+10) rewound to 0.
      if (timeRef.current.duration > 0) seek(Math.min(timeRef.current.duration, timeRef.current.currentTime + 10))
    })
    navigator.mediaSession.setActionHandler('seekbackward', () => seek(Math.max(0, timeRef.current.currentTime - 10)))
    return () => {
      for (const action of ['play', 'pause', 'stop', 'nexttrack', 'previoustrack', 'seekto', 'seekforward', 'seekbackward'] as const) {
        try { navigator.mediaSession.setActionHandler(action, null) } catch { /* unsupported */ }
      }
    }
  }, [track, playlist.length, play, pause, next, prev, seek, playerVisible])

  useEffect(() => {
    if ('mediaSession' in navigator) {
      navigator.mediaSession.playbackState = !playerVisible ? 'none' : playing ? 'playing' : 'paused'
    }
  }, [playing, playerVisible])

  // Persist position while playing and when the page is hidden/unloaded.
  // Playback itself is NOT paused on hide: background music keeps going.
  useEffect(() => {
    if (!playing) return
    const id = setInterval(persist, 5000)
    return () => clearInterval(id)
  }, [playing, persist])

  useEffect(() => {
    const onPageHide = () => persist()
    window.addEventListener('pagehide', onPageHide)
    return () => window.removeEventListener('pagehide', onPageHide)
  }, [persist])

  // If the visitor hides the player (or admin disables music) mid-play,
  // stop. Same on /admin: the player is hidden there and Media Session
  // handlers are cleared, so music kept playing with no way to stop it.
  const onAdminRoute = pathname?.startsWith('/admin') ?? false
  useEffect(() => {
    if ((visitorHidden || !enabled || onAdminRoute) && audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause()
      setBuffering(false)
      persist()
    }
  }, [visitorHidden, enabled, onAdminRoute, persist])

  if (!mounted || settings.loading || !enabled || visitorHidden || !track) return null
  if (pathname?.startsWith('/admin')) return null

  const iconBtn =
    'flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-40 md:h-10 md:w-10'
  const toggleBtn = (active: boolean) =>
    `flex h-11 min-w-11 items-center justify-center gap-1 rounded-full px-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary md:h-10 md:min-w-10 ${
      active ? 'bg-primary/15 text-primary' : 'text-muted-foreground hover:text-foreground'
    }`

  return (
    <motion.div
      ref={containerRef}
      initial={reduceMotion ? false : { opacity: 0, x: -32 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.45, ease: 'easeOut' }}
      onPointerDownCapture={() => {
        // Holding a slider/button must not auto-collapse mid-gesture:
        // pause the timer while the pointer is down, re-time on release.
        if (!expanded) return
        if (collapseTimerRef.current) clearTimeout(collapseTimerRef.current)
        // Release/cancel outside the player (slider drag) must still
        // re-time — and the listener must remove itself either way,
        // or a cancelled gesture left it armed for a later stray
        // pointerup that re-timed a fresh expansion.
        const done = () => {
          window.removeEventListener('pointerup', done)
          window.removeEventListener('pointercancel', done)
          scheduleCollapse()
        }
        window.addEventListener('pointerup', done)
        window.addEventListener('pointercancel', done)
      }}
      onPointerUpCapture={() => { if (expanded) scheduleCollapse() }}
      onPointerCancelCapture={() => { if (expanded) scheduleCollapse() }}
      onKeyDownCapture={() => { if (expanded) scheduleCollapse() }}
      onChangeCapture={() => { if (expanded) scheduleCollapse() }}
      className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] left-4 z-40 flex flex-col items-start gap-2 md:bottom-6 md:left-6"
    >
      <AnimatePresence>
      {view === 'full' && (
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 16, width: '10rem' }}
          animate={{ opacity: 1, y: 0, width: 'min(19rem, calc(100vw - 2rem))' }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16, width: '10rem' }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className="glass-mirror mb-[2.25rem] max-h-[calc(100dvh-12rem)] overflow-y-auto overflow-x-hidden rounded-3xl p-3 shadow-2xl md:mb-0 md:max-h-[calc(100dvh-8rem)]"
          role="region"
          aria-label="Music player"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold" title={track.title}>{track.title}</p>
              {track.artist && (
                <p className="truncate text-xs text-muted-foreground">{track.artist}</p>
              )}
            </div>
            <button type="button" className={iconBtn} aria-label="Collapse music player" onClick={collapse}>
              <ChevronDown className="h-4 w-4" />
            </button>
          </div>
          {(() => {
            const raw = typeof settings.spotifyEmbedUrl === 'string' ? settings.spotifyEmbedUrl.trim() : ''
            const m = /^https:\/\/open\.spotify\.com\/(playlist|track|album|episode)\/([A-Za-z0-9]+)/.exec(raw)
            if (!m) return null
            return (
              <iframe title="Spotify player" loading="lazy" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                onPointerEnter={() => { if (collapseTimerRef.current) clearTimeout(collapseTimerRef.current) }}
                onPointerLeave={() => scheduleCollapse()}
                onFocus={() => { if (collapseTimerRef.current) clearTimeout(collapseTimerRef.current) }}
                onBlur={() => scheduleCollapse()}
                src={`https://open.spotify.com/embed/${m[1]}/${m[2]}?utm_source=generator&theme=0`}
                className="mt-2 h-[152px] w-full rounded-2xl border-0" />
            )
          })()}

          <div className="mt-1 flex items-center gap-2">
            <span className="w-9 text-right text-[11px] tabular-nums text-muted-foreground">{formatTime(currentTime)}</span>
            <input
              type="range"
              min={0}
              max={duration > 0 ? duration : 0}
              step={0.1}
              value={Math.min(currentTime, duration || currentTime)}
              disabled={duration <= 0}
              onChange={(e) => seek(Number(e.target.value))}
              aria-label={`Seek in ${track.title}`}
              className="h-11 min-w-0 flex-1 accent-[var(--primary)] disabled:opacity-40 md:h-8"
            />
            <span className="w-9 text-[11px] tabular-nums text-muted-foreground">{formatTime(duration)}</span>
          </div>

          <div className="flex items-center justify-between">
            <button type="button" className={toggleBtn(shuffle)} aria-label="Shuffle" aria-pressed={shuffle} onClick={toggleShuffle}>
              <Shuffle className="h-4 w-4" />
            </button>
            <button type="button" className={iconBtn} aria-label={playlist.length <= 1 ? 'Restart track' : 'Previous track'} onClick={prev}>
              <SkipBack className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={togglePlay}
              aria-label={playing ? `Pause ${track.title}` : `Play ${track.title}`}
              aria-pressed={playing}
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {playing ? <Pause className="h-5 w-5" /> : <Play className="ml-0.5 h-5 w-5" />}
            </button>
            <button type="button" className={iconBtn} aria-label="Next track" onClick={next} disabled={playlist.length <= 1}>
              <SkipForward className="h-5 w-5" />
            </button>
            <button
              type="button"
              className={toggleBtn(repeat !== 'off')}
              aria-label={`Repeat: ${repeat}. Activate to change.`}
              aria-pressed={repeat !== 'off'}
              onClick={cycleRepeat}
            >
              {repeat === 'one' ? <Repeat1 className="h-4 w-4" /> : <Repeat className="h-4 w-4" />}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button type="button" className={iconBtn} aria-label={muted ? 'Unmute music' : 'Mute music'} aria-pressed={muted} onClick={toggleMute}>
              {muted || volume === 0 ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={muted ? 0 : volume}
              onChange={(e) => changeVolume(Number(e.target.value))}
              aria-label="Music volume"
              className="h-11 min-w-0 flex-1 accent-[var(--primary)] md:h-8"
            />
            <span className="w-9 text-[11px] tabular-nums text-muted-foreground">{Math.round((muted ? 0 : volume) * 100)}%</span>
          </div>

          {autoplayBlocked && !playing && !buffering && (
            <p className="text-xs text-muted-foreground" role="status">Browser blocked autoplay — tap anywhere or press Play to start the music.</p>
          )}
          {buffering && <p className="text-xs text-muted-foreground" role="status">Loading track…</p>}
          {error && <p className="text-xs text-destructive" role="alert">{error}</p>}
          {dataSaver && !playing && (
            <p className="text-xs text-muted-foreground">Data saver is on — music loads only when you press Play.</p>
          )}

          {playlist.length > 1 && (
            <ul className="mt-2 max-h-44 divide-y divide-border/60 overflow-y-auto" aria-label="Playlist">
              {playlist.map((item, i) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => { errorSkipsRef.current = 0; loadAndPlay(i, false) }}
                    aria-current={i === index ? 'true' : undefined}
                    className={`flex min-h-11 w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      i === index ? 'bg-primary/10' : 'hover:bg-muted/60'
                    }`}
                  >
                    {i === index && playing ? (
                      <span className="flex h-3.5 items-end gap-[2px]" aria-hidden="true">
                        {[0, 1, 2].map((bar) => (
                          <span
                            key={bar}
                            className={`w-[3px] rounded bg-primary ${reduceMotion ? 'h-2' : 'animate-pulse'}`}
                            style={reduceMotion ? undefined : { height: `${6 + bar * 3}px`, animationDelay: `${bar * 150}ms` }}
                          />
                        ))}
                      </span>
                    ) : (
                      <Music className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{item.title}</span>
                      {item.artist && <span className="block truncate text-xs text-muted-foreground">{item.artist}</span>}
                    </span>
                    <span className="text-[11px] tabular-nums text-muted-foreground">{i + 1}/{playlist.length}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </motion.div>
      )}
      </AnimatePresence>

      <AnimatePresence initial={false} mode="wait">
      {view === 'orb' ? (
        <motion.button key="orb" type="button" ref={orbRef} onClick={orbClick}
          aria-label={playing ? `Open music player — ${track.title} playing` : `Play ${track.title}`}
          aria-expanded={false}
          initial={reduceMotion ? false : { scale: 0.6, opacity: 0 }}
          animate={reduceMotion || playing ? { scale: 1, opacity: 1 } : { scale: [1, 1.06, 1], opacity: 1 }}
          exit={reduceMotion ? { opacity: 0 } : { scale: 0.6, opacity: 0 }}
          transition={{ duration: 2.2, repeat: playing || reduceMotion ? 0 : Infinity, ease: 'easeInOut' }}
          className="glass-mirror relative grid h-12 w-12 place-items-center rounded-full text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          {/* Expand-only while playing: Music icon, never a fake Pause. */}
          {playing ? <Music className="h-5 w-5" /> : <Play className="ml-0.5 h-5 w-5" />}
          {playing && !reduceMotion && (
            <span className="eq-bars" aria-hidden="true"><i /><i /><i /></span>
          )}
        </motion.button>
      ) : (
        /* Horizontal mini player: clicking its background (anywhere
           except the play/pause + expand buttons) opens the full
           player above it. Width capped so it never slides under
           the Ask AI launcher on phones. */
        <motion.div key="mini"
          initial={reduceMotion ? false : { width: '3rem', opacity: 0 }}
          animate={{ width: 'min(19rem, calc(100vw - 9.5rem))', opacity: 1 }}
          exit={reduceMotion ? { opacity: 0 } : { width: '3rem', opacity: 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 30 }}
          onClick={showFull}
          className="glass-mirror relative flex h-14 cursor-pointer items-center gap-1 overflow-hidden rounded-full py-1 pl-1 pr-1.5"
          role="region" aria-label={`Music mini player — ${track.title}. Activate expand for full player.`}
        >
          <button type="button" onClick={(e) => { e.stopPropagation(); togglePlay() }}
            aria-label={playing ? `Pause ${track.title}` : `Play ${track.title}`} aria-pressed={playing}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            {playing ? <Pause className="h-5 w-5" /> : <Play className="ml-0.5 h-5 w-5" />}
          </button>
          <span className="min-w-0 flex-1 px-1">
            <span className="block truncate text-sm font-semibold leading-tight" title={track.title}>{track.title}</span>
            <span className="block truncate text-[11px] leading-tight text-muted-foreground">
              {error ? 'Could not load — open player' : buffering ? 'Loading…' : autoplayBlocked && !playing ? 'Tap play to start' : track.artist || (playing ? 'Playing' : 'Paused')}
            </span>
          </span>
          {playing && !reduceMotion && (
            <span className="eq-bars relative shrink-0" aria-hidden="true"><i /><i /><i /></span>
          )}
          <button type="button" ref={miniExpandRef}
            onClick={(e) => { e.stopPropagation(); showFull() }}
            aria-label="Open full music player" aria-expanded={view === 'full'}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <ChevronUp className={`h-5 w-5 transition-transform ${view === 'full' ? 'rotate-180' : ''}`} />
          </button>
          {duration > 0 && (
            <span aria-hidden="true" className="absolute bottom-0 left-4 right-4 h-0.5 overflow-hidden rounded bg-primary/20">
              <span className="block h-full bg-primary transition-[width] duration-500" style={{ width: `${Math.min(100, (currentTime / duration) * 100)}%` }} />
            </span>
          )}
        </motion.div>
      )}
      </AnimatePresence>
    </motion.div>
  )
}
