'use client'

/**
 * Persistent opt-in music player (root layout, every public page;
 * hidden in /admin where the playlist manager has its own preview).
 *
 * - Never autoplays, never starts on unrelated clicks, never resumes
 *   by itself after reload: audio is created/loaded only after the
 *   visitor presses Play (preload="none" until then), satisfying
 *   autoplay-with-sound policies on every browser.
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
 *   44px targets, mini bar capped so it never reaches the chat button
 *   (bottom-right, z-50); the expanded panel opens above the mini bar
 *   at z-40, so an open chat always paints over it and both stay usable.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import {
  ChevronDown,
  ListMusic,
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
import { resolvePlaylist, type MusicTrack } from '@/lib/music'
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
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') as StoredState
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
  const [expanded, setExpanded] = useState(false)
  const [shuffle, setShuffle] = useState(false)
  const [repeat, setRepeat] = useState<RepeatMode>('all')
  const [error, setError] = useState<string | null>(null)

  const audioRef = useRef<HTMLAudioElement | null>(null)
  const indexRef = useRef(0)
  const playlistRef = useRef<MusicTrack[]>(playlist)
  const shuffleRef = useRef(false)
  const repeatRef = useRef<RepeatMode>('all')
  const volumeRef = useRef(0.3)
  const mutedRef = useRef(false)
  const pendingPositionRef = useRef<number | null>(null)
  const errorSkipsRef = useRef(0)
  const initialisedRef = useRef(false)

  playlistRef.current = playlist
  const track: MusicTrack | undefined = playlist[Math.min(index, playlist.length - 1)]

  useEffect(() => {
    const prefs = loadPrefs()
    setVisitorHidden(prefs.hideMusic)
    setReduceMotion(
      prefs.reduceMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    )
    setDataSaver(isDataSaver())
    const onPrefs = (e: Event) => {
      const next = (e as CustomEvent<VisitorPrefs>).detail
      setVisitorHidden(next.hideMusic)
      setReduceMotion(
        next.reduceMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      )
    }
    window.addEventListener(PREFS_EVENT, onPrefs)
    return () => window.removeEventListener(PREFS_EVENT, onPrefs)
  }, [])

  const persist = useCallback(() => {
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
    const startVolume =
      typeof stored.volume === 'number'
        ? Math.min(1, Math.max(0, stored.volume))
        : typeof settings.musicDefaultVolume === 'number'
          ? settings.musicDefaultVolume
          : 0.3
    volumeRef.current = startVolume
    setVolume(startVolume)
    mutedRef.current = stored.muted === true
    setMuted(mutedRef.current)
    shuffleRef.current = stored.shuffle === true
    setShuffle(shuffleRef.current)
    if (stored.repeat === 'off' || stored.repeat === 'all' || stored.repeat === 'one') {
      repeatRef.current = stored.repeat
      setRepeat(stored.repeat)
    }
    const restored = playlist.findIndex(
      (t) => t.id === stored.trackId || (stored.track !== undefined && t.url === stored.track),
    )
    if (restored > 0) {
      indexRef.current = restored
      setIndex(restored)
    }
    if (typeof stored.position === 'number' && stored.position > 0) {
      pendingPositionRef.current = stored.position
      setCurrentTime(stored.position)
    }
  }, [settings.loading, settings.musicDefaultVolume, playlist])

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
        audio.addEventListener('playing', () => { setPlaying(true); setBuffering(false); errorSkipsRef.current = 0 })
        audio.addEventListener('pause', () => setPlaying(false))
        audio.addEventListener('waiting', () => setBuffering(true))
        audio.addEventListener('ended', () => {
          const listNow = playlistRef.current
          if (repeatRef.current === 'one') {
            audio!.currentTime = 0
            void audio!.play().catch(() => setPlaying(false))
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
            setError('Could not load this track. Check the link in /admin → Settings → Music.')
          }
        })
      }
      audio.volume = volumeRef.current
      audio.muted = mutedRef.current
      if (!audio.src.endsWith(next.url)) {
        audio.src = next.url
      }
      setBuffering(true)
      void audio.play().catch(() => { setPlaying(false); setBuffering(false) })
      persist()
    },
    [persist, pickNextIndex],
  )
  loadAndPlayRef.current = loadAndPlay

  const play = useCallback(() => {
    const audio = audioRef.current
    if (audio && track && audio.src.endsWith(track.url)) {
      setBuffering(true)
      void audio.play().catch(() => { setPlaying(false); setBuffering(false) })
      return
    }
    loadAndPlay(indexRef.current, pendingPositionRef.current !== null)
  }, [loadAndPlay, track])

  const pause = useCallback(() => {
    audioRef.current?.pause()
    persist()
  }, [persist])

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
    setCurrentTime(value)
    const audio = audioRef.current
    if (audio && duration > 0) {
      audio.currentTime = value
    } else {
      pendingPositionRef.current = value
    }
  }, [duration])

  const changeVolume = useCallback((value: number) => {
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

  // Media Session: lock-screen / headset controls + per-track metadata.
  useEffect(() => {
    if (!('mediaSession' in navigator) || !track) return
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
    navigator.mediaSession.setActionHandler('seekforward', () => seek(Math.min(duration, currentTime + 10)))
    navigator.mediaSession.setActionHandler('seekbackward', () => seek(Math.max(0, currentTime - 10)))
    return () => {
      for (const action of ['play', 'pause', 'stop', 'nexttrack', 'previoustrack', 'seekto', 'seekforward', 'seekbackward'] as const) {
        try { navigator.mediaSession.setActionHandler(action, null) } catch { /* unsupported */ }
      }
    }
  }, [track, playlist.length, play, pause, next, prev, seek, duration, currentTime])

  useEffect(() => {
    if ('mediaSession' in navigator) {
      navigator.mediaSession.playbackState = playing ? 'playing' : 'paused'
    }
  }, [playing])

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

  // If the visitor hides the player (or admin disables music) mid-play, stop.
  useEffect(() => {
    if ((visitorHidden || !enabled) && audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause()
      persist()
    }
  }, [visitorHidden, enabled, persist])

  if (!mounted || settings.loading || !enabled || visitorHidden || !track) return null
  if (pathname?.startsWith('/admin')) return null

  const iconBtn =
    'flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-40 md:h-10 md:w-10'
  const toggleBtn = (active: boolean) =>
    `flex h-11 min-w-11 items-center justify-center gap-1 rounded-full px-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary md:h-10 md:min-w-10 ${
      active ? 'bg-primary/15 text-primary' : 'text-muted-foreground hover:text-foreground'
    }`

  return (
    <div className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] left-4 z-40 flex flex-col items-start gap-2 md:bottom-6 md:left-6">
      {expanded && (
        <div
          className="glass w-[min(20rem,calc(100vw-2rem))] rounded-2xl border p-3 shadow-2xl"
          role="region"
          aria-label="Music player"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{track.title}</p>
              {track.artist && (
                <p className="truncate text-xs text-muted-foreground">{track.artist}</p>
              )}
            </div>
            <button type="button" className={iconBtn} aria-label="Collapse music player" onClick={() => setExpanded(false)}>
              <ChevronDown className="h-4 w-4" />
            </button>
          </div>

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
            <button type="button" className={iconBtn} aria-label="Previous track" onClick={prev} disabled={playlist.length <= 1}>
              <SkipBack className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={playing ? pause : play}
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
        </div>
      )}

      <div className="glass flex max-w-[calc(100vw-11rem)] items-center gap-0.5 rounded-full border py-1 pl-1 pr-1 shadow-lg sm:max-w-xs">
        <button
          type="button"
          onClick={playing ? pause : play}
          aria-label={playing ? `Pause ${track.title}` : `Play ${track.title}`}
          aria-pressed={playing}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary md:h-10 md:w-10"
        >
          {playing ? <Pause className="h-4 w-4" /> : <Play className="ml-0.5 h-4 w-4" />}
        </button>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          aria-label={`${expanded ? 'Collapse' : 'Expand'} music player: ${track.title}`}
          className="flex h-11 min-w-0 items-center gap-1.5 rounded-full px-1.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary md:h-10"
        >
          <Music className={`h-3.5 w-3.5 shrink-0 text-primary ${playing && !reduceMotion ? 'animate-pulse' : ''}`} aria-hidden="true" />
          <span className="min-w-0">
            <span className="block max-w-28 truncate text-xs font-medium leading-tight sm:max-w-36">{track.title}</span>
            <span className="block text-[10px] leading-tight text-muted-foreground">
              {buffering ? 'Loading…' : playing ? 'Playing' : duration > 0 || currentTime > 0 ? `${formatTime(currentTime)} / ${formatTime(duration)}` : 'Music'}
            </span>
          </span>
        </button>
        {playlist.length > 1 && (
          <button type="button" className={iconBtn} aria-label="Next track" onClick={next}>
            <SkipForward className="h-4 w-4" />
          </button>
        )}
        <button
          type="button"
          className={iconBtn}
          aria-label={expanded ? 'Collapse music player' : 'Open playlist and controls'}
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
        >
          <ListMusic className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}
