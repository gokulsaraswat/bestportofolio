'use client'

import { useState, useEffect, useRef, useMemo } from 'react'
import { useParams } from 'next/navigation'
import { motion } from 'framer-motion'
import Link from 'next/link'
import { ContentRenderer } from '@/components/content/content-renderer'
import { ArrowLeft, Calendar, Tag, Play, Music, MessageCircle, Share2, FileText, ExternalLink, Link2, Clock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Navbar, Footer } from '@/components/site/navbar'
import { CommentSection } from '@/components/site/comment-section'
import { useToast } from '@/hooks/use-toast'
import { format } from 'date-fns'
import { EmbedList, EmbedRenderer } from "@/components/embed-renderer"
import { safeHref, safeMediaSrc } from "@/lib/safe-url"
import { ReadingProgress } from '@/components/site/reading-progress'
import { Breadcrumbs } from '@/components/site/breadcrumbs'
import { TableOfContents } from '@/components/site/table-of-contents'
import { ShareButtons } from '@/components/site/share-buttons'
import { RelatedContent } from "@/components/site/related-content"
import { estimateReadingTime } from "@/lib/reading-time"
import { ViewCounter } from "@/components/site/view-counter"
import { ListenButton } from '@/components/site/listen-button'
import { SaveButton } from '@/components/site/save-button'
import { RecentViewTracker } from '@/components/site/recently-viewed'
import { useAppSettings } from '@/hooks/use-app-settings'
import { findSampleBlog } from '@/lib/sample-content'
import { SampleBadge } from '@/components/site/cards'


const typeIcons: Record<string, React.ElementType> = {
  youtube: Play, spotify: Music, tweet: MessageCircle, article: FileText,
}

interface ResourceLink {
  label: string
  url: string
  description: string
}

interface Blog {
  id: string; title: string; slug: string; excerpt: string; content: string
  coverImage: string; tags: string; type: string; embedUrl: string; embeds: string
  behindTheScenes: string; published: boolean; createdAt: string
  resourceLinks: string; isSample?: boolean
}

function parseResourceLinks(raw: string): ResourceLink[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) {
      return parsed
        .filter((x) => x && typeof x === 'object')
        .map((x) => ({
          label: typeof x.label === 'string' ? x.label : '',
          url: typeof x.url === 'string' ? x.url : '',
          description: typeof x.description === 'string' ? x.description : '',
        }))
        .filter((x) => x.url || x.label)
    }
  } catch {
    /* ignore */
  }
  return []
}

function ResourcesSection({ links }: { links: ResourceLink[] }) {
  if (links.length === 0) return null
  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.4 }}
      className="mt-8"
      aria-labelledby="resources-heading"
    >
      <div className="flex items-center gap-2 mb-3">
        <Link2 className="h-4 w-4 text-primary" />
        <h2 id="resources-heading" className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Resources
        </h2>
        <Badge variant="secondary" className="text-[10px]">{links.length}</Badge>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {links.map((link, i) => {
          const href = link.url || '#'
          const label = link.label || link.url || 'Resource'
          return (
            <Card
              key={`${i}-${href}`}
              className="overflow-hidden rounded-none border-x-0 border-t-0 border-b border-border/60 bg-transparent shadow-none transition-colors hover:border-primary/40"
            >
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                aria-label={`${label} (opens in new tab)`}
              >
                <CardContent className="p-4 flex flex-col gap-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-medium text-foreground leading-snug line-clamp-2">
                      {label}
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-0.5" />
                  </div>
                  {link.description && (
                    <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">
                      {link.description}
                    </p>
                  )}
                  {link.url && (
                    <span className="text-[11px] font-mono text-muted-foreground/70 truncate">
                      {link.url.replace(/^https?:\/\//, '').replace(/\/$/, '')}
                    </span>
                  )}
                </CardContent>
              </a>
            </Card>
          )
        })}
      </div>
    </motion.section>
  )
}

