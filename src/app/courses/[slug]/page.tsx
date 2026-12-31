'use client'

import { useState, useEffect, useCallback } from 'react'
import { useParams } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import Link from 'next/link'
import { ContentRenderer } from '@/components/content/content-renderer'
import { ThemedCodeBlock } from '@/components/site/themed-code-block'
import {
  ArrowLeft, ChevronRight, ChevronDown, BookOpen,
  CheckCircle2, Circle, GraduationCap,
  FileText, Code2, Link as LinkIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Navbar, Footer } from '@/components/site/navbar'
import { EmbedList } from "@/components/embed-renderer"
import { Breadcrumbs } from '@/components/site/breadcrumbs'
import { CommentSection } from '@/components/site/comment-section'
import { RecentViewTracker } from '@/components/site/recently-viewed'
import { useAppSettings } from '@/hooks/use-app-settings'
import { findSampleCourse } from '@/lib/sample-content'
import { SampleBadge } from '@/components/site/cards'

interface Chapter {
  id: string; title: string; slug: string; content: string
  order: number; sectionName: string; parentId: string | null
  chapterType: string; children?: Chapter[]
  // Feature #17: linked content
  linkedBlogSlug?: string
  linkedSnippetSlug?: string
  titleOverride?: string
}

interface Course {
  id: string; title: string; slug: string; description: string; banner: string; embeds: string
  chapters: Chapter[]; isSample?: boolean
}

interface LinkedBlog {
  id: string; title: string; slug: string; excerpt: string; content: string
  category?: string; type?: string
}

interface LinkedSnippet {
  id: string; title: string; slug: string; description: string; content: string
  language?: string; type?: string
}

const chapterTypeLabels: Record<string, string> = {
  content: '',
  hld: 'HLD',
  lld: 'LLD',
  'api-design': 'API',
  code: 'Code',
}

const chapterTypeColors: Record<string, string> = {
  hld: 'bg-violet-500/10 text-violet-500 border-violet-500/30',
  lld: 'bg-blue-500/10 text-blue-500 border-blue-500/30',
  'api-design': 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30',
  code: 'bg-amber-500/10 text-amber-500 border-amber-500/30',
}

function containsActive(ch: Chapter, activeId: string | null): boolean {
  if (!activeId) return false
  if (ch.id === activeId) return true
  return (ch.children ?? []).some((child) => containsActive(child, activeId))
}

function countChapters(chapters: Chapter[]): number {
  return chapters.reduce((sum, ch) => sum + 1 + countChapters(ch.children ?? []), 0)
}

function ChapterTree({
  chapters,
  activeChapterId,
  onSelect,
  depth = 0,
}: {
  chapters: Chapter[]
  activeChapterId: string | null
  onSelect: (ch: Chapter) => void
  depth?: number
}) {
  return (
    <div className="space-y-0.5">
      {chapters.map(ch => (
        <div key={ch.id}>
          <button
            onClick={() => onSelect(ch)}
            className={`w-full text-left flex items-center gap-2 px-3 py-2 rounded-md text-sm transition-colors ${
              activeChapterId === ch.id
                ? 'bg-primary/10 text-primary font-medium'
                : 'text-muted-foreground hover:bg-accent hover:text-foreground'
            }`}
            style={{ paddingLeft: `${12 + depth * 16}px` }}
          >
            <ChevronRight className={`h-3.5 w-3.5 shrink-0 ${ch.children && ch.children.length > 0 ? '' : 'opacity-0'}`} />
            <span className="truncate flex-1">{ch.title}</span>
            {(ch.linkedBlogSlug || ch.linkedSnippetSlug) && (
              <LinkIcon className="h-3 w-3 shrink-0 text-muted-foreground/70" aria-label="Linked content" />
            )}
            {Object.hasOwn(chapterTypeLabels, ch.chapterType) && (
              <Badge variant="outline" className={`text-[9px] px-1 py-0 ${chapterTypeColors[ch.chapterType] || ''}`}>
                {chapterTypeLabels[ch.chapterType]}
              </Badge>
            )}
          </button>
          {ch.children && ch.children.length > 0 && containsActive(ch, activeChapterId) && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="overflow-hidden"
            >
              <ChapterTree chapters={ch.children} activeChapterId={activeChapterId} onSelect={onSelect} depth={depth + 1} />
            </motion.div>
          )}
        </div>
      ))}
    </div>
  )
}

