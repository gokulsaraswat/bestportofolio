'use client'

import { useState, useEffect, useRef, useMemo } from 'react'
import { useParams } from 'next/navigation'
import { motion, useReducedMotion } from 'framer-motion'
import Link from 'next/link'
import { ContentRenderer } from '@/components/content/content-renderer'
import { ThemedCodeBlock } from '@/components/site/themed-code-block'
import { CommentSection } from '@/components/site/comment-section'
import {
  ArrowLeft, ExternalLink, Github, Download, Calendar,
  User, FolderGit2, Code2, Database, FileText, Terminal,
  BarChart3, Shield, Eye, BookOpen, Network, ZoomIn,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Navbar, Footer } from '@/components/site/navbar'
import { format } from 'date-fns'
import { EmbedList } from "@/components/embed-renderer"
import { safeEmbedUrl, safeHref, safeMediaSrc } from "@/lib/safe-url"
import { ContributorsDisplay } from "@/components/contributors-input"
import { ReadingProgress } from '@/components/site/reading-progress'
import { Breadcrumbs } from '@/components/site/breadcrumbs'
import { TableOfContents } from '@/components/site/table-of-contents'
import { ShareButtons } from '@/components/site/share-buttons'
import { RelatedContent } from '@/components/site/related-content'
import { ImageGallery, ImageLightbox } from '@/components/site/image-lightbox'
import { ViewCounter } from '@/components/site/view-counter'
import { RecentViewTracker } from '@/components/site/recently-viewed'
import { useAppSettings } from '@/hooks/use-app-settings'
import { findSampleProject } from '@/lib/sample-content'
import { findGateProject } from '@/lib/gate-project'
import { SampleBadge } from '@/components/site/cards'

interface Project {
  id: string; title: string; slug: string; description: string
  shortDesc: string; banner: string; website: string; downloadLink: string
  repository: string; stack: string; screenshots: string; role: string
  process: string; results: string; architectureDiagramUrl: string
  dbSchemaUrl: string; adrContent: string; cicdSnippet: string
  iacSnippet: string; observabilityUrl: string; testCoverageUrl: string
  performanceMetrics: string; securityImplementation: string
  swaggerUrl: string; terminalSessionUrl: string; behindTheScenes: string
  videoUrl: string
  featured: boolean; createdAt: string
  embeds: string; contributors: string; showTeam: boolean
  architectureDiagrams: string; isSample?: boolean; writer?: string; tags?: string
}

type DiagramType = 'hld' | 'lld' | 'dfd' | 'sequence' | 'erd' | 'other'

interface DiagramEntry {
  title: string
  url: string
  description: string
  type: DiagramType
}

const DIAGRAM_TYPE_META: Record<DiagramType, { label: string; badgeClass: string }> = {
  hld: { label: 'HLD', badgeClass: 'bg-violet-500/15 text-violet-600 dark:text-violet-300 border-violet-500/30' },
  lld: { label: 'LLD', badgeClass: 'bg-blue-500/15 text-blue-600 dark:text-blue-300 border-blue-500/30' },
  dfd: { label: 'DFD', badgeClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30' },
  sequence: { label: 'Sequence', badgeClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30' },
  erd: { label: 'ERD', badgeClass: 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/30' },
  other: { label: 'Other', badgeClass: 'bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/30' },
}

function parseArchitectureDiagrams(raw: string | undefined | null): DiagramEntry[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    const knownTypes: DiagramType[] = ['hld', 'lld', 'dfd', 'sequence', 'erd', 'other']
    return parsed
      .filter((d) => d && typeof d === 'object' && (d.url || d.title))
      .map((d) => ({
        title: typeof d.title === 'string' ? d.title : '',
        url: typeof d.url === 'string' ? d.url : '',
        description: typeof d.description === 'string' ? d.description : '',
        type: (knownTypes.includes(d.type) ? d.type : 'other') as DiagramType,
      }))
  } catch {
    return []
  }
}

function isImageUrl(url: string): boolean {
  return /\.(png|jpe?g|gif|webp|avif)(\?.*)?$/i.test(url)
}

function isSvgUrl(url: string): boolean {
  return /\.svg(\?.*)?$/i.test(url)
}

function CodeBlock({ title, code, language }: { title: string; code: string; language?: string }) {
  if (!code) return null
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Code2 className="h-4 w-4 text-primary" />
            {title}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <ThemedCodeBlock language={language || 'yaml'}>{code}</ThemedCodeBlock>
        </CardContent>
      </Card>
    </motion.div>
  )
}

function ImageBlock({ title, url }: { title: string; url: string }) {
  const src = safeMediaSrc(url)
  if (!src) return null
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Eye className="h-4 w-4 text-primary" />
            {title}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-2">
          <img src={src} alt={title} className="w-full rounded-lg" loading="lazy" />
        </CardContent>
      </Card>
    </motion.div>
  )
}

