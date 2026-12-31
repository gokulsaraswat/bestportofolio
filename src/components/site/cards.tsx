'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { ExternalLink, Github, Play, Music, MessageCircle, ArrowRight, Download, X } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { format } from 'date-fns'
import { safeHref, safeMediaSrc } from '@/lib/safe-url'
import { SaveButton } from '@/components/site/save-button'
import { TechChip } from '@/components/site/stack-marquee'
import { useAppSettings } from '@/hooks/use-app-settings'
import { projectType, projectTypeLabel } from '@/lib/project-type'
import { parseYouTube, firstEmbedUrl, isVideoFile, isGif, youtubeThumb, youtubeEmbedUrl } from '@/lib/video-preview'

interface Blog {
  id: string; title: string; slug: string; excerpt: string; coverImage: string
  tags: string; type: string; embedUrl: string; published: boolean; createdAt: string
  writtenBy: string; acceptedBy: string; isSample?: boolean
}

interface Project {
  id: string; title: string; slug: string; shortDesc: string; banner: string
  website: string; repository: string; downloadLink: string; stack: string; videoUrl: string; featured: boolean; complexity?: number; createdAt: string; isSample?: boolean; role?: string
  writer?: string; tags?: string
}

interface Course {
  id: string; title: string; slug: string; description: string; banner: string; embeds?: string; _count?: { chapters: number }; isSample?: boolean
}

/** Card media: video/GIF autoplays only while on screen (scroll),
    pauses off-screen; photos get a slow ken-burns drift. Reduced
    motion: static. Admin uploads land here via cover/banner fields. */
export function AutoMedia({ src, alt, video }: { src: string; alt: string; video?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null)
  const isVideo = video || /\.(mp4|webm|mov)(\?|$)/i.test(src)
  useEffect(() => {
    const el = ref.current
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    // Touch: autoplay only near screen centre. Laptop: hover plays.
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) el.play().catch(() => {}); else el.pause()
    }, { threshold: 0.6, rootMargin: '-18% 0px -18% 0px' })
    io.observe(el)
    return () => io.disconnect()
    // src/isVideo change in place when filtering reuses the card:
    // without deps the observer stayed on the old (or no) element
    // and the new video never played/paused with visibility.
  }, [src, isVideo])
  if (isVideo) return (
    <video ref={ref} src={src} muted loop playsInline preload="metadata" aria-label={alt}
      onMouseEnter={(e) => { if (window.matchMedia('(hover: hover)').matches) e.currentTarget.play().catch(() => {}) }}
      onMouseLeave={(e) => { if (window.matchMedia('(hover: hover)').matches) e.currentTarget.pause() }}
      className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
  )
  return (
    // eslint-disable-next-line @next/next/no-img-element -- admin cover/GIF, error hides
    <img src={src} alt={alt} loading="lazy" decoding="async"
      onError={(e) => { e.currentTarget.style.display = 'none' }}
      className="ken-burns h-full w-full object-cover" />
  )
}

const typeIcons: Record<string, React.ElementType> = {
  youtube: Play, spotify: Music, tweet: MessageCircle,
}

function TypeIcon({ type }: { type: string }) {
  const Icon = (Object.hasOwn(typeIcons, type) ? typeIcons[type] : undefined) || null
  return Icon ? <Icon className="h-3.5 w-3.5" /> : null
}

export function SampleBadge() {
  const settings = useAppSettings()
  const label = typeof settings.sampleContentLabel === 'string' && settings.sampleContentLabel.trim()
    ? settings.sampleContentLabel.trim().slice(0, 24) : 'Sample'
  return (
    <span className="inline-flex shrink-0 items-center rounded-full border border-dashed border-primary/50 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-primary">
      {label}
    </span>
  )
}

