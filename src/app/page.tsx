'use client'

import { useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import { motion, useReducedMotion } from 'framer-motion'
import {
  ArrowRight,
  Github,
  Linkedin,
  Mail,
  ChevronRight,
  X,
  MessageCircle,
  FileDown,
  ArrowUpRight,
  Layers,
  PenLine,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Navbar, Footer } from '@/components/site/navbar'
import { BlogCard, ProjectCard, CourseCard, LoadingCards } from '@/components/site/cards'
import { useAppSettings } from '@/hooks/use-app-settings'
import { safeHref, safeMailto } from '@/lib/safe-url'
import {
  SkillsMatrix,
  parseSkillCategories,
  DEFAULT_SKILL_CATEGORIES,
  type SkillCategory,
} from '@/components/site/skills-matrix'

interface Project { id: string; title: string; slug: string; shortDesc: string; banner: string; website: string; downloadLink: string; repository: string; stack: string; videoUrl: string; featured: boolean; createdAt: string }
interface Blog { id: string; title: string; slug: string; excerpt: string; coverImage: string; tags: string; type: string; embedUrl: string; published: boolean; createdAt: string; writtenBy: string; acceptedBy: string }
interface Course { id: string; title: string; slug: string; description: string; banner: string; _count?: { chapters: number } }

/** Verified from gokulmobilize hub config (public/config.mock.json). */
const GSPACE_URL = 'https://g-space-mauve.vercel.app/'
const MARKDOWN_STUDIO_URL = 'https://gokulsaraswat.github.io/Markdown-studio/'

export default function Home() {
  const [featuredProjects, setFeaturedProjects] = useState<Project[]>([])
  const [recentBlogs, setRecentBlogs] = useState<Blog[]>([])
  const [blogCount, setBlogCount] = useState(0)
  const [courses, setCourses] = useState<Course[]>([])
  const [resumeUrl, setResumeUrl] = useState('')
  const [activeSkill, setActiveSkill] = useState('')
  const [skillCategories, setSkillCategories] = useState<SkillCategory[]>(DEFAULT_SKILL_CATEGORIES)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const reduceMotion = useReducedMotion()
  const appSettings = useAppSettings()
  const str = (key: string, fallback: string) =>
    typeof appSettings[key] === 'string' && (appSettings[key] as string).trim()
      ? (appSettings[key] as string)
      : fallback
  // Stored settings URLs bypassed safeHref here (footer/navbar were guarded,
  // home was not): a limited-permission settings edit could store a
  // javascript:/protocol-relative href on the public home page.
  const url = (key: string, fallback: string) => safeHref(str(key, fallback)) ?? fallback
  const siteName = str('name', 'Gokul Saraswat')
  const typingLines = (() => {
    try {
      const parsed = JSON.parse(str('heroTypingLines', '[]'))
      return Array.isArray(parsed) ? parsed.filter((l) => typeof l === 'string' && l.trim()) : []
    } catch { return [] }
  })()
  const latestVideos = (() => {
    if (appSettings.showLatestVideos !== true || typeof appSettings.latestVideosCache !== 'string') return []
    try {
      const parsed = JSON.parse(appSettings.latestVideosCache)
      if (!Array.isArray(parsed)) return []
      // Render the safeHref-normalised URL (not the raw stored string),
      // cap titles, and dedupe: duplicate URLs collided as React keys
      // and a hand-edited cache could carry a 20k-char title.
      const seen = new Set<string>()
      const videos: { title: string; url: string }[] = []
      for (const v of parsed) {
        const url = v && typeof v.title === 'string' && v.title.trim() ? safeHref(v.url) : null
        if (!url || seen.has(url)) continue
        seen.add(url)
        videos.push({ title: v.title.trim().slice(0, 200), url })
        if (videos.length >= 3) break
      }
      return videos
    } catch { return [] }
  })()

  useEffect(() => {
    Promise.all([
      fetch('/api/projects?featured=true').then(r => r.json()),
      fetch('/api/blogs?published=true').then(r => r.json()),
      fetch('/api/courses').then(r => r.json()),
    ]).then(([proj, blogs, crs]) => {
      if (!Array.isArray(proj) && !Array.isArray(blogs) && !Array.isArray(crs)) setLoadError(true)
      setFeaturedProjects(Array.isArray(proj) ? proj : [])
      setBlogCount(Array.isArray(blogs) ? blogs.length : 0)
      setRecentBlogs(Array.isArray(blogs) ? blogs : [])
      setCourses(Array.isArray(crs) ? crs : [])
      setLoading(false)
    }).catch(() => { setLoadError(true); setLoading(false) })

    fetch('/api/profile').then(r => r.json()).then(data => {
      setSkillCategories(parseSkillCategories(data.skills))
      if (safeHref(data.resumeUrl)) setResumeUrl(safeHref(data.resumeUrl)!)
    }).catch(() => {})
  }, [])

  const filterSkills = useMemo(() => {
    const counts = new Map<string, number>()
    for (const project of featuredProjects) {
      try {
        const parsed: unknown = JSON.parse(project.stack)
        // A stored string would iterate character-by-character and a
        // stored object/number list would crash the chip render.
        if (Array.isArray(parsed)) {
          for (const skill of parsed) {
            if (typeof skill === 'string' && skill.trim()) {
              counts.set(skill, (counts.get(skill) ?? 0) + 1)
            }
          }
        }
      } catch { /* stack is optional JSON */ }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([skill]) => skill).slice(0, 10)
  }, [featuredProjects])

  const homeProjectCount = typeof appSettings.homeProjectCount === 'number' ? appSettings.homeProjectCount : 4
  const homeBlogCount = typeof appSettings.homeBlogCount === 'number' ? appSettings.homeBlogCount : 3
  const filteredProjects = (activeSkill
    ? featuredProjects.filter(p => {
        try {
          const parsed: unknown = JSON.parse(p.stack)
          return Array.isArray(parsed) && parsed.some(s =>
            typeof s === 'string' && s.toLowerCase().includes(activeSkill.toLowerCase()),
          )
        } catch { return false }
      })
    : featuredProjects).slice(0, homeProjectCount)

  // Proof strip: only counts verified from live content. No invented
  // metrics, employer claims or years — a tile with no data is omitted.
  const proof = [
    { value: featuredProjects.length, label: 'Featured systems' },
    { value: blogCount, label: 'Articles published' },
    { value: courses.length, label: 'Courses' },
    {
      value: courses.reduce((sum, course) => sum + (course._count?.chapters ?? 0), 0),
      label: 'Course chapters',
    },
  ].filter(item => item.value > 0)

  const fadeUp = reduceMotion
    ? {}
    : {
        initial: { opacity: 0, y: 16 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true },
        transition: { duration: 0.45, ease: 'easeOut' as const },
      }

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <Navbar />

      <main id="main-content" className="flex-1">
        {/* HERO — one idea: backend SDE, Java / Spring Boot */}
        {appSettings.showHero !== false && (
        <section className="px-4 pt-28 pb-14 sm:pt-36 sm:pb-20">
          <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-[1.15fr_0.85fr]">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
                <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
                {str('heroBadge', 'Java · Spring Boot · Distributed systems')}
              </p>
              <p className="mt-5 text-sm font-medium text-muted-foreground">{str('heroGreeting', "Hi, I'm")}</p>
              <h1 className="mt-1 text-5xl font-bold leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl">
                {siteName}
              </h1>
              <p className="mt-3 text-xl font-medium text-primary sm:text-2xl">
                {str('title', 'Backend SDE — Java / Spring Boot')}
              </p>
              <p className="mt-4 max-w-xl leading-relaxed text-muted-foreground">
                {str('description', "I build APIs and services that stay up when traffic doesn't stay down — microservices, data and messaging, designed for failure.")}
              </p>
              {typingLines.length > 0 && (
                <p className="mt-2 font-mono text-sm text-primary" aria-label="Roles">
                  {typingLines.join(' · ')}
                </p>
              )}

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Button size="lg" className="gap-2" asChild>
                  <Link href={url('heroSecondaryCtaUrl', '/projects')}>{str('heroSecondaryCtaText', 'View systems')} <ArrowRight className="h-4 w-4" /></Link>
                </Button>
                <Button size="lg" variant="outline" className="gap-2" asChild>
                  <Link href={url('heroCtaUrl', '/contact')}><Mail className="h-4 w-4" /> {str('heroCtaText', 'Get in Touch')}</Link>
                </Button>
                <Button
                  size="lg"
                  variant="ghost"
                  className="gap-2"
                  onClick={() => window.dispatchEvent(new CustomEvent('open-chat'))}
                >
                  <MessageCircle className="h-4 w-4" /> Ask about my work
                </Button>
                {appSettings.showResumeButton !== false && resumeUrl && (
                  <Button size="lg" variant="ghost" className="gap-2" asChild>
                    <a href={resumeUrl} download><FileDown className="h-4 w-4" /> Resume</a>
                  </Button>
                )}
              </div>

              {appSettings.showHeroSocials !== false && (
              <div className="mt-6 flex flex-wrap items-center gap-2">
                {[
                  { href: url('githubUrl', 'https://github.com/gokulsaraswat'), label: 'GitHub', icon: Github },
                  { href: url('linkedinUrl', 'https://www.linkedin.com/in/gokulsaraswat'), label: 'LinkedIn', icon: Linkedin },
                  { href: safeMailto(str('email', 'gokulsaraswat07@gmail.com')) ?? 'mailto:gokulsaraswat07@gmail.com', label: 'Email', icon: Mail },
                ].map(({ href, label, icon: Icon }) => (
                  <a
                    key={label}
                    href={href}
                    {...(href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full border bg-card px-3 py-1.5 sm:min-h-9 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" /> {label}
                  </a>
                ))}
              </div>
              )}
            </div>

            {/* Compact profile panel — the one creative hero element */}
            <div className="border-l-2 border-primary/50 py-1 pl-5 font-mono text-sm" aria-label="Profile summary">
              <p className="text-muted-foreground">$ whoami</p>
              <dl className="mt-3 space-y-2.5">
                {[
                  ['role', 'Backend SDE'],
                  ['stack', 'Java · Spring Boot'],
                  ['focus', 'APIs · Microservices · Data'],
                  ['also', 'Kafka · Redis · System design'],
                ].map(([key, value]) => (
                  <div key={key} className="flex gap-3">
                    <dt className="w-14 shrink-0 text-primary">{key}</dt>
                    <dd className="text-foreground/90">{value}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 border-t pt-3 text-xs text-muted-foreground">
                Systems, writing and courses below are the proof.
              </p>
            </div>
          </div>
        </section>
        )}

        {/* PROOF — verified counts only */}
        {appSettings.showProof !== false && proof.length > 0 && (
          <section className="border-y border-border/60 px-4" aria-label="Proof">
            <div className="mx-auto grid max-w-6xl grid-cols-2 gap-6 py-7 text-center md:grid-cols-4">
              {proof.map(item => (
                <div key={item.label}>
                  <div className="text-3xl font-bold text-primary">{item.value}</div>
                  <div className="mt-1 text-xs uppercase tracking-wider text-muted-foreground">
                    {item.label}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* FEATURED SYSTEMS — 2–4, one-line filter row */}
        {appSettings.enableProjects !== false && (
        <section id="projects" className="px-4 py-16 sm:py-20">
          <div className="mx-auto max-w-6xl">
            <motion.div {...fadeUp} className="mb-6 flex items-end justify-between gap-4">
              <div>
                <p className="font-mono text-xs uppercase tracking-widest text-primary">01 — Systems</p>
                <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{str('projectsHeading', 'Featured systems')}</h2>
                <p className="mt-1 text-muted-foreground">{str('projectsSubheading', 'A few systems, explained — not a repo dump.')}</p>
              </div>
              <Button variant="ghost" className="shrink-0 gap-1" asChild>
                <Link href="/projects">View all <ChevronRight className="h-4 w-4" /></Link>
              </Button>
            </motion.div>

            {filterSkills.length > 0 && (
              <div className="filter-row mb-6 flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label="Filter featured systems by skill">
                {['', ...filterSkills].map(skill => (
                  <button
                    key={skill || 'all'}
                    type="button"
                    onClick={() => setActiveSkill(skill)}
                    aria-pressed={activeSkill === skill}
                    className={`min-h-11 shrink-0 rounded-full border px-3 py-1.5 sm:min-h-9 text-xs font-medium transition-colors ${
                      activeSkill === skill
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'bg-card hover:border-primary/50'
                    }`}
                  >
                    {skill || 'All'}
                  </button>
                ))}
                {activeSkill && (
                  <button
                    type="button"
                    onClick={() => setActiveSkill('')}
                    className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full px-2 sm:min-h-9 text-xs text-primary hover:underline"
                    aria-label="Clear skill filter"
                  >
                    <X className="h-3 w-3" /> Clear
                  </button>
                )}
              </div>
            )}

            {loading ? (
              <LoadingCards count={2} />
            ) : loadError && featuredProjects.length === 0 ? (
              <div className="border-y border-dashed border-border px-4 py-10 text-center">
                <p className="text-muted-foreground">Couldn&apos;t load the latest systems right now.</p>
                <button onClick={() => window.location.reload()} className="mt-2 text-sm font-medium text-primary hover:underline">
                  Try again
                </button>
              </div>
            ) : filteredProjects.length > 0 ? (
              <div className="grid gap-6 md:grid-cols-2">
                {filteredProjects.map(project => (
                  <ProjectCard key={project.id} project={project} />
                ))}
              </div>
            ) : (
              <div className="border-y border-dashed border-border px-4 py-10 text-center">
                <p className="text-muted-foreground">
                  {activeSkill ? 'No featured system matches that skill.' : 'Featured systems are on the way.'}
                </p>
                {activeSkill && (
                  <button onClick={() => setActiveSkill('')} className="mt-2 text-sm text-primary hover:underline">
                    Clear filter
                  </button>
                )}
              </div>
            )}
          </div>
        </section>
        )}

        {/* STACK — grouped once */}
        {appSettings.showStack !== false && (
        <section className="px-4 py-16 sm:py-20 bg-muted/20">
          <div className="mx-auto max-w-6xl">
            <motion.div {...fadeUp} className="mb-8">
              <p className="font-mono text-xs uppercase tracking-widest text-primary">02 — Stack</p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{str('stackHeading', 'Stack')}</h2>
              <p className="mt-1 text-muted-foreground">Grouped by layer, once. Project cards carry their own stack.</p>
            </motion.div>
            <SkillsMatrix
              activeSkills={[]}
              onSkillToggle={() => {}}
              categories={skillCategories}
              interactive={false}
            />
          </div>
        </section>
        )}

        {/* WRITING + COURSES — proof shelf */}
        {appSettings.showWriting !== false && (appSettings.enableBlog !== false || appSettings.enableCourses !== false) && (recentBlogs.length > 0 || courses.length > 0) && (
          <section className="px-4 py-16 sm:py-20">
            <div className="mx-auto max-w-6xl">
              <motion.div {...fadeUp} className="mb-8 flex items-end justify-between gap-4">
                <div>
                  <p className="font-mono text-xs uppercase tracking-widest text-primary">03 — Writing</p>
                  <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{str('writingHeading', 'Writing & courses')}</h2>
                  <p className="mt-1 text-muted-foreground">Notes and structured paths from what I build.</p>
                </div>
                <Button variant="ghost" className="shrink-0 gap-1" asChild>
                  <Link href="/blog">All posts <ChevronRight className="h-4 w-4" /></Link>
                </Button>
              </motion.div>
              {loading ? (
                <LoadingCards count={3} />
              ) : (
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {recentBlogs.slice(0, homeBlogCount).map(blog => <BlogCard key={blog.id} blog={blog} />)}
                  {courses.slice(0, Math.max(0, homeBlogCount - Math.min(recentBlogs.length, homeBlogCount))).map(course => (
                    <CourseCard key={course.id} course={course} />
                  ))}
                </div>
              )}
              {courses.length > 0 && (
                <p className="mt-6 text-sm">
                  <Link href="/courses" className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
                    Browse courses <ChevronRight className="h-4 w-4" />
                  </Link>
                </p>
              )}
            </div>
          </section>
        )}

        {/* ALSO BUILDING — GSpace entry, Markdown Studio link only */}
        {appSettings.showApps !== false && (
        <section className="px-4 py-16 sm:py-20 bg-muted/20" aria-label="Also building">
          <div className="mx-auto max-w-6xl">
            <motion.div {...fadeUp} className="mb-8">
              <p className="font-mono text-xs uppercase tracking-widest text-primary">04 — Apps</p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{str('appsHeading', 'Also building')}</h2>
              <p className="mt-1 text-muted-foreground">Companion tools, part of the same system.</p>
            </motion.div>
            <div className="grid gap-6 sm:grid-cols-2">
              {appSettings.showGspace !== false && (
              <a
                href={url('gspaceUrl', GSPACE_URL)}
                target="_blank"
                rel="noreferrer"
                className="group border-t border-border/60 py-6 transition-colors hover:border-primary/50"
              >
                <span className="inline-flex items-center gap-2 text-sm font-semibold">
                  <Layers className="h-4 w-4 text-primary" aria-hidden="true" /> GSpace
                  <ArrowUpRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
                </span>
                <span className="mt-2 block text-sm leading-relaxed text-muted-foreground">
                  Notes and progress, works offline. Open GSpace.
                </span>
                <Badge variant="secondary" className="mt-4 text-[10px]">External app</Badge>
              </a>
              )}
              {appSettings.showMarkdownStudio !== false && (
              <a
                href={url('markdownStudioUrl', MARKDOWN_STUDIO_URL)}
                target="_blank"
                rel="noreferrer"
                className="group border-t border-border/60 py-6 transition-colors hover:border-primary/50"
              >
                <span className="inline-flex items-center gap-2 text-sm font-semibold">
                  <PenLine className="h-4 w-4 text-primary" aria-hidden="true" /> Markdown Studio
                  <ArrowUpRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
                </span>
                <span className="mt-2 block text-sm leading-relaxed text-muted-foreground">
                  Write and preview Markdown (.md / .mdx). Open Markdown Studio.
                </span>
                <Badge variant="secondary" className="mt-4 text-[10px]">External app</Badge>
              </a>
              )}
            </div>
          </div>
        </section>
        )}

        {/* LATEST VIDEOS — YouTube sync cache */}
        {latestVideos.length > 0 && (
          <section className="px-4 py-16 sm:py-20" aria-label="Latest videos">
            <div className="mx-auto max-w-6xl">
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Latest videos</h2>
              <div className="mt-6 grid gap-6 sm:grid-cols-3">
                {latestVideos.map((video) => (
                  <a key={video.url} href={video.url} target="_blank" rel="noreferrer" className="group border-t border-border/60 py-4 transition-colors hover:border-primary/50">
                    <span className="text-sm font-semibold group-hover:text-primary">{video.title}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">Watch on YouTube</span>
                  </a>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* CONTACT — one clear close */}
        {appSettings.showHomeContact !== false && appSettings.enableContact !== false && (
        <section className="px-4 py-16 sm:py-20">
          <div className="mx-auto max-w-2xl text-center">
            <motion.div {...fadeUp}>
              <h2 className="text-2xl font-bold sm:text-3xl">{str('homeContactHeading', 'Building backend systems that hold up?')}</h2>
              <p className="mt-3 text-muted-foreground">{str('homeContactText', "Let's talk about the system, the trade-offs, and what ships.")}</p>
              <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Button size="lg" asChild>
                  <Link href="/contact" className="gap-2">Get in touch <ArrowRight className="h-4 w-4" /></Link>
                </Button>
                <Button size="lg" variant="outline" asChild>
                  <a href={safeMailto(str('email', 'gokulsaraswat07@gmail.com')) ?? 'mailto:gokulsaraswat07@gmail.com'} className="gap-2">
                    <Mail className="h-4 w-4" /> Email me
                  </a>
                </Button>
              </div>
            </motion.div>
          </div>
        </section>
        )}
      </main>

      <Footer />
    </div>
  )
}