export default function CourseDetailPage() {
  const params = useParams()
  const settings = useAppSettings()
  const [course, setCourse] = useState<Course | null>(null)
  const [activeChapter, setActiveChapter] = useState<Chapter | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [sidebarOpen, setSidebarOpen] = useState(false)

  // Feature #17: per-slug caches for linked content. Fetching the whole
  // blogs/snippets catalog (every body) to resolve one chapter link was
  // the heaviest download on the course page; ?slug= returns just it.
  const [blogsCache, setBlogsCache] = useState<Record<string, LinkedBlog | null>>({})
  const [snippetsCache, setSnippetsCache] = useState<Record<string, LinkedSnippet | null>>({})

  useEffect(() => {
    setLoading(true); setLoadError(false)
    fetch(`/api/courses?slug=${encodeURIComponent(params.slug as string)}`)
      .then(async r => {
        if (r.status === 404) return null
        if (!r.ok) throw new Error(String(r.status))
        return r.json()
      })
      .then((found: (Course & { chapters?: Chapter[] }) | null) => {
        if (found && found.id) {
          // Build tree from flat list
          const chapters = found.chapters || []
          const map = new Map<string, Chapter>()
          const roots: Chapter[] = []
          chapters.forEach((ch: Chapter) => { map.set(ch.id, { ...ch, children: [] }) })
          chapters.forEach((ch: Chapter) => {
            const node = map.get(ch.id)!
            if (ch.parentId && map.has(ch.parentId)) {
              map.get(ch.parentId)!.children!.push(node)
            } else {
              roots.push(node)
            }
          })
          const sorted = roots.sort((a, b) => a.order - b.order)
          setCourse({ ...found, chapters: sorted })
          if (sorted.length > 0) setActiveChapter(sorted[0])
        } else {
          const sample = findSampleCourse(String(params.slug))
          if (sample) {
            setCourse(sample as Course)
            if (sample.chapters.length > 0) setActiveChapter(sample.chapters[0] as Chapter)
          }
        }
        setLoading(false)
      })
      .catch(() => {
        const sample = findSampleCourse(String(params.slug))
        if (sample) {
          setCourse(sample as Course)
          if (sample.chapters.length > 0) setActiveChapter(sample.chapters[0] as Chapter)
        } else setLoadError(true)
        setLoading(false)
      })
  }, [params.slug, reloadKey])

  const ensureLinkedLoaded = useCallback(async (kind: 'blogs' | 'snippets', slug: string) => {
    const cache = kind === 'blogs' ? blogsCache : snippetsCache
    if (slug in cache) return
    let value: LinkedBlog | LinkedSnippet | null = null
    try {
      const res = await fetch(`/api/${kind}?slug=${encodeURIComponent(slug)}`)
      if (res.ok) {
        const data = await res.json()
        if (data && typeof data === 'object' && data.slug === slug) value = data
      }
    } catch { /* non-fatal: renders the not-found note */ }
    if (kind === 'blogs') setBlogsCache((prev) => ({ ...prev, [slug]: value as LinkedBlog | null }))
    else setSnippetsCache((prev) => ({ ...prev, [slug]: value as LinkedSnippet | null }))
  }, [blogsCache, snippetsCache])

  useEffect(() => {
    if (!activeChapter) return
    if (activeChapter.linkedBlogSlug) void ensureLinkedLoaded('blogs', activeChapter.linkedBlogSlug)
    if (activeChapter.linkedSnippetSlug) void ensureLinkedLoaded('snippets', activeChapter.linkedSnippetSlug)
  }, [activeChapter, ensureLinkedLoaded])

  const linkedBlog = activeChapter?.linkedBlogSlug
    ? blogsCache[activeChapter.linkedBlogSlug] ?? null
    : null
  const linkedBlogLoaded = !activeChapter?.linkedBlogSlug || activeChapter.linkedBlogSlug in blogsCache
  const linkedSnippet = activeChapter?.linkedSnippetSlug
    ? snippetsCache[activeChapter.linkedSnippetSlug] ?? null
    : null
  const linkedSnippetLoaded = !activeChapter?.linkedSnippetSlug || activeChapter.linkedSnippetSlug in snippetsCache

  // The effective title for the active chapter (title override wins, then linked title, then chapter title)
  const resolvedChapterTitle = activeChapter
    ? (activeChapter.titleOverride?.trim()
        || linkedBlog?.title
        || linkedSnippet?.title
        || activeChapter.title)
    : ''

  useEffect(() => {
    if (!settings.loading && settings.showSampleContent === false && course?.isSample) {
      setCourse(null)
      setActiveChapter(null)
    }
  }, [settings.loading, settings.showSampleContent, course?.isSample])

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main id="main-content" className="flex-1 px-4 pb-10 pt-20">
          <div className="mx-auto max-w-6xl space-y-4">
            <div className="h-8 w-2/3 rounded bg-muted animate-pulse" />
            <div className="h-4 w-1/3 rounded bg-muted animate-pulse" />
          </div>
        </main>
      </div>
    )
  }

  if (!course) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main id="main-content" className="flex-1 px-4 pb-10 pt-20 text-center">
          {loadError ? (
            <div role="alert">
              <p className="text-muted-foreground">Couldn&apos;t load this course. Check your connection and try again.</p>
              <button onClick={() => setReloadKey(k => k + 1)} className="mt-2 inline-flex min-h-11 items-center px-4 text-sm font-medium text-primary hover:underline">Retry</button>
            </div>
          ) : (
          <p className="text-muted-foreground mb-4">Course not found</p>
          )}
          <Button asChild variant="outline"><Link href="/courses" className="gap-2"><ArrowLeft className="h-4 w-4" />Back to Courses</Link></Button>
        </main>
        <Footer />
      </div>
    )
  }

  // Flatten all chapters for counting
  const allChapters = course.chapters

  // Render content based on link state
  const renderChapterContent = () => {
    if (!activeChapter) return null

    // Linked blog → render blog content (markdown)
    if (activeChapter.linkedBlogSlug) {
      if (!linkedBlogLoaded) {
        return <p className="text-muted-foreground text-sm">Loading linked blog…</p>
      }
      if (!linkedBlog) {
        return (
          <div className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
            Linked blog &quot;{activeChapter.linkedBlogSlug}&quot; could not be found or is not published.
          </div>
        )
      }
      return (
        <motion.article
          className="prose prose-neutral dark:prose-invert max-w-none
            prose-headings:font-semibold prose-headings:tracking-tight
            prose-p:leading-relaxed prose-a:text-primary prose-a:no-underline hover:prose-a:underline
            prose-code:text-sm prose-code:bg-muted prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded
            prose-pre:bg-transparent prose-pre:p-0
            prose-img:rounded-xl"
        >
          {linkedBlog.excerpt && (
            <p className="lead text-muted-foreground">{linkedBlog.excerpt}</p>
          )}
          <ContentRenderer content={linkedBlog.content || ''} />
        </motion.article>
      )
    }

    // Linked snippet → render snippet content as code
    if (activeChapter.linkedSnippetSlug) {
      if (!linkedSnippetLoaded) {
        return <p className="text-muted-foreground text-sm">Loading linked snippet…</p>
      }
      if (!linkedSnippet) {
        return (
          <div className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
            Linked snippet &quot;{activeChapter.linkedSnippetSlug}&quot; could not be found or is not published.
          </div>
        )
      }
      return (
        <div className="space-y-3">
          {linkedSnippet.description && (
            <p className="text-muted-foreground text-sm">{linkedSnippet.description}</p>
          )}
          <ThemedCodeBlock language={linkedSnippet.language || 'text'}>
            {linkedSnippet.content || ''}
          </ThemedCodeBlock>
        </div>
      )
    }

    // Default: manual content (markdown)
    return (
      <motion.article
        className="prose prose-neutral dark:prose-invert max-w-none
          prose-headings:font-semibold prose-headings:tracking-tight
          prose-p:leading-relaxed prose-a:text-primary prose-a:no-underline hover:prose-a:underline
          prose-code:text-sm prose-code:bg-muted prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded
          prose-pre:bg-transparent prose-pre:p-0
          prose-img:rounded-xl"
      >
        <ContentRenderer content={activeChapter.content} />
      </motion.article>
    )
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 pt-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          {/* Course Header */}
          <motion.div
            className="mb-6"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <Button variant="ghost" size="sm" className="mb-2 -ml-2 gap-1.5 text-muted-foreground hover:text-foreground" asChild>
              <Link href="/courses"><ArrowLeft className="h-4 w-4" />Back to Courses</Link>
            </Button>
            <Breadcrumbs items={[{ label: 'Courses', href: '/courses' }, { label: course.title }]} />
            <RecentViewTracker kind="course" slug={course.slug} title={course.title} note={course.description} />
            <div className="flex items-start justify-between">
              <div>
                <h1 className="text-3xl font-bold tracking-tight">{course.title}</h1>
                {course.isSample && <p className="mt-2"><SampleBadge /></p>}
                {course.description && (
                  <p className="mt-1 text-muted-foreground">{course.description}</p>
                )}
              </div>
              <Badge className="gap-1 shrink-0 ml-4">
                <GraduationCap className="h-3 w-3" />
                {countChapters(allChapters)} chapters
              </Badge>
            </div>
          </motion.div>
          {/* Embeds */}
          {course.embeds && <EmbedList urls={course.embeds} />}
          {/* Content */}
          <div className="flex gap-6 pb-12">
            {/* Sidebar */}
            <motion.aside
              className="hidden w-64 shrink-0 lg:block"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2 }}
            >
              <div className="sticky top-24 rounded-xl border bg-card p-3">
                <ScrollArea className="h-[calc(100dvh-140px)]">
                  <ChapterTree
                    chapters={allChapters}
                    activeChapterId={activeChapter?.id || null}
                    onSelect={ch => setActiveChapter(ch)}
                  />
                </ScrollArea>
              </div>
            </motion.aside>

            {/* Main Content */}
            <motion.div
              className="flex-1 min-w-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 }}
            >
              {/* Mobile chapter selector */}
              <div className="mb-4 lg:hidden">
                <Button variant="outline" size="sm" onClick={() => setSidebarOpen(!sidebarOpen)} className="w-full justify-between">
                  <span className="truncate">{activeChapter?.title || 'Select chapter'}</span>
                  <ChevronDown className="h-4 w-4 shrink-0" />
                </Button>
                <AnimatePresence>
                  {sidebarOpen && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="mt-2 rounded-xl border bg-card p-3 max-h-64 overflow-y-auto">
                        <ChapterTree
                          chapters={allChapters}
                          activeChapterId={activeChapter?.id || null}
                          onSelect={ch => { setActiveChapter(ch); setSidebarOpen(false) }}
                        />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Chapter Content */}
              {activeChapter ? (
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeChapter.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.25 }}
                  >
                    <div className="flex items-center gap-2 mb-4 flex-wrap">
                      <h2 className="text-xl font-bold">{resolvedChapterTitle}</h2>
                      {/* Linked-from badge */}
                      {activeChapter.linkedBlogSlug && (
                        <Badge variant="secondary" className="gap-1">
                          <FileText className="h-3 w-3" />
                          Linked from Blog
                        </Badge>
                      )}
                      {activeChapter.linkedSnippetSlug && (
                        <Badge variant="secondary" className="gap-1">
                          <Code2 className="h-3 w-3" />
                          Linked from Snippet
                        </Badge>
                      )}
                      {Object.hasOwn(chapterTypeLabels, activeChapter.chapterType) && (
                        <Badge variant="outline" className={chapterTypeColors[activeChapter.chapterType] || ''}>
                          {chapterTypeLabels[activeChapter.chapterType]}
                        </Badge>
                      )}
                    </div>
                    {renderChapterContent()}
                  </motion.div>
                </AnimatePresence>
              ) : (
                <div className="border-y border-dashed border-border px-4 py-12 text-center">
                  <BookOpen className="h-8 w-8 text-muted-foreground/30 mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">Select a chapter from the sidebar to start reading.</p>
                </div>
              )}

              {/* Courses previously had no discussion thread, unlike blogs
                  and projects. Keyed by course slug, not chapter, so one
                  conversation covers the whole course. */}
              {course && <CommentSection entityType="course" entityId={course.slug} />}
            </motion.div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  )
}
