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
import { motion, AnimatePresence } from 'framer-motion'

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
  const chatTitle = typeof appSettings.chatTitle === 'string' && appSettings.chatTitle ? appSettings.chatTitle : 'Ask about Gokul'
  const chatWelcome = typeof appSettings.chatWelcome === 'string' && appSettings.chatWelcome ? appSettings.chatWelcome : "Hi! I'm Gokul's AI assistant. Ask me anything about his projects, blog posts, skills, or experience."
  const chatPlaceholder = typeof appSettings.chatPlaceholder === 'string' && appSettings.chatPlaceholder ? appSettings.chatPlaceholder : 'Ask about projects, skills, blogs…'
  const suggestedQuestions =
    typeof appSettings.chatSuggestions === 'string' && appSettings.chatSuggestions.trim()
      ? appSettings.chatSuggestions.split('\n').map((q) => q.trim()).filter(Boolean)
      : SUGGESTED_QUESTIONS
  const [open, setOpen] = useState(false)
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
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const scrollContainerRef = useRef<HTMLDivElement>(null)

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

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop =
        scrollContainerRef.current.scrollHeight
    }
  }, [messages])

  useEffect(() => {
    if (open && inputRef.current && !listening) {
      inputRef.current.focus()
    }
  }, [open, listening])

  // Inline entry points (hero "Ask about my work") open the same panel.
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
    // onend will clear listening state, but set it defensively in case onend
    // doesn't fire (some browsers are flaky).
    setListening(false)
  }, [])

  const sendMessage = useCallback(async (override?: string) => {
    const text = (override ?? input).trim()
    if (!text || loading) return

    const userMsg = text
    setInput('')
    // Stop listening if user sends while still recording
    if (listening) stopListening()
    setMessages((prev) => [...prev, { role: 'user', content: userMsg }])
    setLoading(true)

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [...messages, { role: 'user', content: userMsg }],
        }),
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
        if (raw) sources = JSON.parse(decodeURIComponent(raw)) as ChatSource[]
      } catch { /* citations are best-effort */ }

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let assistantContent = ''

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
      const msg = err instanceof Error ? err.message : 'Unknown error'
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: `Sorry — ${msg} Please try again, or use the Contact page.`,
        },
      ])
    } finally {
      setLoading(false)
    }
  }, [input, loading, messages, listening, stopListening])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  // ---------------------- Voice input handlers ----------------------
  const startListening = useCallback(() => {
    if (!recognitionCtor) return
    if (listening) return

    const recognition = new recognitionCtor()
    recognition.lang = 'en-US'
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
        baseInputRef.current = joined
        interimRef.current = ''
        setInput(joined)
      } else if (interim) {
        // Show interim overlay on top of the committed base.
        interimRef.current = interim
        const base = baseInputRef.current
        setInput((base ? base + ' ' : '') + interim)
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
      setListening(false)
      // On end, drop any lingering interim so the input shows committed text.
      if (interimRef.current) {
        setInput(baseInputRef.current)
        interimRef.current = ''
      }
      // Refocus the input so the user can keep typing / send.
      if (inputRef.current) inputRef.current.focus()
    }

    try {
      recognition.start()
      recognitionRef.current = recognition
    } catch (err) {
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
      {/* Floating Button */}
      <AnimatePresence>
        {!open && (
          <motion.button
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={() => setOpen(true)}
            className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-4 z-50 flex h-12 items-center gap-2 rounded-full bg-primary px-4 text-primary-foreground shadow-lg transition-shadow hover:shadow-xl md:bottom-6 md:right-6"
            title="Chat with AI"
            aria-label="Open chat — ask about Gokul's work"
          >
            <MessageCircle className="h-5 w-5" aria-hidden="true" />
            <span className="text-sm font-medium">Ask AI</span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Chat Window */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="glass fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] right-4 z-50 flex h-[min(560px,calc(100dvh-9.5rem))] w-[min(400px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border shadow-2xl md:bottom-6 md:right-6 md:h-[min(560px,calc(100dvh-6rem))]"
            role="dialog"
            aria-label="Chat — ask about Gokul's work"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b bg-primary/5 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-full bg-primary flex items-center justify-center">
                  <Sparkles className="h-4 w-4 text-primary-foreground" />
                </div>
                <div>
                  <p className="text-sm font-semibold leading-tight">
                    {chatTitle}
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    AI-powered portfolio assistant
                  </p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9 shrink-0"
                aria-label="Close chat"
                onClick={() => {
                  if (listening) stopListening()
                  setOpen(false)
                }}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            {/* Messages - scrollable with native overflow */}
            <div ref={scrollContainerRef} className="flex-1 overflow-y-auto px-4 py-3" aria-live="polite">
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
                      <span className="whitespace-pre-wrap">
                        {msg.content || (
                          <span className="flex items-center gap-1.5">
                            <Loader2 className="h-3 w-3 animate-spin" />
                          </span>
                        )}
                      </span>
                      {appSettings.chatShowSources !== false && msg.sources && msg.sources.length > 0 && msg.content && (
                        <span className="mt-2 block border-t border-border/60 pt-2">
                          <span className="block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                            Sources
                          </span>
                          {msg.sources.map((source) => (
                            <a
                              key={`${source.type}-${source.url}`}
                              href={source.url}
                              className="mt-1 block truncate text-xs font-medium text-primary hover:underline"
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
                        className="min-h-9 rounded-full border bg-background/70 px-3 py-1.5 text-left text-xs font-medium transition-colors hover:border-primary/50"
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
            <div className="border-t px-3 py-3 shrink-0 bg-background">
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
                  disabled={loading}
                  className="flex-1 h-10 text-sm rounded-full px-4"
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
                        className={`h-10 w-10 rounded-full shrink-0 ${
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
                          className="h-10 w-10 rounded-full shrink-0 opacity-50 cursor-not-allowed"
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

                <Button
                  size="icon"
                  className="h-10 w-10 rounded-full shrink-0"
                  onClick={() => void sendMessage()}
                  disabled={!input.trim() || loading}
                  aria-label="Send message"
                >
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
