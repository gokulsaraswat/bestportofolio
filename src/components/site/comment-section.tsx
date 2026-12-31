'use client'

import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { MessageSquare, Send, User, Mail } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Card, CardContent } from '@/components/ui/card'
import { useToast } from '@/hooks/use-toast'
import { useAppSettings } from '@/hooks/use-app-settings'
import { format } from 'date-fns'

interface Comment {
  id: string
  name: string
  content: string
  entityType: string
  entityId: string
  createdAt: string
}

const MAX_CONTENT = 4000

export function CommentSection({ entityType, entityId }: { entityType: string; entityId: string }) {
  const { toast } = useToast()
  // enableComments existed in site settings but nothing honoured it, so
  // turning comments off in admin had no effect on the public site.
  const { enableComments, loading: settingsLoading } = useAppSettings()
  const [comments, setComments] = useState<Comment[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [form, setForm] = useState({ name: '', email: '', content: '' })
  const [submitting, setSubmitting] = useState(false)

  const fetchComments = useCallback(async () => {
    setLoadError(false)
    try {
      const res = await fetch(`/api/comments?entityType=${encodeURIComponent(entityType)}&entityId=${encodeURIComponent(entityId)}`)
      if (!res.ok) throw new Error(String(res.status))
      const data = await res.json()
      setComments(Array.isArray(data) ? data : [])
    } catch {
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }, [entityType, entityId])

  useEffect(() => { fetchComments() }, [fetchComments])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name.trim() || !form.content.trim()) {
      toast({ title: 'Name and comment are required', variant: 'destructive' })
      return
    }

    setSubmitting(true)
    try {
      const res = await fetch('/api/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, entityType, entityId }),
      })

      if (!res.ok) {
        // Surface the server's reason (spam, too long, rate limited) rather
        // than a generic failure the visitor cannot act on.
        const data = await res.json().catch(() => null)
        const reason =
          res.status === 429
            ? 'You are posting too quickly. Please try again later.'
            : data?.error || 'Failed to post comment'
        throw new Error(reason)
      }

      toast({ title: 'Comment posted!' })
      setForm({ name: '', email: '', content: '' })
      fetchComments()
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : 'Failed to post comment',
        variant: 'destructive',
      })
    } finally {
      setSubmitting(false)
    }
  }

  if (settingsLoading) return null
  if (enableComments === false) return null

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      className="mt-12 pt-8 border-t"
    >
      <h3 className="text-lg font-semibold mb-6 flex items-center gap-2">
        <MessageSquare className="h-5 w-5" />
        Comments{loading ? '' : ` (${comments.length})`}
      </h3>

      {/* Comment Form */}
      <Card className="mb-8 rounded-none border-x-0 border-t border-b-0 bg-transparent shadow-none">
        <CardContent className="p-5">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor={`cmt-name-${entityId}`} className="flex items-center gap-1.5">
                  <User className="h-3.5 w-3.5" /> Name *
                </Label>
                <Input
                  id={`cmt-name-${entityId}`}
                  placeholder="Your name"
                  autoComplete="name"
                  maxLength={80}
                  value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor={`cmt-email-${entityId}`} className="flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5" /> Email (optional)
                </Label>
                <Input
                  id={`cmt-email-${entityId}`}
                  type="email"
                  autoComplete="email"
                  maxLength={160}
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <Label htmlFor={`cmt-content-${entityId}`}>Comment *</Label>
                <span
                  className={`text-xs tabular-nums ${
                    form.content.length > MAX_CONTENT ? 'text-destructive' : 'text-muted-foreground'
                  }`}
                >
                  {form.content.length}/{MAX_CONTENT}
                </span>
              </div>
              <Textarea
                id={`cmt-content-${entityId}`}
                placeholder="Share your thoughts..."
                value={form.content}
                onChange={e => setForm(f => ({ ...f, content: e.target.value }))}
                rows={3}
                maxLength={MAX_CONTENT}
              />
            </div>
            <Button type="submit" disabled={submitting} size="sm" className="min-h-11 gap-1.5">
              <Send className="h-3.5 w-3.5" />
              {submitting ? 'Posting...' : 'Post Comment'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Comments List */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2].map(i => (
            <Card key={i}><CardContent className="p-5 space-y-2">
              <div className="h-4 w-24 rounded bg-muted animate-pulse" />
              <div className="h-3 w-16 rounded bg-muted animate-pulse" />
              <div className="h-12 w-full rounded bg-muted animate-pulse mt-2" />
            </CardContent></Card>
          ))}
        </div>
      ) : loadError ? (
        <div className="text-center py-6" role="alert">
          <p className="text-sm text-muted-foreground">Couldn&apos;t load comments.</p>
          <button onClick={fetchComments} className="mt-1 inline-flex min-h-11 items-center px-4 text-sm font-medium text-primary hover:underline">Retry</button>
        </div>
      ) : comments.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-6">No comments yet. Be the first!</p>
      ) : (
        <AnimatePresence mode="popLayout">
          <div className="space-y-4">
            {comments.map(comment => (
              <motion.div
                key={comment.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                layout
              >
                <Card className="rounded-none border-x-0 border-t border-b-0 bg-transparent shadow-none">
                  <CardContent className="px-0 py-5">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-medium text-sm">
                          {/* First grapheme, not charAt(0): emoji/Hindi
                              names split into a lone surrogate/combining mark. */}
                          {[...comment.name.trim()][0]?.toUpperCase() ?? '?'}
                        </div>
                        <span className="text-sm font-medium">{comment.name}</span>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {(() => { const d = new Date(comment.createdAt); return Number.isNaN(d.getTime()) ? '' : format(d, 'MMM d, yyyy \'at\' h:mm a') })()}
                      </span>
                    </div>
                    {/* pre-wrap: multi-line comments collapsed to one
                        line; break-words: a long URL overflowed phones. */}
                    <p className="text-sm text-foreground/90 leading-relaxed ml-10 whitespace-pre-wrap break-words">{comment.content}</p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </AnimatePresence>
      )}
    </motion.div>
  )
}