function MarkdownBlock({ title, content, icon: Icon }: { title: string; content: string; icon?: React.ElementType }) {
  if (!content) return null
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            {Icon && <Icon className="h-4 w-4 text-primary" />}
            {title}
          </CardTitle>
        </CardHeader>
        <CardContent className="prose prose-sm prose-neutral dark:prose-invert max-w-none">
          <ContentRenderer content={content} />
        </CardContent>
      </Card>
    </motion.div>
  )
}

/* -------------------------------------------------------------------------- */
/*  Architecture Diagrams Gallery                                              */
/* -------------------------------------------------------------------------- */

function ArchitectureDiagramsGallery({ diagrams }: { diagrams: DiagramEntry[] }) {
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [lightboxIndex, setLightboxIndex] = useState(0)

  // Build the list of lightboxable images (raster images only). SVG + embed URLs
  // are not lightboxable via the existing ImageLightbox component (which uses <img>).
  const lightboxImages = useMemo(
    () => diagrams.filter((d) => d.url && safeMediaSrc(d.url) && (isImageUrl(d.url) || isSvgUrl(d.url))).map((d) => safeMediaSrc(d.url)!),
    [diagrams]
  )

  const openLightbox = (url: string) => {
    const idx = lightboxImages.indexOf(url)
    if (idx >= 0) {
      setLightboxIndex(idx)
      setLightboxOpen(true)
    }
  }

  if (diagrams.length === 0) return null

  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.08 },
    },
  }
  const itemVariants = {
    hidden: { opacity: 0, y: 16 },
    show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' as const } },
  }

  return (
    <motion.div
      className="space-y-4"
      variants={containerVariants}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.1 }}
    >
      <div className="flex items-center gap-2">
        <Network className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-semibold tracking-tight">Architecture Diagrams</h3>
        <Badge variant="secondary" className="text-[10px]">{diagrams.length}</Badge>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {diagrams.map((d, i) => {
          const meta = DIAGRAM_TYPE_META[d.type] ?? DIAGRAM_TYPE_META.other
          const hasImg = d.url && safeMediaSrc(d.url) && (isImageUrl(d.url) || isSvgUrl(d.url))
          const isSvg = d.url && isSvgUrl(d.url)
          return (
            <motion.div key={`${d.url}-${i}`} variants={itemVariants}>
              <Card className="overflow-hidden h-full flex flex-col">
                <CardHeader className="pb-2 flex flex-row items-start justify-between gap-2 space-y-0">
                  <CardTitle className="text-sm flex items-center gap-2 leading-tight">
                    <span className="truncate">{d.title || `Diagram ${i + 1}`}</span>
                  </CardTitle>
                  <Badge variant="outline" className={`text-[10px] shrink-0 ${meta.badgeClass}`}>
                    {meta.label}
                  </Badge>
                </CardHeader>
                <CardContent className="flex-1 flex flex-col gap-3">
                  {d.url ? (
                    hasImg ? (
                      <button
                        type="button"
                        onClick={() => openLightbox(d.url)}
                        className="group relative block w-full overflow-hidden rounded-lg border bg-muted/30 aspect-video cursor-zoom-in"
                        aria-label={`Open ${d.title || 'diagram'} in lightbox`}
                      >
                        <img
                          src={safeMediaSrc(d.url)!}
                          alt={d.title || `Diagram ${i + 1}`}
                          loading="lazy"
                          className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-[1.02]"
                          draggable={false}
                        />
                        <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors duration-200 group-hover:bg-black/30">
                          <div className="rounded-full bg-white/90 p-2 opacity-0 shadow-md transition-opacity duration-200 group-hover:opacity-100">
                            <ZoomIn className="h-4 w-4 text-foreground" />
                          </div>
                        </div>
                        {isSvg && (
                          <Badge variant="secondary" className="absolute left-2 top-2 text-[9px] bg-background/80">SVG</Badge>
                        )}
                      </button>
                    ) : (
                      // Embed URL (Mermaid, Excalidraw, etc.) — render in an iframe.
                      <div className="overflow-hidden rounded-lg border aspect-video bg-background">
                        {safeEmbedUrl(d.url) ? (
                          <iframe
                            src={safeEmbedUrl(d.url)!}
                            title={d.title || `Diagram ${i + 1}`}
                            loading="lazy"
                            className="h-full w-full"
                            sandbox="allow-scripts allow-popups"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center px-4 text-center text-xs text-muted-foreground">
                            Diagram URL is not an https embed — open the original below.
                          </div>
                        )}
                      </div>
                    )
                  ) : (
                    <div className="flex aspect-video items-center justify-center rounded-lg border border-dashed text-xs text-muted-foreground">
                      No URL provided
                    </div>
                  )}

                  {d.description && (
                    <p className="text-xs text-muted-foreground leading-relaxed">{d.description}</p>
                  )}

                  {safeHref(d.url) && (
                    <a
                      href={safeHref(d.url)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-auto inline-flex min-h-11 items-center gap-1 text-xs text-primary hover:underline"
                    >
                      <ExternalLink className="h-3 w-3" />
                      Open original
                    </a>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          )
        })}
      </div>

      {lightboxImages.length > 0 && (
        <ImageLightbox
          key={lightboxIndex}
          images={lightboxImages}
          alt="Architecture diagram"
          initialIndex={lightboxIndex}
          isOpen={lightboxOpen}
          onClose={() => setLightboxOpen(false)}
        />
      )}
    </motion.div>
  )
}

export default function ProjectDetailPage() {
  const params = useParams()
  const settings = useAppSettings()
  const [project, setProject] = useState<Project | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [activeTab, setActiveTab] = useState('overview')
  const reduceMotion = useReducedMotion()
  const contentRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // Slug change: drop the previous project/tab and ignore a slow
    // earlier response landing after a newer one.
    let cancelled = false
    setLoading(true); setLoadError(false); setProject(null); setActiveTab('overview')
    fetch(`/api/projects?slug=${encodeURIComponent(String(params.slug))}`)
      .then(async r => {
        if (r.status === 404) return null
        if (!r.ok) throw new Error(String(r.status))
        return r.json()
      })
      .then((found: Project | null) => {
        if (cancelled) return
        if (found && found.id) setProject(found)
        else {
          const sample = findGateProject(String(params.slug)) ?? findSampleProject(String(params.slug))
          if (sample) setProject(sample as Project)
        }
        setLoading(false)
      })
      .catch(() => {
        if (cancelled) return
        const sample = findGateProject(String(params.slug)) ?? findSampleProject(String(params.slug))
        if (sample) setProject(sample as Project)
        else setLoadError(true)
        setLoading(false)
      })
    return () => { cancelled = true }
  }, [params.slug, reloadKey])

  useEffect(() => {
    if (!settings.loading && settings.showSampleContent === false && project?.isSample) setProject(null)
  }, [settings.loading, settings.showSampleContent, project?.isSample])

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main id="main-content" className="flex-1 px-4 pb-10 pt-20">
          <div className="mx-auto max-w-4xl space-y-4">
            <div className="h-8 w-2/3 rounded bg-muted animate-pulse" />
            <div className="h-64 w-full rounded-xl bg-muted animate-pulse mt-6" />
          </div>
        </main>
      </div>
    )
  }

  if (!project) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main id="main-content" className="flex-1 px-4 pb-10 pt-20 text-center">
          {loadError ? (
            <div role="alert">
              <p className="text-muted-foreground">Couldn&apos;t load this project. Check your connection and try again.</p>
              <button onClick={() => setReloadKey(k => k + 1)} className="mt-2 inline-flex min-h-11 items-center px-4 text-sm font-medium text-primary hover:underline">Retry</button>
            </div>
          ) : (
          <p className="text-muted-foreground mb-4">Project not found</p>
          )}
          <Button asChild variant="outline"><Link href="/projects" className="gap-2"><ArrowLeft className="h-4 w-4" />Back to Projects</Link></Button>
        </main>
        <Footer />
      </div>
    )
  }

  // Admin-entered JSON strings: one malformed row must not crash the page.
  const parseStringList = (raw: string | null | undefined): string[] => {
    try {
      const parsed = raw ? JSON.parse(raw) : []
      return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : []
    } catch { return [] }
  }
  const stack = [...new Set(parseStringList(project.stack))]
  const screenshots = parseStringList(project.screenshots)
  const allImages = [...new Set([project.banner, ...screenshots].map((u) => safeMediaSrc(u)).filter(Boolean) as string[])]
  const diagrams = parseArchitectureDiagrams(project.architectureDiagrams)

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'technical', label: 'Technical Deep-Dive' },
    { id: 'process', label: 'Process & Results' },
  ]

  const hasTechnical = diagrams.length > 0 ||
    project.architectureDiagramUrl || project.dbSchemaUrl || project.adrContent ||
    project.cicdSnippet || project.iacSnippet || project.observabilityUrl || project.testCoverageUrl ||
    project.performanceMetrics || project.securityImplementation || project.swaggerUrl || project.terminalSessionUrl

  return (
    <div className="min-h-screen flex flex-col">
      <ReadingProgress />
      <Navbar />
      <main id="main-content" className="flex-1 px-4 pb-10 pt-20">
        <div className="mx-auto max-w-6xl lg:grid lg:grid-cols-[1fr_200px] lg:gap-8">
        <motion.div
          ref={contentRef}
          className="mx-auto min-w-0 max-w-4xl lg:max-w-none"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          {/* Back + Breadcrumbs */}
          <Button variant="ghost" size="sm" className="mb-3 -ml-2 gap-1.5 text-muted-foreground hover:text-foreground" asChild>
            <Link href="/projects"><ArrowLeft className="h-4 w-4" />Back to Projects</Link>
          </Button>
          <Breadcrumbs items={[{ label: 'Projects', href: '/projects' }, { label: project.title }]} />

          {/* Hero */}
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="mb-8">
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight [overflow-wrap:anywhere]">{project.title}</h1>
            {project.isSample && <p className="mt-2"><SampleBadge /></p>}
            {project.shortDesc && <p className="mt-2 text-lg text-muted-foreground [overflow-wrap:anywhere]">{project.shortDesc}</p>}
            <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
              <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white ${/\boffice\b|\bwork\b|\bcompany\b/i.test(project.role || '') ? 'bg-indigo-600' : 'bg-emerald-600'}`}>
                {/\boffice\b|\bwork\b|\bcompany\b/i.test(project.role || '') ? 'Office' : 'Personal'}
              </span>
              {project.role && <span className="font-medium text-primary">{project.role}</span>}
            </p>
            {project.writer && (
              <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
                <span className="grid h-5 w-5 place-items-center rounded-full bg-primary/15 text-[10px] font-bold text-primary" aria-hidden="true">{[...project.writer.trim()][0]?.toUpperCase()}</span>
                <span>Written by <span className="font-medium text-foreground/85">{project.writer}</span></span>
              </p>
            )}
            {project.tags && (
              <div className="filter-row mt-2 flex gap-1 overflow-x-auto whitespace-nowrap pb-0.5" aria-label="Tags">
                {[...new Set(project.tags.split(',').map((t) => t.trim()).filter(Boolean))].map((tag) => (
                  <span key={tag} className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">#{tag}</span>
                ))}
              </div>
            )}
            <div className="mt-2"><ViewCounter id={`project:${project.slug}`} label="views" /></div>
            <RecentViewTracker kind="project" slug={project.slug} title={project.title} note={project.shortDesc} />
            <div className="filter-row mt-3 flex gap-1.5 overflow-x-auto pb-1" aria-label="Tech stack">
              {stack.map(s => (
                <span key={s} className="shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">{s}</span>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 mt-4">
              {safeHref(project.website) && (
                <Button size="sm" asChild><a href={safeHref(project.website)!} target="_blank" rel="noreferrer" className="gap-1.5"><ExternalLink className="h-3.5 w-3.5" />Live</a></Button>
              )}
              {/* Hide a Demo link that points at this very page (built-in
                  GATE entry): on the card it opens the detail, here it
                  was a dead self-link. */}
              {safeHref(project.downloadLink) && safeHref(project.downloadLink) !== `/projects/${project.slug}` && (
                <Button size="sm" variant="outline" asChild><a href={safeHref(project.downloadLink)!} {...(project.downloadLink.startsWith('/') ? {} : { target: '_blank', rel: 'noreferrer' })} className="gap-1.5"><Download className="h-3.5 w-3.5" />{project.downloadLink.startsWith('/') ? 'Demo' : 'Download'}</a></Button>
              )}
              {safeHref(project.repository) && (
                <Button size="sm" variant="outline" asChild><a href={safeHref(project.repository)!} target="_blank" rel="noreferrer" className="gap-1.5"><Github className="h-3.5 w-3.5" />Source</a></Button>
              )}
            </div>
          </motion.div>

          {/* Media — swipeable rail: video first, then photos/GIFs
              (admin banner + screenshots, replaceable in admin) */}
          {(safeMediaSrc(project.videoUrl) || allImages.length > 0) && (
            <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.15 }} className="mb-6">
              <div className="filter-row -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2" role="region" aria-label="Project media, swipe">
                {safeMediaSrc(project.videoUrl) && (
                  <div className="aspect-video w-[92%] shrink-0 snap-center overflow-hidden rounded-3xl bg-black sm:w-[80%]">
                    <video src={safeMediaSrc(project.videoUrl)!} controls autoPlay={!reduceMotion} muted loop playsInline className="h-full w-full object-contain" />
                  </div>
                )}
                {/* Rail clips never autoplay: all of them playing at
                    once (mostly off-screen) burned data/battery and
                    ignored reduced motion; controls remain. */}
                {allImages.map((src, i) => (
                  <div key={src + i} className="aspect-video w-[92%] shrink-0 snap-center overflow-hidden rounded-3xl bg-muted sm:w-[80%]">
                    {/\.(mp4|webm|mov)(\?|$)/i.test(src) ? (
                      <video src={src} muted loop playsInline controls preload="metadata" className="h-full w-full object-cover" aria-label={`${project.title} clip ${i + 1}`} />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element -- admin screenshot/GIF
                      <img src={src} alt={`${project.title} ${i + 1}`} loading="lazy" decoding="async" className="ken-burns h-full w-full object-cover" />
                    )}
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {/* Tabs */}
          <div className="filter-row mb-8 flex gap-1 overflow-x-auto border-b" role="tablist" aria-label="Project sections">
            {tabs.map((tab, tabIndex) => (
              <button
                key={tab.id}
                id={`project-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => {
                  const last = tabs.length - 1
                  const next = e.key === 'ArrowRight' ? (tabIndex + 1) % tabs.length
                    : e.key === 'ArrowLeft' ? (tabIndex + last) % tabs.length
                    : e.key === 'Home' ? 0 : e.key === 'End' ? last : -1
                  if (next < 0) return
                  e.preventDefault()
                  setActiveTab(tabs[next].id)
                  document.getElementById(`project-tab-${tabs[next].id}`)?.focus()
                }}
                role="tab" aria-selected={activeTab === tab.id}
                aria-controls="project-tabpanel" tabIndex={activeTab === tab.id ? 0 : -1}
                className={`min-h-11 shrink-0 whitespace-nowrap px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === tab.id
                    ? 'border-primary text-foreground'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Tab Content */}
          <div className="space-y-6 pb-8" role="tabpanel" id="project-tabpanel" aria-labelledby={`project-tab-${activeTab}`}>
            {activeTab === 'overview' && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
                <div className="prose prose-neutral dark:prose-invert max-w-none">
                  <ContentRenderer content={project.description} />
                </div>
                {!Number.isNaN(Date.parse(project.createdAt)) && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Calendar className="h-4 w-4" />
                    {format(new Date(project.createdAt), 'MMMM yyyy')}
                  </div>
                )}

                {/* Embeds */}
                {project.embeds && <EmbedList urls={project.embeds} />}

                  {/* Team / Contributors */}

                  {project.showTeam && project.contributors && (
                    <ContributorsDisplay
                      contributorsJson={project.contributors}
                      showTeam={project.showTeam}
                    />
                  )}
              </motion.div>
            )}

            {activeTab === 'technical' && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
                {!hasTechnical ? (
                  <div className="border-y border-dashed border-border px-4 py-10 text-center">
                    <Code2 className="h-8 w-8 text-muted-foreground/30 mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">No technical details added yet — architecture diagrams, CI/CD configs and DB schemas will appear here.</p>
                  </div>
                ) : (
                  <>
                    {/* New architecture diagrams gallery (preferred) */}
                    {diagrams.length > 0 && <ArchitectureDiagramsGallery diagrams={diagrams} />}

                    {/* Legacy single architecture diagram URL (backward compat) */}
                    {project.architectureDiagramUrl && diagrams.length === 0 && (
                      <ImageBlock title="Architecture Diagram" url={project.architectureDiagramUrl} />
                    )}

                    <ImageBlock title="Database Schema" url={project.dbSchemaUrl} />
                    <MarkdownBlock title="Architecture Decision Records" content={project.adrContent} icon={BookOpen} />
                    <CodeBlock title="CI/CD Pipeline" code={project.cicdSnippet} language="yaml" />
                    <CodeBlock title="Infrastructure as Code" code={project.iacSnippet} language="hcl" />
                    <ImageBlock title="Observability / Monitoring" url={project.observabilityUrl} />
                    <ImageBlock title="Test Coverage" url={project.testCoverageUrl} />
                    <MarkdownBlock title="Performance Metrics" content={project.performanceMetrics} icon={BarChart3} />
                    <MarkdownBlock title="Security Implementation" content={project.securityImplementation} icon={Shield} />
                    {safeEmbedUrl(project.swaggerUrl) && (
                      <motion.div initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
                        <Card>
                          <CardHeader className="pb-2">
                            <CardTitle className="text-sm flex items-center gap-2">
                              <FileText className="h-4 w-4 text-primary" />
                              API Documentation (Swagger)
                            </CardTitle>
                          </CardHeader>
                          <CardContent>
                            <iframe src={safeEmbedUrl(project.swaggerUrl)!} title="API documentation (Swagger)" loading="lazy" sandbox="allow-scripts allow-popups allow-forms" className="w-full rounded-lg border" style={{ minHeight: 400 }} />
                          </CardContent>
                        </Card>
                      </motion.div>
                    )}
                    {safeEmbedUrl(project.terminalSessionUrl) && (
                      <motion.div initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
                        <Card>
                          <CardHeader className="pb-2">
                            <CardTitle className="text-sm flex items-center gap-2">
                              <Terminal className="h-4 w-4 text-primary" />
                              Terminal Session
                            </CardTitle>
                          </CardHeader>
                          <CardContent>
                            <iframe src={safeEmbedUrl(project.terminalSessionUrl)!} title="Terminal session" loading="lazy" sandbox="allow-scripts allow-popups" className="w-full rounded-lg border bg-black" style={{ minHeight: 300 }} />
                          </CardContent>
                        </Card>
                      </motion.div>
                    )}
                  </>
                )}
              </motion.div>
            )}

            {activeTab === 'process' && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
                <MarkdownBlock title="My Process" content={project.process} icon={FolderGit2} />
                <MarkdownBlock title="Results & Impact" content={project.results} icon={BarChart3} />
                <MarkdownBlock title="Behind the Scenes" content={project.behindTheScenes} icon={Eye} />
              </motion.div>
            )}
          </div>
          {/* Related Content */}

          <RelatedContent
            entityType="project"
            currentSlug={project.slug}
            currentTags={stack}
          />

          {/* Share */}
          <div className="mt-8 flex items-center justify-end border-t pt-6">
            <ShareButtons />
          </div>

          {/* Comments */}
          <CommentSection entityType="project" entityId={project.slug} />
        </motion.div>
        <TableOfContents containerRef={contentRef} />
        </div>
      </main>
      <Footer />
    </div>
  )
}
