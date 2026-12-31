'use client'

import { useState, useRef, useEffect, useCallback, useMemo } from 'react'
import {
  MessageCircle,
  X,
  Send,
  Bot,
  User,
  Loader2,
  Sparkles,
  Mic,
  MicOff,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { useToast } from '@/hooks/use-toast'
import { useAppSettings } from '@/hooks/use-app-settings'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { safeHref } from '@/lib/safe-url'
import { loadPrefs, PREFS_EVENT, type VisitorPrefs } from '@/components/site/visitor-settings'

interface ChatSource {
  title: string
  url: string
  type: string
}

interface Message {
  role: 'user' | 'assistant'
  content: string
  sources?: ChatSource[]
}

/** Assistant replies may carry Markdown links to portfolio pages;
 *  render those (safeHref-checked), everything else stays plain text. */
function renderChatText(text: string) {
  const parts = text.split(/(\[[^\]]{1,120}\]\([^)\s]{1,300}\))/g)
  return parts.map((part, i) => {
    const m = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part)
    const href = m ? safeHref(m[2]) : null
    if (!m || !href) return part
    return (
      <a key={i} href={href} className="font-medium text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary">
        {m[1]}
      </a>
    )
  })
}

// Fallback only; admin-editable via Settings > AI Chat (chatSuggestions).
const SUGGESTED_QUESTIONS = [
  'What backend systems has Gokul built?',
  'What is his Java / Spring Boot experience?',
  'Show his courses and writing',
  'How can I contact Gokul?',
]

// ---------------------------------------------------------------------------
// Web Speech API typing (not in TS DOM lib by default)
// ---------------------------------------------------------------------------
interface SpeechRecognitionAlternative {
  transcript: string
  confidence: number
}
interface SpeechRecognitionResult {
  readonly length: number
  item(index: number): SpeechRecognitionAlternative
  [index: number]: SpeechRecognitionAlternative
  isFinal: boolean
}
interface SpeechRecognitionResultList {
  readonly length: number
  item(index: number): SpeechRecognitionResult
  [index: number]: SpeechRecognitionResult
}
interface SpeechRecognitionEvent extends Event {
  resultIndex: number
  results: SpeechRecognitionResultList
}
interface SpeechRecognitionErrorEvent extends Event {
  error: string
  message?: string
}
interface SpeechRecognitionLike extends EventTarget {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  start(): void
  stop(): void
  abort(): void
  onresult: ((event: SpeechRecognitionEvent) => void) | null
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null
  onend: ((event: Event) => void) | null
  onstart: ((event: Event) => void) | null
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor
    webkitSpeechRecognition?: SpeechRecognitionCtor
  }
  return w.SpeechRecognition || w.webkitSpeechRecognition || null
}

