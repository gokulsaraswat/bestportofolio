'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { ExternalLink, Github, Play, Music, MessageCircle, ArrowRight, Download } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { format } from 'date-fns'

interface Blog {
  id: string; title: string; slug: string; excerpt: string; coverImage: string
  tags: string; type: string; embedUrl: string; published: boolean; createdAt: string
  writtenBy: string; acceptedBy: string
}

interface Project {
  id: string; title: string; slug: string; shortDesc: string; banner: string
  website: string; repository: string; downloadLink: string; stack: string; videoUrl: string; featured: boolean; complexity?: number; createdAt: string
}

interface Course {
  id: string; title: string; slug: string; description: string; banner: string; _count?: { chapters: number }
}

const typeIcons: Record<string, React.ElementType> = {
  youtube: Play, spotify: Music, tweet: MessageCircle,
}

function TypeIcon({ type }: { type: string }) {
  const Icon = typeIcons[type] || null
  return Icon ? <Icon className="h-3.5 w-3.5" /> : null
}

export function BlogCard({ blog }: { blog: Blog }) {
  return (
    <Link href={`/blog/${blog.slug}`} className="block group">
    <Card className="h-full overflow-hidden rounded-none border-x-0 border-t-0 border-b border-border/60 bg-transparent shadow-none transition-colors group-hover:border-primary/40">
      {blog.coverImage ? (
        <div className="aspect-video overflow-hidden bg-muted">
          <img src={blog.coverImage} alt={blog.title} className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy" decoding="async" />
        </div>
      ) : null}
      <CardContent className="px-0 py-5">
        <div className="flex items-center gap-2 mb-2">
          <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-primary">
            <TypeIcon type={blog.type} />
            {blog.type}
          </span>
          <span className="text-xs text-muted-foreground">{format(new Date(blog.createdAt), 'MMM d, yyyy')}</span>
        </div>
        <h3 className="font-semibold leading-tight mb-1.5 line-clamp-2 group-hover:text-primary transition-colors">
          {blog.title}
        </h3>
        <p className="text-sm text-muted-foreground line-clamp-2 mb-3">{blog.excerpt}</p>
        {blog.tags && (
          <div className="flex flex-wrap gap-1 mb-2">
            {blog.tags.split(',').filter(Boolean).slice(0, 3).map((tag) => (
              <Badge key={tag} variant="secondary" className="text-[10px] px-1.5 py-0">{tag.trim()}</Badge>
            ))}
          </div>
        )}
        {(blog.writtenBy || blog.acceptedBy) && (
          <div className="flex items-center gap-2 text-[10px] text-muted-foreground pt-1 border-t">
            {blog.writtenBy && <span>By <span className="font-medium text-foreground/80">{blog.writtenBy}</span></span>}
            {blog.acceptedBy && <span>· Accepted by <span className="font-medium text-foreground/80">{blog.acceptedBy}</span></span>}
          </div>
        )}
      </CardContent>
    </Card>
    </Link>
  )
}

export function ProjectCard({ project }: { project: Project }) {
  const router = useRouter()
  const stack = project.stack ? JSON.parse(project.stack) : []

  const handleCardClick = (e: React.MouseEvent) => {
    // Only navigate if the click was directly on the card (not on a button/link)
    const target = e.target as HTMLElement
    if (target.closest('a') || target.closest('button')) return
    router.push(`/projects/${project.slug}`)
  }

  return (
    <div onClick={handleCardClick} className="block group cursor-pointer">
    <Card className="h-full overflow-hidden rounded-none border-x-0 border-t-0 border-b border-border/60 bg-transparent shadow-none transition-colors group-hover:border-primary/40">
      <div className="aspect-video overflow-hidden bg-muted relative">
        {project.banner ? (
          <img src={project.banner} alt={project.title} className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy" decoding="async" />
        ) : project.videoUrl ? (
          <video
            src={project.videoUrl}
            muted
            playsInline
            preload="none"
            className="h-full w-full object-cover"
            aria-label={`${project.title} preview video`}
          />
        ) : (
          <div className="flex h-full w-full items-end bg-gradient-to-br from-primary/15 via-transparent to-transparent p-5">
            <span className="font-mono text-xs uppercase tracking-widest text-primary/70">System</span>
          </div>
        )}
        {project.featured && (
          <Badge className="absolute top-3 right-3">Featured</Badge>
        )}
        {project.videoUrl && !project.banner && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="h-12 w-12 rounded-full bg-black/40 flex items-center justify-center">
              <Play className="h-5 w-5 text-white ml-0.5" />
            </div>
          </div>
        )}
      </div>
      <CardContent className="px-0 py-5">
        <h3 className="text-lg font-semibold mb-1.5 group-hover:text-primary transition-colors">{project.title}</h3>
        <p className="text-sm text-muted-foreground line-clamp-2 mb-3">{project.shortDesc}</p>
        {stack.length > 0 && (
          <p className="mb-3 font-mono text-[11px] leading-relaxed text-muted-foreground">
            {stack.slice(0, 5).join(' · ')}{stack.length > 5 ? ` · +${stack.length - 5}` : ''}
          </p>
        )}
        <div className="flex gap-2">
          {project.website && (
            <a
              href={project.website}
              target="_blank"
              rel="noreferrer"
              onClick={e => e.stopPropagation()}
              className="inline-flex items-center justify-center whitespace-nowrap font-medium text-xs gap-1 min-h-11 px-4 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              <ExternalLink className="h-3 w-3" />Visit
            </a>
          )}
          {project.downloadLink && (
            <a
              href={project.downloadLink}
              target="_blank"
              rel="noreferrer"
              onClick={e => e.stopPropagation()}
              className="inline-flex items-center justify-center whitespace-nowrap font-medium text-xs gap-1 min-h-11 px-4 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              <Download className="h-3 w-3" />Download
            </a>
          )}
          {project.repository && (
            <a
              href={project.repository}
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
    <Link href={`/courses/${course.slug}`} className="block group">
    <Card className="h-full overflow-hidden rounded-none border-x-0 border-t-0 border-b border-border/60 bg-transparent shadow-none transition-colors group-hover:border-primary/40">
      {course.banner ? (
        <div className="aspect-video overflow-hidden bg-muted">
          <img src={course.banner} alt={course.title} className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy" decoding="async" />
        </div>
      ) : null}
      <CardContent className="px-0 py-5">
        <h3 className="text-lg font-semibold mb-1.5 group-hover:text-primary transition-colors">{course.title}</h3>
        <p className="text-sm text-muted-foreground line-clamp-2 mb-3">{course.description}</p>
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">{course._count?.chapters || 0} chapters</span>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">Start <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" /></span>
        </div>
      </CardContent>
    </Card>
    </Link>
  )
}

export function LoadingCards({ count = 3 }: { count?: number }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <Card key={i} className="rounded-none border-x-0 border-t-0 border-b border-border/60 bg-transparent shadow-none"><CardContent className="px-0 py-5 space-y-3">
          <Skeleton className="h-32 w-full rounded" />
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </CardContent></Card>
      ))}
    </div>
  )
}