export function BlogCard({ blog }: { blog: Blog }) {
  return (
    <div className="relative h-full">
    <SaveButton kind="blog" slug={blog.slug} title={blog.title} note={blog.excerpt} />
    <Link href={`/blog/${encodeURIComponent(blog.slug)}`} className="block h-full group">
    <Card className="h-full overflow-hidden rounded-none border-x-0 border-t-0 border-b border-border/60 bg-transparent shadow-none transition-colors group-hover:border-primary/40">
      {safeMediaSrc(blog.coverImage) ? (
        <div className="aspect-video overflow-hidden bg-muted">
          <AutoMedia src={safeMediaSrc(blog.coverImage)!} alt={blog.title} />
        </div>
      ) : null}
      <CardContent className="px-0 py-3">
        <div className="flex items-center gap-2 mb-1.5">
          <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-primary">
            <TypeIcon type={blog.type} />
            {blog.type}
          </span>
          {/* date-fns format() throws on an invalid date — one bad row
              must not crash the whole listing. */}
          <span className="text-xs text-muted-foreground">{Number.isNaN(Date.parse(blog.createdAt)) ? '' : format(new Date(blog.createdAt), 'MMM d, yyyy')}</span>
          {blog.isSample && <SampleBadge />}
        </div>
        <h3 className="font-semibold leading-tight mb-1.5 line-clamp-2 group-hover:text-primary transition-colors">
          {blog.title}
        </h3>
        {blog.excerpt && blog.excerpt.trim().toLowerCase() !== blog.title.trim().toLowerCase() && (
          <p className="text-sm text-muted-foreground line-clamp-2 mb-2">{blog.excerpt}</p>
        )}
        {blog.tags && (
          <div className="filter-row mb-2 flex gap-1 overflow-x-auto pb-0.5" aria-label="Tags">
            {[...new Set(blog.tags.split(',').map((t) => t.trim()).filter(Boolean))].map((tag) => (
              <span key={tag} className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">#{tag}</span>
            ))}
          </div>
        )}
        {(blog.writtenBy || blog.acceptedBy) && (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="grid h-5 w-5 place-items-center rounded-full bg-primary/15 text-[10px] font-bold text-primary" aria-hidden="true">{[...(blog.writtenBy || 'G').trim()][0]?.toUpperCase()}</span>
            {blog.writtenBy && <span className="font-medium text-foreground/85">{blog.writtenBy}</span>}
            {blog.acceptedBy && <span>· accepted by {blog.acceptedBy}</span>}
          </div>
        )}
      </CardContent>
    </Card>
    </Link>
    </div>
  )
}