export function ChatWidget() {
  const appSettings = useAppSettings()
  // Stored settings are unbounded: cap display strings, and dedupe/cap
  // suggestions (duplicates also collided as React keys).
  const chatTitle = typeof appSettings.chatTitle === 'string' && appSettings.chatTitle ? appSettings.chatTitle.slice(0, 80) : 'Ask about Gokul'
  const chatWelcome = typeof appSettings.chatWelcome === 'string' && appSettings.chatWelcome ? appSettings.chatWelcome.slice(0, 500) : "Hi! I'm Gokul's AI assistant. Ask me anything about his projects, blog posts, skills, or experience."
  const chatPlaceholder = typeof appSettings.chatPlaceholder === 'string' && appSettings.chatPlaceholder ? appSettings.chatPlaceholder.slice(0, 120) : 'Ask about projects, skills, blogs…'
  const suggestedQuestions =
    typeof appSettings.chatSuggestions === 'string' && appSettings.chatSuggestions.trim()
      ? [...new Set(appSettings.chatSuggestions.split('\n').map((q) => q.trim().slice(0, 200)).filter(Boolean))].slice(0, 8)
      : SUGGESTED_QUESTIONS
  const [open, setOpen] = useState(false)
  // Floating hint text above the launcher (Ft): plain small text, no
  // background/bubble, always there while chat is closed, bold/unbold
  // + back-forth pulse on a 2s period. Reduced motion = static text.
  const osReduceMotion = useReducedMotion()
  // Visitor Display-settings reduce-motion must stop the hint pulse
  // too, not just the OS setting (music player already honours both).
  const [visitorReduceMotion, setVisitorReduceMotion] = useState(false)
  useEffect(() => {
    setVisitorReduceMotion(loadPrefs().reduceMotion)
    const onPrefs = (e: Event) => setVisitorReduceMotion((e as CustomEvent<VisitorPrefs>).detail.reduceMotion)
    window.addEventListener(PREFS_EVENT, onPrefs)
    return () => window.removeEventListener(PREFS_EVENT, onPrefs)
  }, [])
  const reduceMotion = osReduceMotion || visitorReduceMotion
  const [openSources, setOpenSources] = useState<Set<number>>(new Set())
  const [speakReplies, setSpeakReplies] = useState(false)
  const spokenRef = useRef(0)
  useEffect(() => {
    try {
      if (localStorage.getItem('chat-speak-replies') === '1') {
        // Persisted ON must not read the welcome (or any existing
        // message) aloud on page load, panel still closed: only
        // replies arriving after load speak.
        spokenRef.current = 1
        setSpeakReplies(true)
      }
    } catch { /* noop */ }
  }, [])
  const [messages, setMessages] = useState<Message[]>([
    { role: 'assistant', content: chatWelcome },
  ])
  useEffect(() => {
    setMessages((prev) =>
      prev.length === 1 && prev[0].role === 'assistant'
        ? [{ role: 'assistant', content: chatWelcome }]
        : prev
    )
  }, [chatWelcome])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  // Voice out (Ft): speak each finished reply when toggled on.
  useEffect(() => {
    if (!speakReplies || loading || !('speechSynthesis' in window)) return
    const last = messages[messages.length - 1]
    if (!last || last.role !== 'assistant' || !last.content || spokenRef.current === messages.length) return
    spokenRef.current = messages.length
    const plain = last.content.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*_`#]/g, '').slice(0, 600)
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(plain))
  }, [messages, loading, speakReplies])
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const abortRef = useRef<AbortController | null>(null)
  const abortReasonRef = useRef<'timeout' | 'user' | null>(null)
  const launcherRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const stickToBottomRef = useRef(true)
  const wasOpenRef = useRef(false)

  // ---------------------- Voice input state ----------------------
  const { toast } = useToast()
  // Inline arrow, not a bare reference: the React Compiler lint rule requires
  // the first argument to useMemo to be an inline function expression.
  const recognitionCtor = useMemo(() => getSpeechRecognitionCtor(), [])
  const speechSupported = recognitionCtor !== null

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const [listening, setListening] = useState(false)
  // Track the text that was in the input when listening started so we can
  // append (not overwrite) the recognized transcript.
  const baseInputRef = useRef<string>('')
  // Track the latest interim transcript so we can replace it on the next update
  const interimRef = useRef<string>('')

  // Auto-scroll only while the reader is already at the bottom: forcing
  // it on every streamed chunk yanked them away from earlier answers.
  useEffect(() => {
    const el = scrollContainerRef.current
    if (el && stickToBottomRef.current) el.scrollTop = el.scrollHeight
  }, [messages])
  // Closing unmounts the panel; return focus to the launcher, not <body>.
  useEffect(() => {
    if (open) { wasOpenRef.current = true; stickToBottomRef.current = true }
    else if (wasOpenRef.current) {
      wasOpenRef.current = false
      requestAnimationFrame(() => launcherRef.current?.focus())
    }
  }, [open])
  // Unmount (hidden in settings / route change) must cancel the stream,
  // not keep spending quota writing to a dead widget.
  useEffect(() => () => {
    abortRef.current?.abort()
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  }, [])

  useEffect(() => {
    if (open && inputRef.current && !listening) {
      inputRef.current.focus()
    }
  }, [open, listening])


  // Inline entry points ('open-chat' event) open the same panel.
  useEffect(() => {
    const openChat = () => setOpen(true)
    window.addEventListener('open-chat', openChat)
    return () => window.removeEventListener('open-chat', openChat)
  }, [])

  // ---------------------- Cleanup speech on unmount ----------------------
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort()
        } catch {
          /* noop */
        }
        recognitionRef.current = null
      }
    }
  }, [])

  // Declared before sendMessage, which calls it. It used to be defined ~180
  // lines further down and was missing from sendMessage's dependency array.
  const stopListening = useCallback(() => {
    const rec = recognitionRef.current
    if (!rec) {
      setListening(false)
      return
    }
    try {
      rec.stop()
    } catch {
      /* noop */
    }
    if (recognitionRef.current === rec) recognitionRef.current = null
    // onend will clear listening state, but set it defensively in case onend
    // doesn't fire (some browsers are flaky).
    setListening(false)
  }, [])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // Escape meant for another overlay (search, display settings,
        // music) must not also close chat and yank focus to the
        // launcher; only act when focus is in the panel or on <body>
        // (clicked a non-focusable part of the panel).
        const active = document.activeElement
        if (active && active !== document.body && !panelRef.current?.contains(active)) return
        if (listening) stopListening()
        if ('speechSynthesis' in window) window.speechSynthesis.cancel()
        setOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, listening, stopListening])

  const sendMessage = useCallback(async (override?: string) => {
    const text = (override ?? input).trim()
    if (!text || loading) return

    const userMsg = text
    setInput('')
    stickToBottomRef.current = true
    // Stop listening if user sends while still recording. Clear the voice
    // base first: recognition.onend restores it, resurrecting sent text.
    if (listening) { baseInputRef.current = ''; interimRef.current = ''; stopListening() }
    setMessages((prev) => [...prev, { role: 'user', content: userMsg }])
    setLoading(true)

    // Server caps: 20 messages / 4000 chars each / 24000 total. Send
    // only the newest history that fits, or a long chat would fail
    // every later message permanently with a generic error.
    const history = [...messages, { role: 'user' as const, content: userMsg }]
      .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }))
    while (
      history.length > 20 ||
      history.reduce((sum, m) => sum + m.content.length, 0) > 24000
    ) {
      history.shift()
    }
    const controller = new AbortController()
    abortRef.current = controller
    abortReasonRef.current = null
    const timeout = setTimeout(() => {
      abortReasonRef.current = 'timeout'
      controller.abort()
    }, 90_000)
    let assistantContent = ''
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ messages: history }),
      })

      if (!res.ok) {
        await res.text().catch(() => '')
        throw new Error(
          res.status === 429
            ? 'Too many questions — please wait a moment and try again.'
            : 'The assistant is unavailable right now.',
        )
      }
      if (!res.body) throw new Error('The assistant is unavailable right now.')

      let sources: ChatSource[] = []
      try {
        const raw = res.headers.get('X-Chat-Sources')
        // Header JSON is untrusted shape: a non-string url/title crashed
        // the widget at render (url.startsWith / object child), and
        // /\evil.com passed the old startsWith('/') check as a
        // protocol-relative link. Keep same-site paths only, capped.
        if (raw) {
          const parsed: unknown = JSON.parse(decodeURIComponent(raw))
          if (Array.isArray(parsed)) {
            sources = parsed.flatMap((entry) => {
              if (!entry || typeof entry !== 'object') return []
              const { title, url, type } = entry as Record<string, unknown>
              const href = typeof url === 'string' && url.startsWith('/') ? safeHref(url) : null
              return href && typeof title === 'string' && title.trim()
                ? [{ title: title.slice(0, 200), url: href, type: typeof type === 'string' ? type.slice(0, 40) : '' }]
                : []
            }).slice(0, 8)
          }
        }
      } catch { /* citations are best-effort */ }

      const reader = res.body.getReader()
      const decoder = new TextDecoder()

      setMessages((prev) => [...prev, { role: 'assistant', content: '', sources }])

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        const chunk = decoder.decode(value, { stream: true })
        assistantContent += chunk

        setMessages((prev) => {
          const updated = [...prev]
          updated[updated.length - 1] = {
            role: 'assistant',
            content: assistantContent,
            sources,
          }
          return updated
        })
      }

      assistantContent += decoder.decode()
      if (!assistantContent) {
        setMessages((prev) => {
          const updated = [...prev]
          updated[updated.length - 1] = {
            role: 'assistant',
            content: "I couldn't generate a response. Please try again.",
          }
          return updated
        })
      }
    } catch (err) {
      const aborted = err instanceof Error && err.name === 'AbortError'
      const msg = aborted
        ? abortReasonRef.current === 'user'
          ? 'Stopped.'
          : 'That took too long and was stopped.'
        : err instanceof Error ? err.message : 'Unknown error'
      setMessages((prev) => {
        // User pressed Stop before any text arrived: no apology bubble.
        if (aborted && abortReasonRef.current === 'user' && !assistantContent) return prev
        // A stream that died mid-answer keeps its partial text with a
        // note appended, instead of a second disconnected apology.
        const last = prev[prev.length - 1]
        if (assistantContent && last?.role === 'assistant') {
          const updated = [...prev]
          updated[updated.length - 1] = {
            ...last,
            content: `${assistantContent}\n\n(${abortReasonRef.current === 'user' ? 'Stopped.' : 'Connection interrupted — please ask again.'})`,
          }
          return updated
        }
        return [
          ...prev,
          {
            role: 'assistant',
            content: `Sorry — ${msg} Please try again, or use the Contact page.`,
          },
        ]
      })
    } finally {
      clearTimeout(timeout)
      if (abortRef.current === controller) abortRef.current = null
      setLoading(false)
    }
  }, [input, loading, messages, listening, stopListening])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    // Enter confirming an IME composition (Hindi etc.) must not send.
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      sendMessage()
    }
  }

  // ---------------------- Voice input handlers ----------------------
  const openRef = useRef(false)
  useEffect(() => { openRef.current = open })
  const startListening = useCallback(() => {
    if (!recognitionCtor) return
    // listening only flips on onstart; a fast double-tap created two
    // recognitions fighting over the input.
    if (listening || recognitionRef.current) return

    const recognition = new recognitionCtor()
    recognition.lang = document.documentElement.lang || 'en-US'
    recognition.continuous = true
    recognition.interimResults = true
    recognition.maxAlternatives = 1

    baseInputRef.current = input
    interimRef.current = ''

    recognition.onstart = () => {
      setListening(true)
    }

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let interim = ''
      let finalChunk = ''
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i]
        const transcript = result.item(0)?.transcript || ''
        if (result.isFinal) {
          finalChunk += transcript
        } else {
          interim += transcript
        }
      }

      if (finalChunk) {
        // Commit final results: append to the base, drop interim overlay.
        const base = baseInputRef.current
        const joined = (base ? base + ' ' : '') + finalChunk.trim()
        baseInputRef.current = joined.slice(0, 4000)
        interimRef.current = ''
        setInput(baseInputRef.current)
      } else if (interim) {
        // Show interim overlay on top of the committed base.
        interimRef.current = interim
        const base = baseInputRef.current
        setInput(((base ? base + ' ' : '') + interim).slice(0, 4000))
      }
    }

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      const code = event.error || 'unknown'
      console.warn('[SpeechRecognition] error:', code, event.message)

      if (code === 'not-allowed' || code === 'service-not-allowed') {
        toast({
          variant: 'destructive',
          title: 'Microphone access denied',
          description:
            'Please allow microphone access in your browser settings to use voice input.',
        })
      } else if (code === 'no-speech') {
        // Silent — user just didn't say anything. Treat as end.
      } else if (code === 'audio-capture') {
        toast({
          variant: 'destructive',
          title: 'No microphone found',
          description: 'Please connect a microphone to use voice input.',
        })
      } else if (code === 'network') {
        toast({
          variant: 'destructive',
          title: 'Network error',
          description: 'Speech recognition needs an internet connection.',
        })
      } else {
        toast({
          variant: 'destructive',
          title: 'Voice input error',
          description: event.message || code,
        })
      }
    }

    recognition.onend = () => {
      if (recognitionRef.current === recognition) recognitionRef.current = null
      setListening(false)
      // On end, drop any lingering interim so the input shows committed text.
      if (interimRef.current) {
        setInput(baseInputRef.current)
        interimRef.current = ''
      }
      // Refocus the input so the user can keep typing / send — but
      // never steal focus after the panel was closed.
      if (openRef.current && inputRef.current) inputRef.current.focus()
    }

    try {
      recognitionRef.current = recognition
      setListening(true)
      recognition.start()
    } catch (err) {
      recognitionRef.current = null
      console.error('[SpeechRecognition] start() failed:', err)
      setListening(false)
      toast({
        variant: 'destructive',
        title: 'Voice input failed',
        description: 'Could not start speech recognition. Please try again.',
      })
    }
  }, [recognitionCtor, listening, input, toast])

  const toggleListening = useCallback(() => {
    if (listening) stopListening()
    else startListening()
  }, [listening, startListening, stopListening])

  return (
    <>
      {/* Floating hint text — plain small text only, no bubble/background,
          always above the glassy Ask AI launcher while closed.
          Bold/unbold pulse + slight back-forth drift, 2s period. */}
      <AnimatePresence>
        {!open && (
          <motion.button
            type="button"
            onClick={() => setOpen(true)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="fixed bottom-[calc(8rem+env(safe-area-inset-bottom))] right-5 z-50 flex min-h-11 justify-end max-w-[calc(100vw-2.5rem)] items-center bg-transparent px-1 text-[13px] text-primary [text-shadow:0_1px_10px_var(--background),0_0_2px_var(--background)] md:bottom-[4.75rem] md:right-7"
            aria-label="Ask about my work — open chat"
          >
            <motion.span
              className="inline-block min-w-0 max-w-full truncate whitespace-nowrap"
              animate={reduceMotion ? undefined : {
                x: [0, -3, 3, 0],
                fontWeight: [400, 700, 400],
              }}
              transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
            >
              {typeof appSettings.chatHintLabel === 'string' && appSettings.chatHintLabel.trim() ? appSettings.chatHintLabel.trim().slice(0, 40) : 'Ask about my work'}
            </motion.span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Floating Button */}
      <AnimatePresence>
        {!open && (
          <motion.button
            ref={launcherRef}
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={() => setOpen(true)}
            className="glass-mirror fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-4 z-50 flex h-12 max-w-[calc(100vw-2rem)] items-center gap-2 rounded-full px-4 text-foreground md:bottom-6 md:right-6"
            title="Chat with AI"
            aria-label="Open chat — ask about Gokul's work"
          >
            <MessageCircle className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <span className="min-w-0 truncate text-sm font-medium">{typeof appSettings.chatLauncherLabel === 'string' && appSettings.chatLauncherLabel.trim() ? appSettings.chatLauncherLabel.trim().slice(0, 24) : 'Ask AI'}</span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Chat Window */}
      <AnimatePresence>
        {open && (
          <motion.div
            ref={panelRef}
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={reduceMotion ? { duration: 0 } : { type: 'spring', damping: 25, stiffness: 300 }}
            className="glass-mirror fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] right-4 z-50 flex h-[min(560px,calc(100dvh-9.5rem))] w-[min(400px,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl max-sm:landscape:bottom-[calc(4rem+env(safe-area-inset-bottom))] max-sm:landscape:h-[calc(100dvh-4.75rem)] md:bottom-6 md:right-6 md:h-[min(560px,calc(100dvh-6rem))]"
            role="dialog"
            aria-label="Chat — ask about Gokul's work"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 shrink-0">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="h-8 w-8 shrink-0 rounded-full bg-primary flex items-center justify-center">
                  <Sparkles className="h-4 w-4 text-primary-foreground" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold leading-tight">
                    {chatTitle}
                  </p>
                  <p className="truncate text-[10px] text-muted-foreground">
                    AI-powered portfolio assistant
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center">
              <Button
                variant="ghost" size="icon" className="h-11 w-11 shrink-0"
                aria-label={speakReplies ? 'Stop speaking replies' : 'Speak replies aloud'}
                aria-pressed={speakReplies}
                onClick={() => {
                  const next = !speakReplies
                  // Enabling must not read the welcome/last reply aloud;
                  // only replies that arrive after the toggle speak. A
                  // reply still streaming counts as arriving after: mark
                  // one short so it speaks when it finishes.
                  if (next) spokenRef.current = loading && messages[messages.length - 1]?.role === 'assistant'
                    ? messages.length - 1
                    : messages.length
                  setSpeakReplies(next)
                  try { localStorage.setItem('chat-speak-replies', next ? '1' : '0') } catch { /* noop */ }
                  if (!next && 'speechSynthesis' in window) window.speechSynthesis.cancel()
                }}
              >
                {speakReplies ? <Volume2 className="h-4 w-4 text-primary" /> : <VolumeX className="h-4 w-4" />}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-11 w-11 shrink-0"
                aria-label="Close chat"
                onClick={() => {
                  if (listening) stopListening()
                  if ('speechSynthesis' in window) window.speechSynthesis.cancel()
                  setOpen(false)
                }}
              >
                <X className="h-4 w-4" />
              </Button>
              </div>
            </div>

            {/* Messages - scrollable with native overflow */}
            <div ref={scrollContainerRef} className="flex-1 overflow-y-auto px-4 py-3" aria-busy={loading}
              onScroll={(e) => { const el = e.currentTarget; stickToBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80 }}>
              <div className="space-y-3">
                {messages.map((msg, i) => (
                  <div
                    key={i}
                    className={`flex gap-2 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    {msg.role === 'assistant' && (
                      <div className="h-7 w-7 rounded-full bg-muted flex items-center justify-center shrink-0 mt-0.5">
                        <Bot className="h-3.5 w-3.5 text-muted-foreground" />
                      </div>
                    )}
                    <div
                      className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-primary text-primary-foreground rounded-br-md'
                          : 'bg-muted rounded-bl-md'
                      }`}
                    >
                      <span className="whitespace-pre-wrap [overflow-wrap:anywhere]">
                        {msg.content ? (msg.role === 'assistant' ? renderChatText(msg.content) : msg.content) : (
                          <span className="flex items-center gap-1.5">
                            <Loader2 className="h-3 w-3 animate-spin" />
                          </span>
                        )}
                      </span>
                      {appSettings.chatShowSources !== false && msg.sources && msg.sources.length > 0 && msg.content && (
                        <span className="mt-2 block">
                          <button type="button" aria-expanded={openSources.has(i)}
                            onClick={() => setOpenSources((prev) => { const next = new Set(prev); if (next.has(i)) next.delete(i); else next.add(i); return next })}
                            className="inline-flex min-h-11 items-center gap-1 rounded-full bg-background/60 px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-primary">
                            Sources · {msg.sources.length} {openSources.has(i) ? '▴' : '▾'}
                          </button>
                          {openSources.has(i) && msg.sources.map((source, sourceIndex) => (
                            <a
                              key={`${sourceIndex}-${source.type}-${source.url}`}
                              href={source.url}
                              className="mt-1 flex min-h-11 items-center truncate pl-1 text-xs font-medium text-primary hover:underline"
                            >
                              {source.title}
                            </a>
                          ))}
                        </span>
                      )}
                    </div>
                    {msg.role === 'user' && (
                      <div className="h-7 w-7 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                        <User className="h-3.5 w-3.5 text-primary" />
                      </div>
                    )}
                  </div>
                ))}
                {loading &&
                  messages[messages.length - 1]?.role !== 'assistant' && (
                    <div className="flex gap-2">
                      <div className="h-7 w-7 rounded-full bg-muted flex items-center justify-center shrink-0">
                        <Bot className="h-3.5 w-3.5 text-muted-foreground" />
                      </div>
                      <div className="bg-muted rounded-2xl rounded-bl-md px-3.5 py-2.5">
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
                      </div>
                    </div>
                  )}
                {messages.length <= 1 && !loading && (
                  <div className="flex flex-wrap gap-1.5 pt-1" role="group" aria-label="Suggested questions">
                    {appSettings.chatShowSuggestions !== false && suggestedQuestions.map((question) => (
                      <button
                        key={question}
                        type="button"
                        onClick={() => void sendMessage(question)}
                        className="min-h-11 rounded-full border bg-background/70 px-3 py-1.5 text-left text-xs font-medium transition-colors hover:border-primary/50"
                      >
                        {question}
                      </button>
                    ))}
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
            </div>

            {/* Input - always visible, fixed at bottom */}
            <div className="px-3 py-3 shrink-0">
              <div className="flex items-center gap-2">
                <Input
                  ref={inputRef}
                  value={input}
                  onChange={(e) => {
                    // If the user types while listening, treat their typing as
                    // the new base text.
                    if (listening) {
                      baseInputRef.current = e.target.value
                      interimRef.current = ''
                    }
                    setInput(e.target.value)
                  }}
                  onKeyDown={handleKeyDown}
                  placeholder={
                    listening ? 'Listening… speak now' : chatPlaceholder
                  }
                  maxLength={4000}
                  aria-label="Ask a question about Gokul"
                  className="min-w-0 flex-1 h-11 text-base lg:text-sm rounded-full px-4"
                />

                {/* Mic button — only when SpeechRecognition is supported */}
                {speechSupported ? (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        size="icon"
                        variant={listening ? 'destructive' : 'outline'}
                        onClick={toggleListening}
                        disabled={loading}
                        className={`h-11 w-11 rounded-full shrink-0 ${
                          listening ? 'animate-pulse' : ''
                        }`}
                        aria-label={listening ? 'Stop voice input' : 'Start voice input'}
                        aria-pressed={listening}
                      >
                        {listening ? (
                          <MicOff className="h-4 w-4" />
                        ) : (
                          <Mic className="h-4 w-4" />
                        )}
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="top">
                      {listening
                        ? 'Stop listening'
                        : 'Voice input — click and speak'}
                    </TooltipContent>
                  </Tooltip>
                ) : (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span className="inline-flex">
                        <Button
                          type="button"
                          size="icon"
                          variant="outline"
                          disabled
                          className="h-11 w-11 rounded-full shrink-0 opacity-50 cursor-not-allowed"
                          aria-label="Voice input not supported in this browser"
                        >
                          <MicOff className="h-4 w-4" />
                        </Button>
                      </span>
                    </TooltipTrigger>
                    <TooltipContent side="top">
                      Voice input not supported in this browser
                    </TooltipContent>
                  </Tooltip>
                )}

                {loading ? (
                  <Button
                    size="icon"
                    variant="destructive"
                    className="h-11 w-11 rounded-full shrink-0"
                    onClick={() => {
                      abortReasonRef.current = 'user'
                      abortRef.current?.abort()
                    }}
                    aria-label="Stop generating"
                  >
                    <Square className="h-4 w-4" />
                  </Button>
                ) : (
                  <Button
                    size="icon"
                    className="h-11 w-11 rounded-full shrink-0"
                    onClick={() => void sendMessage()}
                    disabled={!input.trim()}
                    aria-label="Send message"
                  >
                    <Send className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
