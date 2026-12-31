'use client'

import { useState, useEffect } from 'react'
import { Bot, Upload, Trash2, CheckCircle2, XCircle, Loader2, Database, Key, RefreshCw, FileText, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/hooks/use-toast'
import { InfoTip } from '@/components/admin/info-tip'
import { GATE_PROJECT, GATE_KNOWLEDGE } from '@/lib/gate-project'

interface ProfileData {
  chatBotEnabled: boolean
}

interface IngestDoc {
  text: string
  type: string
  sourceId: string
  sourceTitle: string
}

const typeOptions = [
  { value: 'resume', label: 'Resume', color: 'bg-blue-500/10 text-blue-500' },
  { value: 'blog', label: 'Blog Post', color: 'bg-green-500/10 text-green-500' },
  { value: 'project', label: 'Project', color: 'bg-purple-500/10 text-purple-500' },
  { value: 'course', label: 'Course', color: 'bg-amber-500/10 text-amber-500' },
  { value: 'profile', label: 'Profile', color: 'bg-pink-500/10 text-pink-500' },
  { value: 'snippet', label: 'Snippet', color: 'bg-teal-500/10 text-teal-500' },
  { value: 'general', label: 'General', color: 'bg-zinc-500/10 text-zinc-500' },
]

export function RagSettings() {
  const { toast } = useToast()

  // Config
  const [chatBotEnabled, setChatBotEnabled] = useState(false)
  const [loading, setLoading] = useState(true)

  // Chat behaviour (settings registry chat* keys, saved via /api/settings)
  const [chat, setChat] = useState<Record<string, string | boolean | number>>({})
  const [chatOriginal, setChatOriginal] = useState<Record<string, string | boolean | number>>({})
  const [chatSaving, setChatSaving] = useState(false)
  const setChatKey = (key: string, value: string | boolean | number) =>
    setChat((prev) => ({ ...prev, [key]: value }))
  const chatDirty = JSON.stringify(chat) !== JSON.stringify(chatOriginal)

  const saveChat = async () => {
    setChatSaving(true)
    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(chat),
      })
      if (!res.ok) throw new Error()
      setChatOriginal(chat)
      toast({ title: 'Chat settings saved' })
    } catch {
      toast({ title: 'Failed to save chat settings', variant: 'destructive' })
    } finally {
      setChatSaving(false)
    }
  }

  // Ingestion
  const [ingestText, setIngestText] = useState('')
  const [ingestType, setIngestType] = useState('general')
  const [ingestSourceId, setIngestSourceId] = useState('')
  const [ingestSourceTitle, setIngestSourceTitle] = useState('')
  const [ingesting, setIngesting] = useState(false)

  // Status check
  const [configStatus, setConfigStatus] = useState<'checking' | 'ok' | 'missing'>('checking')

  // Batch ingest from existing content
  const [batchType, setBatchType] = useState<'all' | 'blogs' | 'projects' | 'courses' | 'snippets' | 'profile'>('all')
  const [batchMode, setBatchMode] = useState<'replace' | 'add'>('replace')
  const [batching, setBatching] = useState(false)
  const [batchProgress, setBatchProgress] = useState('')

  const checkConfig = async () => {
    setConfigStatus('checking')
    try {
      const res = await fetch('/api/chat/config')
      const data = res.ok ? await res.json() : null
      setConfigStatus(data?.configured ? 'ok' : 'missing')
    } catch {
      setConfigStatus('missing')
    }
  }

useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const res = await fetch('/api/profile')
        if (!cancelled && res.ok) {
          const data = await res.json()
          setChatBotEnabled(data.chatBotEnabled === true)
        }
        const settingsRes = await fetch('/api/settings')
        if (!cancelled && settingsRes.ok) {
          const data = await settingsRes.json()
          const keys = [
            'chatTitle', 'chatWelcome', 'chatPlaceholder', 'chatSuggestions',
            'chatShowSuggestions', 'chatShowSources', 'chatModel',
            'chatSystemPromptExtra', 'chatMaxWords', 'chatMatchThreshold', 'chatMatchCount', 'chatTone',
          ]
          const picked: Record<string, string | boolean | number> = {}
          for (const key of keys) if (data[key] !== undefined) picked[key] = data[key]
          setChat(picked)
          setChatOriginal(picked)
        }
      } catch { /* ignore */ }
      finally {
        if (!cancelled) setLoading(false)
      }
    })()
    void checkConfig()
    return () => { cancelled = true }
  }, [])



  const handleToggleBot = async (checked: boolean) => {
    setChatBotEnabled(checked)
    try {
      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chatBotEnabled: checked }),
      })
      if (!res.ok) throw new Error()
      toast({ title: checked ? 'Chat bot enabled' : 'Chat bot disabled' })
    } catch {
      setChatBotEnabled(!checked)
      toast({ title: 'Failed to update', variant: 'destructive' })
    }
  }

  const handleIngest = async () => {
    if (!ingestText.trim()) {
      toast({ title: 'Text content is required', variant: 'destructive' })
      return
    }
    setIngesting(true)
    try {
      const res = await fetch('/api/ingest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: ingestText,
          type: ingestType,
          sourceId: ingestSourceId,
          sourceTitle: ingestSourceTitle,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed')
      toast({ title: 'Document ingested', description: `Type: ${ingestType}` })
      setIngestText('')
      setIngestSourceId('')
      setIngestSourceTitle('')
    } catch (err) {
      toast({
        title: 'Ingestion failed',
        description: err instanceof Error ? err.message : 'Check your API keys',
        variant: 'destructive',
      })
    } finally {
      setIngesting(false)
    }
  }

  const handleBatchIngest = async () => {
    setBatching(true)
    setBatchProgress('Starting...')

    try {
      const typesToIngest = batchType === 'all'
        ? ['profile', 'blogs', 'projects', 'courses', 'snippets'] as const
        : [batchType] as ('profile' | 'blogs' | 'projects' | 'courses' | 'snippets')[]

      for (const bt of typesToIngest) {
        setBatchProgress(`Fetching ${bt}...`)
        let endpoint = '/api/profile'
        let type = 'profile'
        if (bt === 'blogs') { endpoint = '/api/blogs?published=true'; type = 'blog' }
        else if (bt === 'projects') { endpoint = '/api/projects'; type = 'project' }
        else if (bt === 'courses') { endpoint = '/api/courses'; type = 'course' }
        else if (bt === 'snippets') { endpoint = '/api/snippets?published=true'; type = 'snippet' }

        const res = await fetch(endpoint)
        if (!res.ok) throw new Error(`Failed to fetch ${bt}`)
        const fetched = await res.json()
        // /api/profile returns one object; blogs/projects return arrays.
        const items = Array.isArray(fetched) ? fetched : [fetched]
        // Admin list is DB-only; add built-in GATE so batch ingest
        // covers it before its row is imported (DB row wins after).
        if (bt === 'projects' && !items.some((i: { slug?: string }) => i.slug === GATE_PROJECT.slug)) {
          items.unshift({ ...GATE_PROJECT, description: `${GATE_PROJECT.description}\n${GATE_KNOWLEDGE}` })
        }

        // If replace mode, delete existing docs for this type first
        if (batchMode === 'replace') {
          setBatchProgress(`Removing old ${bt} documents...`)
          for (const item of items) {
            const srcId = bt === 'profile' ? 'profile' : item.slug
            await fetch('/api/ingest', {
              method: 'DELETE',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ sourceId: srcId, type }),
            }).catch(() => {})
          }
        }

        let success = 0
        let fail = 0

        for (let i = 0; i < items.length; i++) {
          const item = items[i]
          let text = ''
          let sourceId = ''
          let sourceTitle = ''

          if (bt === 'profile') {
            text = `Name: ${item.name}\nOccupation: ${item.occupation}\nCompany: ${item.company}\nLocation: ${item.location}\nBio: ${item.bio}\nSkills: ${item.skills}\nCertifications: ${item.certifications}`
            sourceId = 'profile'
            sourceTitle = 'Profile - ' + item.name
          } else if (bt === 'blogs') {
            text = `Title: ${item.title}\nExcerpt: ${item.excerpt}\nContent: ${item.content}\nTags: ${item.tags}\nType: ${item.type}\nWritten By: ${item.writtenBy || ''}\nAccepted By: ${item.acceptedBy || ''}`
            sourceId = item.slug
            sourceTitle = item.title
          } else if (bt === 'projects') {
            text = `Title: ${item.title}\nDescription: ${item.shortDesc}\nFull Description: ${item.description}\nRole: ${item.role}\nStack: ${item.stack}\nResults: ${item.results}\nComplexity: ${item.complexity || 1}`
            sourceId = item.slug
            sourceTitle = item.title
          } else if (bt === 'courses') {
            // Chapter bodies come from the single-course endpoint.
            let chaptersText = ''
            try {
              const detailRes = await fetch(`/api/courses?slug=${encodeURIComponent(item.slug)}`)
              const detail = detailRes.ok ? await detailRes.json() : null
              const chapters = Array.isArray(detail?.chapters) ? detail.chapters : []
              chaptersText = chapters.map((ch: { title: string; content: string }) => `${ch.title}. ${ch.content}`).join('\n')
            } catch { /* course summary still ingests */ }
            text = `Title: ${item.title}\nDescription: ${item.description}\n${chaptersText}`
            sourceId = item.slug
            sourceTitle = item.title
          } else if (bt === 'snippets') {
            text = `Title: ${item.title}\nDescription: ${item.description || ''}\nLanguage: ${item.language || ''}\n${item.comment || ''}`
            sourceId = item.slug
            sourceTitle = item.title
          }

          setBatchProgress(`[${bt}] Ingesting ${i + 1}/${items.length}: ${sourceTitle}`)

          try {
            const ingestRes = await fetch('/api/ingest', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                text, type, sourceId, sourceTitle,
                metadata: { slug: sourceId, url: type === 'blog' ? `/blog/${sourceId}` : type === 'project' ? `/projects/${sourceId}` : type === 'course' ? `/courses/${sourceId}` : type === 'snippet' ? `/snippets?view=${sourceId}` : '/about' },
              }),
            })
            if (ingestRes.ok) success++
            else fail++
          } catch {
            fail++
          }
        }

        toast({
          title: `${bt} ingest complete`,
          description: `${success} succeeded, ${fail} failed out of ${items.length} items`,
        })
      }

      setBatchProgress('')
    } catch (err) {
      toast({ title: 'Batch ingest failed', description: err instanceof Error ? err.message : 'Error', variant: 'destructive' })
      setBatchProgress('')
    } finally {
      setBatching(false)
    }
  }

  if (loading) {
    return <div className="space-y-4">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}</div>
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Visibility Toggle */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Bot className="h-4 w-4" />
            Chat Bot Visibility
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Show chat widget on website</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                When enabled, visitors see a floating chat button in the bottom-right corner
              </p>
            </div>
            <Switch checked={chatBotEnabled} onCheckedChange={handleToggleBot} />
          </div>
        </CardContent>
      </Card>

      {/* Chat behaviour */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Sparkles className="h-4 w-4" />
            Chat Behaviour
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="chat-title">Widget Title</Label>
              <Input id="chat-title" className="mt-1" value={String(chat.chatTitle ?? '')}
                placeholder="Ask about Gokul"
                onChange={(e) => setChatKey('chatTitle', e.target.value)} />
            </div>
            <div>
              <Label htmlFor="chat-placeholder">Input Placeholder</Label>
              <Input id="chat-placeholder" className="mt-1" value={String(chat.chatPlaceholder ?? '')}
                onChange={(e) => setChatKey('chatPlaceholder', e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="chat-welcome">Welcome Message</Label>
              <Textarea id="chat-welcome" className="mt-1" rows={2} value={String(chat.chatWelcome ?? '')}
                onChange={(e) => setChatKey('chatWelcome', e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="chat-suggestions">Suggested Questions (one per line)</Label>
              <Textarea id="chat-suggestions" className="mt-1" rows={4} value={String(chat.chatSuggestions ?? '')}
                onChange={(e) => setChatKey('chatSuggestions', e.target.value)} />
            </div>
            <div>
              <Label htmlFor="chat-model">Model</Label>
              <select id="chat-model" className="mt-1 flex h-11 w-full rounded-md border bg-transparent px-3 text-sm sm:h-9"
                value={String(chat.chatModel ?? 'gemini-2.5-flash')}
                onChange={(e) => setChatKey('chatModel', e.target.value)}>
                <option value="gemini-2.5-flash">gemini-2.5-flash</option>
                <option value="gemini-2.5-pro">gemini-2.5-pro</option>
                <option value="gemini-2.0-flash">gemini-2.0-flash</option>
              </select>
            </div>
            <div>
              <Label htmlFor="chat-max-words">Max Answer Words</Label>
              <Input id="chat-max-words" type="number" min={50} max={1000} className="mt-1"
                value={typeof chat.chatMaxWords === 'number' ? chat.chatMaxWords : 200}
                onChange={(e) => setChatKey('chatMaxWords', Number(e.target.value))} />
            </div>
            <div>
              <Label htmlFor="chat-threshold">Match Threshold (0–1)</Label>
              <Input id="chat-threshold" type="number" min={0} max={1} step={0.05} className="mt-1"
                value={typeof chat.chatMatchThreshold === 'number' ? chat.chatMatchThreshold : 0.2}
                onChange={(e) => setChatKey('chatMatchThreshold', Number(e.target.value))} />
            </div>
            <div>
              <Label htmlFor="chat-count">Context Documents</Label>
              <Input id="chat-count" type="number" min={1} max={20} className="mt-1"
                value={typeof chat.chatMatchCount === 'number' ? chat.chatMatchCount : 5}
                onChange={(e) => setChatKey('chatMatchCount', Number(e.target.value))} />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="chat-extra">Train it — your instructions, facts &amp; style (only you see this)</Label>
              <Textarea id="chat-extra" className="mt-1" rows={3} value={String(chat.chatSystemPromptExtra ?? '')}
                placeholder="e.g. Always mention the Banking project first. Keep jokes dry. Hindi replies when asked in Hindi…"
                onChange={(e) => setChatKey('chatSystemPromptExtra', e.target.value)} />
            </div>
          </div>
          <div className="flex min-h-11 items-center justify-between gap-3">
            <p className="text-sm font-medium">Reply tone</p>
            <select aria-label="Chat reply tone" className="min-h-11 rounded-full border bg-background px-3 text-sm"
              value={typeof chat.chatTone === 'string' ? chat.chatTone : 'comic'}
              onChange={(e) => setChatKey('chatTone', e.target.value)}>
              <option value="comic">Human + light comic</option>
              <option value="human">Human &amp; friendly</option>
              <option value="professional">Professional</option>
            </select>
          </div>
          <div className="flex min-h-11 items-center justify-between">
            <p className="text-sm font-medium">Show suggested questions</p>
            <Switch checked={chat.chatShowSuggestions !== false}
              onCheckedChange={(v) => setChatKey('chatShowSuggestions', v)}
              aria-label="Show suggested questions" />
          </div>
          <div className="flex min-h-11 items-center justify-between">
            <p className="text-sm font-medium">Show sources under answers</p>
            <Switch checked={chat.chatShowSources !== false}
              onCheckedChange={(v) => setChatKey('chatShowSources', v)}
              aria-label="Show sources" />
          </div>
          <Button onClick={saveChat} disabled={!chatDirty || chatSaving} className="min-h-11">
            {chatSaving && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
            Save chat settings
          </Button>
        </CardContent>
      </Card>

      {/* Configuration Status */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Key className="h-4 w-4" />
            Configuration Status
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center gap-2">
            {configStatus === 'checking' ? (
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
            ) : configStatus === 'ok' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            ) : (
              <XCircle className="h-4 w-4 text-rose-500" />
            )}
            <span className="text-sm">
              {configStatus === 'checking' && 'Checking configuration...'}
              {configStatus === 'ok' && 'API keys are configured'}
              {configStatus === 'missing' && 'API keys not configured — see .env.example'}
            </span>
            {/* Issue #3: the env-var reference used to be a permanent block
                of text taking up a third of this card. */}
            <InfoTip
              label="Required environment variables"
              details={
                <>
                  <p>Set these in <code className="font-mono">.env</code> at the project root, then restart the dev server.</p>
                  <code className="block bg-muted rounded px-2 py-1 text-[11px]">NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co</code>
                  <code className="block bg-muted rounded px-2 py-1 text-[11px]">SUPABASE_SERVICE_ROLE_KEY=eyJ...</code>
                  <code className="block bg-muted rounded px-2 py-1 text-[11px]">GEMINI_API_KEY=...</code>
                  <p>Never commit this file — it is gitignored.</p>
                </>
              }
            />
          </div>

          <Button variant="outline" size="sm" onClick={checkConfig} className="gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" />
            Re-check
          </Button>
        </CardContent>
      </Card>

      {/* Manual Ingestion */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Upload className="h-4 w-4" />
            Ingest Document
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-3">
              <Label>Type</Label>
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {typeOptions.map(opt => (
                  <button
                    key={opt.value}
                    onClick={() => setIngestType(opt.value)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      ingestType === opt.value
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'hover:border-primary/50 text-muted-foreground'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <Label htmlFor="ingest-source-id">Source ID</Label>
              <Input id="ingest-source-id" placeholder="e.g. blog-slug" value={ingestSourceId} onChange={e => setIngestSourceId(e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="ingest-source-title">Source Title</Label>
              <Input id="ingest-source-title" placeholder="e.g. My Blog Post Title" value={ingestSourceTitle} onChange={e => setIngestSourceTitle(e.target.value)} />
            </div>
          </div>
          <div>
            <Label htmlFor="ingest-text">Content</Label>
            <Textarea
              id="ingest-text"
              placeholder="Paste the text content to embed..."
              value={ingestText}
              onChange={e => setIngestText(e.target.value)}
              rows={6}
              className="font-mono text-xs"
            />
          </div>
          <Button onClick={handleIngest} disabled={ingesting || !ingestText.trim()} className="gap-1.5">
            {ingesting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {ingesting ? 'Ingesting...' : 'Ingest Document'}
          </Button>
        </CardContent>
      </Card>

      {/* Batch Ingest from Existing Content */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Database className="h-4 w-4" />
            Batch Ingest from Website
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Automatically ingest all your existing website content (profile, blogs, projects, courses, snippets) into the RAG system. Replace mode (default) removes stale chunks for each source first; the server also replaces per source and strips markdown/MDX to plain text.
            This will embed them so the chatbot can answer questions about them.
          </p>
          <div className="flex flex-wrap gap-2">
            {(['all', 'profile', 'blogs', 'projects', 'courses', 'snippets'] as const).map(t => (
              <button
                key={t}
                onClick={() => setBatchType(t)}
                className={`rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors ${
                  batchType === t
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'hover:border-primary/50 text-muted-foreground'
                }`}
              >
                {t === 'all' && 'Ingest Everything'}
                {t === 'profile' && 'Profile & Resume'}
                {t === 'blogs' && 'All Blog Posts'}
                {t === 'projects' && 'All Projects'}
                {t === 'courses' && 'All Courses'}
                {t === 'snippets' && 'All Snippets'}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground">Mode:</span>
              <button
                onClick={() => setBatchMode('add')}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  batchMode === 'add'
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'hover:border-primary/50 text-muted-foreground'
                }`}
              >
                Add to Existing
              </button>
              <button
                onClick={() => setBatchMode('replace')}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  batchMode === 'replace'
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'hover:border-primary/50 text-muted-foreground'
                }`}
              >
                Replace All
              </button>
            </div>
          </div>
          {batchProgress && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {batchProgress}
            </div>
          )}
          <Button onClick={handleBatchIngest} disabled={batching} variant="outline" className="gap-1.5">
            {batching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {batching ? 'Ingesting...' : batchType === 'all' ? 'Ingest Everything' : `Ingest All ${batchType}`}
          </Button>
        </CardContent>
      </Card>

      {/* Setup Guide */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <FileText className="h-4 w-4" />
            Setup Guide
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="text-sm text-muted-foreground space-y-2 list-decimal list-inside">
            <li>Create a <strong>Supabase</strong> project at supabase.com (Free Tier)</li>
            <li>Go to SQL Editor and run the contents of <code className="bg-muted px-1 rounded text-xs">supabase/migrations/001_rag_schema.sql</code></li>
            <li>Copy <code className="bg-muted px-1 rounded text-xs">.env.example</code> to <code className="bg-muted px-1 rounded text-xs">.env</code> and fill in your keys (also set them in Vercel for production)</li>
            <li>Get a <strong>Gemini</strong> API key from Google AI Studio (aistudio.google.com)</li>
            <li>Use &quot;Batch Ingest&quot; above to index your content</li>
            <li>Toggle the chat bot on and test it on your website</li>
          </ol>
        </CardContent>
      </Card>
    </div>
  )
}