export function ProjectCard({ project }: { project: Project }) {
  const router = useRouter()
  // Photo first (Ft): banner shows; GIF/video loads only on a 1s
  // press-and-hold on the media or a tap on the play chip.
  const [preview, setPreview] = useState(false)
  const [holding, setHolding] = useState(false)
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const heldRef = useRef(false)
  const previewSrc = safeMediaSrc(project.videoUrl) || (isGif(project.banner || '') ? safeMediaSrc(project.banner) : null)
  const startHold = () => {
    if (!previewSrc || preview) return
    setHolding(true)
    holdTimer.current = setTimeout(() => { heldRef.current = true; setPreview(true); setHolding(false) }, 1000)
  }
  const endHold = () => {
    setHolding(false)
    if (holdTimer.current) clearTimeout(holdTimer.current)
    holdTimer.current = null
    // Hold completed but release happened off-card: no click fires to
    // consume heldRef, so the next genuine click was swallowed.
    // The suppressing click, if any, lands immediately after release.
    if (heldRef.current) setTimeout(() => { heldRef.current = false }, 400)
  }
  useEffect(() => endHold, [])
  const stack: string[] = (() => {
    try {
      const parsed = project.stack ? JSON.parse(project.stack) : []
      return Array.isArray(parsed) ? [...new Set(parsed.filter((v): v is string => typeof v === 'string'))] : []
    } catch { return [] }
  })()

  const handleCardClick = (e: React.MouseEvent) => {
    // A completed hold just started the preview — that same release
    // must not also navigate away from it.
    if (heldRef.current) { heldRef.current = false; return }
    // Only navigate if the click was directly on the card (not on a button/link)
    const target = e.target as HTMLElement
    if (target.closest('a') || target.closest('button')) return
    router.push(`/projects/${encodeURIComponent(project.slug)}`)
  }

  return (
    <div onClick={handleCardClick} className="relative block h-full group cursor-pointer">
    <SaveButton kind="project" slug={project.slug} title={project.title} note={project.shortDesc} />
    <Card className="h-full overflow-hidden rounded-none border-x-0 border-t-0 border-b border-border/60 bg-transparent shadow-none transition-colors group-hover:border-primary/40">
      <div className="aspect-video overflow-hidden bg-muted relative select-none"
        onPointerDown={startHold} onPointerUp={endHold} onPointerLeave={endHold} onPointerCancel={endHold}
        onContextMenu={(e) => { if (previewSrc) e.preventDefault() }}>
        {preview && previewSrc ? (
          isVideoFile(previewSrc) ? (
            <video src={previewSrc} autoPlay muted loop playsInline aria-label={`${project.title} preview`}
              className="h-full w-full object-cover" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- GIF preview, admin media
            <img src={previewSrc} alt={`${project.title} preview`} className="h-full w-full object-cover" />
          )
        ) : safeMediaSrc(project.banner) && !isVideoFile(project.banner) ? (
          <AutoMedia src={safeMediaSrc(project.banner)!} alt={project.title} />
        ) : (
          <div className="flex h-full w-full items-end bg-gradient-to-br from-primary/15 via-transparent to-transparent p-5">
            <span className="font-mono text-xs uppercase tracking-widest text-primary/70">System</span>
          </div>
        )}
        <span className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white ${projectType(project.role) === 'office' ? 'bg-indigo-600/90' : 'bg-emerald-600/90'}`}>
          {projectTypeLabel(projectType(project.role))}
        </span>
        {/* right-16: clear of the 44px save-for-later overlay at right-3 */}
        {project.featured && (
          <Badge className="absolute top-3 right-16">Featured</Badge>
        )}
        {previewSrc && !preview && (
          <button type="button" aria-label={`Play ${project.title} preview (or press and hold the photo)`}
            onClick={(e) => { e.stopPropagation(); setPreview(true) }}
            onPointerDown={(e) => e.stopPropagation()}
            className="glass-mirror absolute bottom-3 right-3 grid h-11 w-11 place-items-center rounded-full text-primary transition-transform hover:scale-110 active:scale-90">
            <Play className="ml-0.5 h-4 w-4" />
          </button>
        )}
        {preview && (
          <button type="button" aria-label="Stop preview"
            onClick={(e) => { e.stopPropagation(); setPreview(false) }}
            onPointerDown={(e) => e.stopPropagation()}
            className="glass-mirror absolute bottom-3 right-3 grid h-11 w-11 place-items-center rounded-full text-foreground transition-transform hover:scale-110 active:scale-90">
            <X className="h-4 w-4" />
          </button>
        )}
        {holding && (
          <span className="absolute inset-x-0 bottom-0 h-1 origin-left bg-primary" style={{ animation: 'hold-fill 1s linear forwards' }} aria-hidden="true" />
        )}
      </div>
      <CardContent className="px-0 py-3">
        {/* Real link: the card click alone left keyboard/screen-reader
            users with no way to open the project at all. */}
        <h3 className="text-lg font-semibold mb-1.5 [overflow-wrap:anywhere] group-hover:text-primary transition-colors">
          <Link href={`/projects/${encodeURIComponent(project.slug)}`} onClick={e => e.stopPropagation()} className="rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">{project.title}</Link>
        </h3>
        <p className="text-sm text-muted-foreground line-clamp-2 mb-3">{project.shortDesc}</p>
        {project.writer && (
          <p className="mb-2 flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="grid h-5 w-5 place-items-center rounded-full bg-primary/15 text-[10px] font-bold text-primary" aria-hidden="true">{[...project.writer.trim()][0]?.toUpperCase()}</span>
            <span className="font-medium text-foreground/85">{project.writer}</span>
          </p>
        )}
        {project.tags && (
          <div className="filter-row mb-2 flex gap-1 overflow-x-auto whitespace-nowrap pb-0.5" aria-label="Tags">
            {[...new Set(project.tags.split(',').map((t) => t.trim()).filter(Boolean))].map((tag) => (
              <span key={tag} className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">#{tag}</span>
            ))}
          </div>
        )}
        {stack.length > 0 && (
          <div className="filter-row mb-3 flex items-center gap-1.5 overflow-x-auto pb-1" aria-label="Tech stack">
            {stack.slice(0, 6).map((name) => <TechChip key={name} name={name} />)}
            {stack.length > 6 && (
              <span className="shrink-0 text-[11px] text-muted-foreground">+{stack.length - 6}</span>
            )}
            {project.isSample && <SampleBadge />}
          </div>
        )}
        {stack.length === 0 && project.isSample && (
          <div className="mb-3"><SampleBadge /></div>
        )}
        <div className="flex flex-wrap gap-2">
          {safeHref(project.website) && (
            <a
              href={safeHref(project.website)!}
              target="_blank"
              rel="noreferrer"
              onClick={e => e.stopPropagation()}
              className="inline-flex items-center justify-center whitespace-nowrap font-medium text-xs gap-1 min-h-11 px-4 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              <ExternalLink className="h-3 w-3" />Live demo
            </a>
          )}
          {safeHref(project.downloadLink) && (
            <a
              href={safeHref(project.downloadLink)!}
              {...(project.downloadLink.startsWith('/') ? {} : { target: '_blank', rel: 'noreferrer' })}
              onClick={e => e.stopPropagation()}
              className="inline-flex items-center justify-center whitespace-nowrap font-medium text-xs gap-1 min-h-11 px-4 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              <Download className="h-3 w-3" />{project.downloadLink.startsWith('/') ? 'Demo' : 'Download'}
            </a>
          )}
          {safeHref(project.repository) && (
            <a
              href={safeHref(project.repository)!}
              target="_blank"
              rel="noreferrer"
              onClick={e => e.stopPropagation()}
              className="inline-flex items-center justify-center whitespace-nowrap font-medium text-xs gap-1 min-h-11 px-4 rounded-full border border-input bg-background hover:bg-accent transition-colors"
            >
              <Github className="h-3 w-3" />Code
            </a>
          )}
        </div>
      </CardContent>
    </Card>
    </div>
  )
}

export function CourseCard({ course }: { course: Course }) {
  // Video first (Ft): a YouTube video/playlist or video/GIF in
  // embeds (or banner) leads the card with a GIF/poster preview;
  // click plays inline. Title/Start still open the course.
  const [playing, setPlaying] = useState(false)
  const embedUrl = firstEmbedUrl(course.embeds)
  const yt = parseYouTube(embedUrl) || parseYouTube(course.banner)
  const fileSrc = !yt
    ? (isVideoFile(embedUrl) || isGif(embedUrl) ? safeMediaSrc(embedUrl) : null) ||
      (isVideoFile(course.banner || '') || isGif(course.banner || '') ? safeMediaSrc(course.banner) : null)
    : null
  const poster = yt ? youtubeThumb(yt) : ''
  const photo = safeMediaSrc(course.banner) && !isVideoFile(course.banner) && !parseYouTube(course.banner)
    ? safeMediaSrc(course.banner) : null
  const hasVideo = Boolean(yt || fileSrc)
  return (
    <div className="relative h-full">
    <SaveButton kind="course" slug={course.slug} title={course.title} note={course.description} />
    <Card className="h-full overflow-hidden rounded-none border-x-0 border-t-0 border-b border-border/60 bg-transparent shadow-none transition-colors group-hover:border-primary/40">
      {hasVideo ? (
        <div className="group relative aspect-video overflow-hidden bg-muted">
          {playing && yt ? (
            <iframe src={youtubeEmbedUrl(yt)} title={`${course.title} video`} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen
              className="h-full w-full" />
          ) : playing && fileSrc && isVideoFile(fileSrc) ? (
            <video src={fileSrc} autoPlay controls playsInline aria-label={`${course.title} video`} className="h-full w-full object-cover" />
          ) : (
            <>
              {fileSrc && isGif(fileSrc) ? (
                // eslint-disable-next-line @next/next/no-img-element -- GIF preview, admin media
                <img src={fileSrc} alt={course.title} loading="lazy" decoding="async" className="h-full w-full object-cover" />
              ) : poster ? (
                // eslint-disable-next-line @next/next/no-img-element -- YouTube poster preview
                <img src={poster} alt={course.title} loading="lazy" decoding="async"
                  onError={(e) => { e.currentTarget.style.display = 'none' }}
                  className="ken-burns h-full w-full object-cover" />
              ) : photo ? (
                <AutoMedia src={photo} alt={course.title} />
              ) : fileSrc ? (
                <video src={fileSrc} muted playsInline preload="metadata" aria-label={course.title} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-end bg-gradient-to-br from-primary/15 via-transparent to-transparent p-5">
                  <span className="font-mono text-xs uppercase tracking-widest text-primary/70">Course</span>
                </div>
              )}
              <button type="button" aria-label={`Play ${course.title} video`}
                onClick={() => setPlaying(true)}
                className="absolute inset-0 grid place-items-center">
                <span className="glass-mirror grid h-14 w-14 place-items-center rounded-full text-primary transition-transform hover:scale-110 active:scale-90">
                  <Play className="ml-1 h-6 w-6" />
                </span>
              </button>
              {yt?.playlistId && (
                <span className="absolute left-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white">Playlist</span>
              )}
            </>
          )}
        </div>
      ) : photo ? (
        <Link href={`/courses/${encodeURIComponent(course.slug)}`} className="group block" aria-label={course.title}>
          <div className="aspect-video overflow-hidden bg-muted">
            <AutoMedia src={photo} alt={course.title} />
          </div>
        </Link>
      ) : null}
      <CardContent className="px-0 py-3">
        <h3 className="text-lg font-semibold mb-1.5 hover:text-primary transition-colors">
          <Link href={`/courses/${encodeURIComponent(course.slug)}`} className="rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">{course.title}</Link>
        </h3>
        <p className="text-sm text-muted-foreground line-clamp-2 mb-3">{course.description}</p>
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-2 text-xs text-muted-foreground">{course._count?.chapters || 0} chapters{course.isSample && <SampleBadge />}</span>
          <Link href={`/courses/${encodeURIComponent(course.slug)}`} className="inline-flex min-h-11 items-center gap-1 text-xs font-medium text-primary">Start <ArrowRight className="h-3.5 w-3.5" /></Link>
        </div>
      </CardContent>
    </Card>
    </div>
  )
}

export function LoadingCards({ count = 3 }: { count?: number }) {
  return (
    <div className="relative overflow-hidden rounded-3xl">
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-primary/15 via-transparent to-primary/10 backdrop-blur-md" aria-hidden="true" />
      <div className="gs-loader relative" role="status" aria-label="Loading">
        <span>G</span><span>S</span>
      </div>
    <div className="relative grid gap-4 px-1 pb-2 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <Card key={i} className="rounded-none border-x-0 border-t-0 border-b border-border/60 bg-transparent shadow-none"><CardContent className="px-0 py-5 space-y-3">
          <Skeleton className="h-32 w-full rounded" />
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </CardContent></Card>
      ))}
    </div>
    </div>
  )
}