export default function BlogDetailPage() {
  const params = useParams()
  const settings = useAppSettings()
  const { toast } = useToast()
  const [blog, setBlog] = useState<Blog | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const contentRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setLoading(true); setLoadError(false)
    fetch(`/api/blogs?slug=${encodeURIComponent(String(params.slug))}`)
      .then(async r => {
        if (r.status === 404) return null
        if (!r.ok) throw new Error(String(r.status))
        return (await r.json()) as Blog
      })
      .then(found => {
        if (found && found.slug) setBlog(found)
        else {
          const sample = findSampleBlog(String(params.slug))
          if (sample) setBlog(sample)
        }
        setLoading(false)
      })
      .catch(() => {
        const sample = findSampleBlog(String(params.slug))
        if (sample) setBlog(sample)
        else setLoadError(true)
        setLoading(false)
      })
  }, [params.slug, reloadKey])

  useEffect(() => {
    if (!settings.loading && settings.showSampleContent === false && blog?.isSample) setBlog(null)
  }, [settings.loading, settings.showSampleContent, blog?.isSample])

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      toast({ title: 'Link copied!' })
    } catch {
      toast({ title: 'Could not copy link', variant: 'destructive' })
    }
  }

  const resourceLinks = useMemo(
    () => (blog ? parseResourceLinks(blog.resourceLinks) : []),
    [blog],
  )

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main id="main-content" className="flex-1 px-4 pb-10 pt-20">
          <div className="mx-auto max-w-3xl space-y-4">
            <div className="h-8 w-2/3 rounded bg-muted animate-pulse" />
            <div className="h-4 w-1/3 rounded bg-muted animate-pulse" />
            <div className="h-64 w-full rounded-xl bg-muted animate-pulse mt-6" />
          </div>
        </main>
      </div>
    )
  }

  if (!blog) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main id="main-content" className="flex-1 px-4 pb-10 pt-20 text-center">
          {loadError ? (
            <div role="alert">
              <p className="text-muted-foreground">Couldn&apos;t load this post. Check your connection and try again.</p>
              <button onClick={() => setReloadKey(k => k + 1)} className="mt-2 inline-flex min-h-11 items-center px-4 text-sm font-medium text-primary hover:underline">Retry</button>
            </div>
          ) : (
          <p className="text-muted-foreground mb-4">Post not found</p>
          )}
          <Button asChild variant="outline"><Link href="/blog" className="gap-2"><ArrowLeft className="h-4 w-4" />Back to Blog</Link></Button>
        </main>
        <Footer />
      </div>
    )
  }

  const TypeIcon = (Object.hasOwn(typeIcons, blog.type) ? typeIcons[blog.type] : undefined) || FileText

  return (
    <div className="min-h-screen flex flex-col">
      <ReadingProgress />
      <Navbar />
      <main id="main-content" className="flex-1 px-4 pb-10 pt-20">
        <div className="mx-auto max-w-5xl lg:grid lg:grid-cols-[1fr_200px] lg:gap-8">
        <motion.article
          ref={contentRef}
          className="max-w-3xl mx-auto lg:max-w-none"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          {/* Back + Breadcrumbs */}
          <Button variant="ghost" size="sm" className="mb-3 -ml-2 gap-1.5 text-muted-foreground hover:text-foreground" asChild>
            <Link href="/blog"><ArrowLeft className="h-4 w-4" />Back to Blog</Link>
          </Button>
          <Breadcrumbs items={[{ label: 'Blog', href: '/blog' }, { label: blog.title }]} />

          {/* Header */}
          <motion.header
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mb-8"
          >
            <div className="flex items-center gap-2 mb-3">
              <Badge variant="outline" className="gap-1 text-xs">
                <TypeIcon className="h-3 w-3" />
                {blog.type}
              </Badge>
              <span className="text-sm text-muted-foreground flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" />
                {format(new Date(blog.createdAt), "MMMM d, yyyy")}</span>
              <span className="text-sm text-muted-foreground flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" />
                {estimateReadingTime(blog.content)} min read
              </span>
              <ViewCounter id={`blog:${blog.slug}`} />
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight">{blog.title}</h1>
            {blog.isSample && <p className="mt-2"><SampleBadge /></p>}
            {blog.excerpt && (
              <p className="mt-3 text-lg text-muted-foreground">{blog.excerpt}</p>
            )}
            <div className="mt-5 flex flex-wrap items-center gap-2 border-y border-border/60 py-3">
              <ListenButton title={blog.title} content={blog.content || blog.excerpt} />
              <SaveButton kind="blog" slug={blog.slug} title={blog.title} note={blog.excerpt} variant="inline" />
              <RecentViewTracker kind="blog" slug={blog.slug} title={blog.title} note={blog.excerpt} />
            </div>
            {blog.tags && (
              <div className="flex flex-wrap gap-1.5 mt-4">
                {blog.tags.split(',').filter(Boolean).map(tag => (
                  <Badge key={tag} variant="secondary" className="text-xs gap-1">
                    <Tag className="h-3 w-3" />{tag.trim()}
                  </Badge>
                ))}
              </div>
            )}
          </motion.header>

          {/* Cover Image */}
          {safeMediaSrc(blog.coverImage) && (
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.2 }}
              className="mb-8 aspect-video rounded-xl overflow-hidden bg-muted"
            >
              <img src={safeMediaSrc(blog.coverImage)!} alt={blog.title} className="h-full w-full object-cover" fetchPriority="high" decoding="async" />
            </motion.div>
          )}

          {/* Embed (YouTube/Spotify/Tweet) */}
          {(blog.type === 'youtube' || blog.type === 'spotify' || blog.type === 'tweet') && blog.embedUrl && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 }}
              className="mb-8"
            >
              {/* Host-validated embed (was raw iframe src = stored embedUrl,
                  so a javascript:/foreign URL framed in this origin). */}
              {(blog.type === 'youtube' || blog.type === 'spotify') && (
                <EmbedRenderer url={blog.embedUrl} title={blog.title} className="" />
              )}
              {blog.type === 'tweet' && (
                <div className="border-y border-border py-4">
                  <blockquote className="text-sm">{blog.content || blog.excerpt}</blockquote>
                  {safeHref(blog.embedUrl) && (
                    <a href={safeHref(blog.embedUrl)!} target="_blank" rel="noreferrer" className="mt-2 inline-flex min-h-11 items-center text-sm text-primary hover:underline">
                      View on X.com
                    </a>
                  )}
                </div>
              )}
            </motion.div>
          )}

          {/* Content (markdown) */}
          {blog.content && blog.type !== 'tweet' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 }}
              className="prose prose-neutral dark:prose-invert max-w-none
                prose-headings:font-semibold prose-headings:tracking-tight
                prose-p:leading-relaxed prose-a:text-primary prose-a:no-underline hover:prose-a:underline
                prose-code:text-sm prose-code:bg-muted prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded
                prose-pre:bg-transparent prose-pre:p-0
                prose-img:rounded-xl
                mb-8"
            >
              <ContentRenderer content={blog.content} />
            </motion.div>
          )}

          {/* Behind the Scenes */}
          {blog.behindTheScenes && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="mt-8 border-y border-dashed border-border py-6"
            >
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">Behind the Scenes</h3>
              <div className="prose prose-sm prose-neutral dark:prose-invert max-w-none">
                <ContentRenderer content={blog.behindTheScenes} />
              </div>
            </motion.div>
          )}
                    {/* Embeds */}
          {blog.embeds && <EmbedList urls={blog.embeds} />}

          {/* Feature #16 Part A: Resource Links */}
          <ResourcesSection links={resourceLinks} />

          {/* Related Content */}
          <RelatedContent
            entityType="blog"
            currentSlug={blog.slug}
            currentTags={blog.tags ? blog.tags.split(',').filter(Boolean).map(t => t.trim()) : []}
          />

          {/* Share */}
          <div className="mt-8 flex items-center justify-between border-t pt-6">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/blog" className="gap-1.5"><ArrowLeft className="h-4 w-4" />All Posts</Link>
            </Button>
            <ShareButtons />
          </div>

          {/* Comments */}
          <CommentSection entityType="blog" entityId={blog.slug} />
        </motion.article>
        <TableOfContents containerRef={contentRef} />
        </div>
      </main>
      <Footer />
    </div>
  )
}