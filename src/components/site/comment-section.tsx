'use client'

/**
 * Comments, YouTube-style (Ft): no always-open form. One line —
 * ♥ like (anyone, one per IP) · 💬 count. Logged-in visitors get a
 * one-line "Add a comment…" pill with send beside it; everyone else
 * just reads. Empty thread: "No comments — be the first".
 */
import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Heart, MessageSquare, Send } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { useAppSettings } from '@/hooks/use-app-settings'
import { format } from 'date-fns'

interface Comment { id: string; name: string; content: string; createdAt: string }
const MAX_CONTENT = 4000

export function CommentSection({ entityType, entityId }: { entityType: string; entityId: string }) {
  const { toast } = useToast()
  const { enableComments, loading: settingsLoading, commentsEmptyText } = useAppSettings()
  const [comments, setComments] = useState<Comment[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [content, setContent] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [me, setMe] = useState<string | null>(null)
  const [like, setLike] = useState<{ count: number; liked: boolean }>({ count: 0, liked: false })
  const [likeBusy, setLikeBusy] = useState(false)
  const [burst, setBurst] = useState(0)

  const fetchComments = useCallback(async () => {
    setLoadError(false)
    try {
      const res = await fetch(`/api/comments?entityType=${encodeURIComponent(entityType)}&entityId=${encodeURIComponent(entityId)}`)
      if (!res.ok) throw new Error(String(res.status))
      const data = await res.json()
      setComments(Array.isArray(data) ? data : [])
    } catch { setLoadError(true) } finally { setLoading(false) }
  }, [entityType, entityId])

  useEffect(() => {
    fetchComments()
    fetch('/api/auth').then(r => r.json()).then(d => setMe(d?.authenticated ? String(d.username || 'You') : null)).catch(() => setMe(null))
    fetch(`/api/likes?entityType=${encodeURIComponent(entityType)}&entityId=${encodeURIComponent(entityId)}`)
      .then(r => r.json()).then(d => { if (typeof d?.count === 'number') setLike({ count: d.count, liked: !!d.liked }) }).catch(() => {})
  }, [fetchComments, entityType, entityId])

  const toggleLike = async () => {
    if (likeBusy) return
    setLikeBusy(true)
    const prev = like
    setLike({ count: Math.max(0, prev.count + (prev.liked ? -1 : 1)), liked: !prev.liked })
    try {
      const res = await fetch('/api/likes', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entityType, entityId }),
      })
      if (!res.ok) throw new Error()
      const d = await res.json()
      setLike({ count: d.count, liked: !!d.liked })
    } catch { setLike(prev) } finally { setLikeBusy(false) }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!content.trim() || submitting) return
    setSubmitting(true)
    try {
      const res = await fetch('/api/comments', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: content.trim(), entityType, entityId }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => null)
        throw new Error(data?.error || 'Failed to post comment')
      }
      setContent('')
      fetchComments()
    } catch (err) {
      toast({ title: err instanceof Error ? err.message : 'Failed to post comment', variant: 'destructive' })
    } finally { setSubmitting(false) }
  }

  if (settingsLoading || enableComments === false) return null

  return (
    <motion.section initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
      className="mt-8" aria-label="Comments">
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => { if (!like.liked) setBurst((b) => b + 1); toggleLike() }} aria-pressed={like.liked} aria-label="Like"
          className={`relative inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-all active:scale-90 ${like.liked ? 'bg-rose-500/15 text-rose-500' : 'bg-muted/60 hover:bg-rose-500/10 hover:text-rose-500'}`}>
          <AnimatePresence>
            {burst > 0 && (
              <span key={burst} className="pointer-events-none absolute left-4 top-1/2" aria-hidden="true">
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <motion.span key={i} className="absolute text-rose-500"
                    initial={{ x: 0, y: 0, scale: 0.4, opacity: 1 }}
                    animate={{ x: Math.cos((i / 6) * Math.PI * 2) * 30, y: Math.sin((i / 6) * Math.PI * 2) * 26 - 12, scale: [0.4, 1.1, 0.6], opacity: [1, 1, 0], rotate: (i - 3) * 24 }}
                    transition={{ duration: 0.75, ease: 'easeOut' }}
                    onAnimationComplete={() => { if (i === 5) setBurst(0) }}>
                    <Heart className="h-3.5 w-3.5 fill-current" />
                  </motion.span>
                ))}
              </span>
            )}
          </AnimatePresence>
          <motion.span animate={like.liked ? { scale: [1, 1.5, 1], rotate: [0, -12, 0] } : { scale: 1 }} transition={{ duration: 0.35 }}>
            <Heart className={`h-4.5 w-4.5 ${like.liked ? 'fill-current' : ''}`} />
          </motion.span>
          {like.count > 0 ? like.count : ''}
        </button>
        <span className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-muted/60 px-3 text-sm font-medium">
          <MessageSquare className="h-4 w-4" /> {loading ? '' : comments.length}
        </span>
        {me ? (
          <form onSubmit={handleSubmit} className="flex min-w-0 flex-1 items-center gap-1.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary/15 text-sm font-bold text-primary" aria-hidden="true">
              {[...me.trim()][0]?.toUpperCase() ?? '?'}
            </span>
            <input value={content} onChange={e => setContent(e.target.value)} maxLength={MAX_CONTENT}
              placeholder="Add a comment…" aria-label="Add a comment"
              className="h-11 min-w-0 flex-1 rounded-full bg-muted/60 px-4 text-sm outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-primary/40" />
            <button type="submit" disabled={submitting || !content.trim()} aria-label="Send comment"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-all enabled:hover:scale-105 enabled:active:scale-90 disabled:opacity-40">
              <Send className="h-4 w-4" />
            </button>
          </form>
        ) : (
          <span className="truncate text-sm text-muted-foreground">Log in to comment</span>
        )}
      </div>

      <div className="mt-3 space-y-3">
        {loading ? (
          <p className="gs-loading text-sm text-muted-foreground">Loading…</p>
        ) : loadError ? (
          <p className="text-sm text-muted-foreground">Couldn&apos;t load comments.
            <button onClick={fetchComments} className="ml-2 inline-flex min-h-11 items-center font-medium text-primary hover:underline">Retry</button>
          </p>
        ) : comments.length === 0 ? (
          <p className="py-2 text-sm text-muted-foreground">{typeof commentsEmptyText === 'string' && commentsEmptyText.trim() ? commentsEmptyText : 'No comments — be the first'}{me ? '' : ' to like'}.</p>
        ) : (
          <AnimatePresence mode="popLayout">
            {comments.map(comment => (
              <motion.div key={comment.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                className="flex gap-2.5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-medium text-primary" aria-hidden="true">
                  {[...comment.name.trim()][0]?.toUpperCase() ?? '?'}
                </span>
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground">@{comment.name}</span>{' '}
                    {Number.isNaN(Date.parse(comment.createdAt)) ? '' : format(new Date(comment.createdAt), 'MMM d, yyyy')}
                  </p>
                  <p className="whitespace-pre-wrap break-words text-sm leading-snug">{comment.content}</p>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </div>
    </motion.section>
  )
}
