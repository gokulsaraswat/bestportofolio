'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { ExternalLink, Github, Play, Music, MessageCircle, ArrowRight, Download } from 'lucide-react'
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

interface Blog {
  id: string; title: string; slug: string; excerpt: string; coverImage: string
  tags: string; type: string; embedUrl: string; published: boolean; createdAt: string
  writtenBy: string; acceptedBy: string; isSample?: boolean
}

interface Project {
  id: string; title: string; slug: string; shortDesc: string; banner: string
  website: string; repository: string; downloadLink: string; stack: string; videoUrl: string; featured: boolean; complexity?: number; createdAt: string; isSample?: boolean; role?: string
}

interface Course {
  id: string; title: string; slug: string; description: string; banner: string; _count?: { chapters: number }; isSample?: boolean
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
  }, [])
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
  const stack: string[] = (() => {
    try {
      const parsed = project.stack ? JSON.parse(project.stack) : []
      return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : []
    } catch { return [] }
  })()

  const handleCardClick = (e: React.MouseEvent) => {
    // Only navigate if the click was directly on the card (not on a button/link)
    const target = e.target as HTMLElement
    if (target.closest('a') || target.closest('button')) return
    router.push(`/projects/${encodeURIComponent(project.slug)}`)
  }

  return (
    <div onClick={handleCardClick} className="relative block h-full group cursor-pointer">
    <SaveButton kind="project" slug={project.slug} title={project.title} note={project.shortDesc} />
    <Card className="h-full overflow-hidden rounded-none border-x-0 border-t-0 border-b border-border/60 bg-transparent shadow-none transition-colors group-hover:border-primary/40">
      <div className="aspect-video overflow-hidden bg-muted relative">
        {safeMediaSrc(project.videoUrl) ? (
          <AutoMedia src={safeMediaSrc(project.videoUrl)!} alt={`${project.title} preview`} video />
        ) : safeMediaSrc(project.banner) ? (
          <AutoMedia src={safeMediaSrc(project.banner)!} alt={project.title} />
        ) : (
          <div className="flex h-full w-full items-end bg-gradient-to-br from-primary/15 via-transparent to-transparent p-5">
            <span className="font-mono text-xs uppercase tracking-widest text-primary/70">System</span>
          </div>
        )}
        <span className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white ${projectType(project.role) === 'office' ? 'bg-indigo-600/90' : 'bg-emerald-600/90'}`}>
          {projectTypeLabel(projectType(project.role))}
        </span>
        {project.featured && (
          <Badge className="absolute top-3 right-3">Featured</Badge>
        )}
      </div>
      <CardContent className="px-0 py-3">
        {/* Real link: the card click alone left keyboard/screen-reader
            users with no way to open the project at all. */}
        <h3 className="text-lg font-semibold mb-1.5 group-hover:text-primary transition-colors">
          <Link href={`/projects/${encodeURIComponent(project.slug)}`} onClick={e => e.stopPropagation()} className="rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">{project.title}</Link>
        </h3>
        <p className="text-sm text-muted-foreground line-clamp-2 mb-3">{project.shortDesc}</p>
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
        <div className="flex gap-2">
          {safeHref(project.website) && (
            <a
              href={safeHref(project.website)!}
              target="_blank"
              rel="noreferrer"
              onClick={e => e.stopPropagation()}
              className="inline-flex items-center justify-center whitespace-nowrap font-medium text-xs gap-1 min-h-11 px-4 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              <ExternalLink className="h-3 w-3" />Visit
            </a>
          )}
          {safeHref(project.downloadLink) && (
            <a
              href={safeHref(project.downloadLink)!}
              target="_blank"
              rel="noreferrer"
              onClick={e => e.stopPropagation()}
              className="inline-flex items-center justify-center whitespace-nowrap font-medium text-xs gap-1 min-h-11 px-4 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              <Download className="h-3 w-3" />Download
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
  return (
    <div className="relative h-full">
    <SaveButton kind="course" slug={course.slug} title={course.title} note={course.description} />
    <Link href={`/courses/${encodeURIComponent(course.slug)}`} className="block h-full group">
    <Card className="h-full overflow-hidden rounded-none border-x-0 border-t-0 border-b border-border/60 bg-transparent shadow-none transition-colors group-hover:border-primary/40">
      {safeMediaSrc(course.banner) ? (
        <div className="aspect-video overflow-hidden bg-muted">
          <AutoMedia src={safeMediaSrc(course.banner)!} alt={course.title} />
        </div>
      ) : null}
      <CardContent className="px-0 py-3">
        <h3 className="text-lg font-semibold mb-1.5 group-hover:text-primary transition-colors">{course.title}</h3>
        <p className="text-sm text-muted-foreground line-clamp-2 mb-3">{course.description}</p>
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-2 text-xs text-muted-foreground">{course._count?.chapters || 0} chapters{course.isSample && <SampleBadge />}</span>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">Start <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" /></span>
        </div>
      </CardContent>
    </Card>
    </Link>
    </div>
  )
}

export function LoadingCards({ count = 3 }: { count?: number }) {
  return (
    <div>
      <div className="gs-loader" role="status" aria-label="Loading">
        <span>G</span><span>S</span>
      </div>
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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