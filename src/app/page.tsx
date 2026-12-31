'use client'

import { useState, useEffect, useMemo, useRef } from 'react'
import Link from 'next/link'
import { motion, useReducedMotion } from 'framer-motion'
import {
  ArrowRight,
  Mail,
  ChevronRight,
  X,
  FileDown,
  ArrowUpRight,
  Layers,
  PenLine,
  ChevronLeft,
  Code2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Navbar, Footer } from '@/components/site/navbar'
import { BlogCard, ProjectCard, CourseCard, LoadingCards, SampleBadge } from '@/components/site/cards'
import { useAppSettings } from '@/hooks/use-app-settings'
import { safeHref, safeMailto, safeMediaSrc, safeVideoSrc } from '@/lib/safe-url'
import { StackMarquee } from '@/components/site/stack-marquee'
import { mergeSample, SAMPLE_BLOGS, SAMPLE_COURSES, SAMPLE_PROJECTS, SAMPLE_SNIPPETS } from '@/lib/sample-content'
import { flattenSkills } from '@/components/site/skills-matrix'
import { sortProjects } from '@/lib/project-type'
import {
  SkillsMatrix,
  parseSkillCategories,
  DEFAULT_SKILL_CATEGORIES,
  type SkillCategory,
} from '@/components/site/skills-matrix'

interface Project { id: string; title: string; slug: string; shortDesc: string; banner: string; website: string; downloadLink: string; repository: string; stack: string; videoUrl: string; featured: boolean; createdAt: string; isSample?: boolean; role?: string; writer?: string; tags?: string }
interface Blog { id: string; title: string; slug: string; excerpt: string; coverImage: string; tags: string; type: string; embedUrl: string; published: boolean; createdAt: string; writtenBy: string; acceptedBy: string; category?: string; isSample?: boolean }
interface Snippet { id: string; title: string; slug: string; description: string; type: string; language: string; tags: string; isSample?: boolean }
interface Course { id: string; title: string; slug: string; description: string; banner: string; _count?: { chapters: number }; isSample?: boolean }

/** Verified from gokulmobilize hub config (public/config.mock.json). */
const GSPACE_URL = 'https://g-space-mauve.vercel.app/'
const MARKDOWN_STUDIO_URL = 'https://gokulsaraswat.github.io/Markdown-studio/'

/**
 * Horizontal showcase rail (Ft creativity round): snap-scrolling row
 * with arrow buttons, edge fade, keyboard-scrollable. Grid layout
 * remains available via the showcaseLayout admin setting.
 */
function ShowcaseRail({ label, children }: { label: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const scrollBy = (dir: 1 | -1) => {
    const el = ref.current
    if (el) el.scrollBy({ left: dir * Math.min(el.clientWidth * 0.85, 440), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }
  return (
    <div className="relative">
      <div
        ref={ref}
        role="region"
        aria-label={label}
        tabIndex={0}
        className="filter-row -mx-4 flex snap-x snap-mandatory gap-6 overflow-x-auto overscroll-x-contain px-4 pb-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:mx-0 sm:px-0"
      >
        {children}
      </div>
      <div className="mt-2 hidden justify-end gap-1.5 sm:flex">
        <button type="button" aria-label={`Scroll ${label} back`} onClick={() => scrollBy(-1)}
          className="grid h-11 w-11 place-items-center rounded-full border transition-colors hover:border-primary/50 hover:text-primary">
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>
        <button type="button" aria-label={`Scroll ${label} forward`} onClick={() => scrollBy(1)}
          className="grid h-11 w-11 place-items-center rounded-full border transition-colors hover:border-primary/50 hover:text-primary">
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

const railItem = 'w-[86%] shrink-0 snap-start sm:w-[400px]'

export default function Home() {
  const [featuredProjects, setFeaturedProjects] = useState<Project[]>([])
  const [recentBlogs, setRecentBlogs] = useState<Blog[]>([])
  const [blogCount, setBlogCount] = useState(0)
  const [courses, setCourses] = useState<Course[]>([])
  const [snippets, setSnippets] = useState<Snippet[]>([])
  const [resumeUrl, setResumeUrl] = useState('')
  const [activeSkill, setActiveSkill] = useState('')
  const [projectQuery, setProjectQuery] = useState('')
  const [writingTab, setWritingTab] = useState<'blog' | 'courses'>('blog')
  const [playingApp, setPlayingApp] = useState('')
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
      fetch('/api/snippets?published=true&limit=12').then(r => r.json()).catch(() => []),
    ]).then(([proj, blogs, crs, snips]) => {
      if (!Array.isArray(proj) && !Array.isArray(blogs) && !Array.isArray(crs)) setLoadError(true)
      const showSample = appSettings.showSampleContent !== false
      setFeaturedProjects(sortProjects(mergeSample(Array.isArray(proj) ? proj : [], SAMPLE_PROJECTS.filter(s => s.featured), showSample) as Project[], appSettings.projectOrder))
      setBlogCount((Array.isArray(blogs) ? blogs.length : 0) + (showSample ? SAMPLE_BLOGS.length : 0))
      setRecentBlogs(mergeSample(Array.isArray(blogs) ? blogs : [], SAMPLE_BLOGS, showSample) as Blog[])
      setCourses(mergeSample(Array.isArray(crs) ? crs : [], SAMPLE_COURSES, showSample) as Course[])
      const snipList = Array.isArray(snips) ? snips : Array.isArray(snips?.snippets) ? snips.snippets : []
      setSnippets(mergeSample(snipList, SAMPLE_SNIPPETS, showSample) as Snippet[])
      setLoading(false)
    }).catch(() => { setLoadError(true); setLoading(false) })

    fetch('/api/profile').then(r => r.json()).then(data => {
      setSkillCategories(parseSkillCategories(data.skills))
      if (safeHref(data.resumeUrl)) setResumeUrl(safeHref(data.resumeUrl)!)
    }).catch(() => {})
  }, [appSettings.showSampleContent])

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

  const rails = appSettings.showcaseLayout !== 'grid'
  const homeProjectCount = typeof appSettings.homeProjectCount === 'number' ? appSettings.homeProjectCount : 4
  const homeBlogCount = typeof appSettings.homeBlogCount === 'number' ? appSettings.homeBlogCount : 3
  const searchedProjects = projectQuery.trim()
    ? featuredProjects.filter(p => `${p.title} ${p.shortDesc} ${p.stack}`.toLowerCase().includes(projectQuery.trim().toLowerCase()))
    : featuredProjects
  const filteredProjects = (activeSkill
    ? searchedProjects.filter(p => {
        try {
          const parsed: unknown = JSON.parse(p.stack)
          return Array.isArray(parsed) && parsed.some(s =>
            typeof s === 'string' && s.toLowerCase().includes(activeSkill.toLowerCase()),
          )
        } catch { return false }
      })
    : searchedProjects).slice(0, rails ? Math.max(homeProjectCount, 8) : homeProjectCount)

  // Proof strip: only counts verified from live content. No invented
  // metrics, employer claims or years — a tile with no data is omitted.
  const proof = [
    { value: featuredProjects.length, label: str('proofProjectsLabel', 'Featured systems') },
    { value: blogCount, label: str('proofArticlesLabel', 'Articles published') },
    { value: courses.length, label: str('proofCoursesLabel', 'Courses') },
    {
      value: courses.reduce((sum, course) => sum + (course._count?.chapters ?? 0), 0),
      label: str('proofChaptersLabel', 'Course chapters'),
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

  // Hero background (admin Settings > Hero): none keeps the clean look.
  const heroBgType = typeof appSettings.heroBackgroundType === 'string' ? appSettings.heroBackgroundType : 'none'
  const heroPhoto = safeMediaSrc(str('heroBackgroundPhotoUrl', ''))
  const heroVideo = safeVideoSrc(str('heroBackgroundVideoUrl', ''))
  const heroGif = safeMediaSrc(str('heroBackgroundGifUrl', ''))
  const heroOverlay = typeof appSettings.heroBackgroundOverlay === 'number'
    ? Math.min(0.9, Math.max(0, appSettings.heroBackgroundOverlay)) : 0.55
  const heroPosition = ['center', 'top', 'bottom', 'left', 'right'].includes(String(appSettings.heroBackgroundPosition))
    ? String(appSettings.heroBackgroundPosition) : 'center'
  const showHeroPhoto = (heroBgType === 'photo' || heroBgType === 'both') && !!heroPhoto
  const showHeroVideo = (heroBgType === 'video' || heroBgType === 'both') && !!heroVideo
  const showHeroGif = heroBgType === 'gif' && !!heroGif
  const showHero3d = heroBgType === '3d' || (heroBgType === 'gif' && !heroGif)
  const hasHeroBg = showHeroPhoto || showHeroVideo || showHeroGif || showHero3d
  // Admin drag order (Settings > Sections): CSS order on flex column.
  const sectionOrder = (key: string) => {
    const list = String(appSettings.homeSectionOrder ?? '').split(',').map((k) => k.trim()).filter(Boolean)
    const idx = list.indexOf(key)
    return idx >= 0 ? idx : 50
  }

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <Navbar />

      <main id="main-content" className="flex flex-1 flex-col">
        {/* HERO — one idea: backend SDE, Java / Spring Boot */}
        {appSettings.showHero !== false && (
        <section style={{ order: sectionOrder('hero') }} className={`relative overflow-hidden px-4 ${hasHeroBg ? 'flex min-h-[78svh] items-end pb-10 pt-28 sm:items-center sm:pb-14' : 'pb-8 pt-24 sm:pb-12 sm:pt-32'}`}>
          {appSettings.heroReveal !== false && hasHeroBg && !reduceMotion && (
            <motion.div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 bg-background"
              initial={{ clipPath: 'inset(0 0 0 0)' }} animate={{ clipPath: 'inset(0 0 0 100%)' }}
              transition={{ duration: 1.1, delay: 0.55, ease: [0.76, 0, 0.24, 1] }} />
          )}
          {showHeroPhoto && (
            // eslint-disable-next-line @next/next/no-img-element -- admin photo/upload, full-bleed background
            <img
              src={heroPhoto!}
              alt=""
              aria-hidden="true"
              fetchPriority="high"
              decoding="async"
              onError={(e) => { e.currentTarget.style.display = 'none' }}
              className="absolute inset-0 h-full w-full object-cover"
              style={{ objectPosition: heroPosition }}
            />
          )}
          {showHeroGif && (
            // eslint-disable-next-line @next/next/no-img-element -- admin GIF background, animated by the file itself
            <img src={heroGif!} alt="" aria-hidden="true" fetchPriority="high" decoding="async"
              onError={(e) => { e.currentTarget.style.display = 'none' }}
              className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: heroPosition }} />
          )}
          {showHeroVideo && (
            <video
              src={heroVideo!}
              poster={showHeroPhoto ? heroPhoto! : undefined}
              autoPlay={!reduceMotion}
              muted
              loop
              playsInline
              preload="metadata"
              tabIndex={-1}
              disablePictureInPicture
              disableRemotePlayback
              aria-hidden="true"
              className="absolute inset-0 h-full w-full object-cover"
              style={{ objectPosition: heroPosition }}
            />
          )}
          {showHero3d && (
            <div
              aria-hidden="true"
              className="hero-3d-placeholder absolute inset-0"
            />
          )}
          {hasHeroBg && (
            <div
              aria-hidden="true"
              className="absolute inset-0"
              style={{
                background: `linear-gradient(to top, rgb(0 0 0 / ${Math.min(0.92, heroOverlay + 0.25)}), rgb(0 0 0 / ${heroOverlay}) 55%, rgb(0 0 0 / ${Math.max(0, heroOverlay - 0.2)}))`,
              }}
            />
          )}
          <div className={`relative mx-auto w-full max-w-3xl ${hasHeroBg ? 'text-white [text-shadow:0_1px_12px_rgb(0_0_0/0.45)]' : ''}`}>
            <p className={`text-sm font-medium ${hasHeroBg ? 'text-white/85' : 'text-muted-foreground'}`}>{str('heroGreeting', "Hi, I'm")}</p>
            <h1 className="mt-1 text-[clamp(2.6rem,11.5vw,3.4rem)] font-bold leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl" aria-label={siteName}>
              {siteName.split(/\s+/).filter(Boolean).map((word, w, words) => (
                <span key={w} aria-hidden="true" className="inline-block whitespace-nowrap">
                  {word.split('').map((ch, i) => (
                    <motion.span key={i} className="inline-block"
                      initial={reduceMotion ? false : { opacity: 0, y: 26, rotate: i % 2 ? 5 : -5 }}
                      animate={{ opacity: 1, y: 0, rotate: 0 }}
                      transition={{ delay: 0.04 * (words.slice(0, w).join(' ').length + i), type: 'spring', stiffness: 320, damping: 17 }}>
                      {ch}
                    </motion.span>
                  ))}
                  {w < words.length - 1 ? '\u00A0' : ''}
                </span>
              ))}
            </h1>
            <p className={`mt-3 text-xl font-medium sm:text-2xl ${hasHeroBg ? 'text-emerald-300' : 'text-primary'}`}>
              {str('title', 'Backend SDE — Java / Spring Boot')}
            </p>
            <p className={`mt-4 max-w-xl leading-relaxed ${hasHeroBg ? 'text-white/90' : 'text-muted-foreground'}`}>
              {str('description', 'APIs and microservices designed for failure — the systems, writing and courses below are the proof.')}
            </p>
            {appSettings.showResumeButton !== false && resumeUrl && (
              <div className="mt-5">
                <Button size="lg" className="gap-2 rounded-full border-0 bg-primary text-primary-foreground shadow-lg shadow-primary/30 transition-transform hover:scale-105 active:scale-95" asChild>
                  <a href={resumeUrl} download><FileDown className="h-4 w-4" /> {str('resumeLabel', 'Resume')}</a>
                </Button>
              </div>
            )}
          </div>
        </section>
        )}

        {/* PROOF — verified counts only */}
        {appSettings.showProof !== false && proof.length > 0 && (
          <section style={{ order: sectionOrder('proof') }} className="overflow-hidden px-4" aria-label="Proof">
            <div className="stats-marquee mx-auto max-w-6xl overflow-x-auto py-4"><div className="stats-track flex w-max gap-10 pr-10">
              {[...proof, ...proof].map((item, i) => (
                <div key={`${item.label}-${i}`} aria-hidden={i >= proof.length || undefined} className="flex shrink-0 items-baseline gap-2">
                  <span className="text-3xl font-bold text-primary">{item.value}</span>
                  <span className="text-xs uppercase tracking-wider text-muted-foreground">{item.label}</span>
                </div>
              ))}
            </div></div>
          </section>
        )}

        {/* FEATURED SYSTEMS — 2–4, one-line filter row */}
        {appSettings.enableProjects !== false && (
        <section id="projects" style={{ order: sectionOrder('projects') }} className="px-4 py-8 sm:py-12">
          <div className="mx-auto max-w-6xl">
            <motion.div {...fadeUp} className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
              <div className="min-w-0">
                <p className="font-mono text-xs uppercase tracking-widest text-primary">{str('projectsKicker', '01 — Systems')}</p>
                <h2 className="mt-0.5 text-2xl font-bold tracking-tight sm:text-3xl">{str('projectsHeading', 'Featured systems')}</h2>
                {str('projectsSubheading', '') && <p className="mt-1 text-sm text-muted-foreground">{str('projectsSubheading', '')}</p>}
              </div>
              {/* Filter + search live in the header's blank space — no extra line. */}
              <div className="filter-row flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pb-1" role="group" aria-label="Filter featured systems">
                <input value={projectQuery} onChange={e => setProjectQuery(e.target.value)} placeholder="Search"
                  aria-label="Search featured systems"
                  className="h-11 w-28 shrink-0 rounded-full bg-muted/60 px-3 text-sm outline-none transition-all placeholder:text-muted-foreground focus:w-40 focus:ring-2 focus:ring-primary/40 sm:h-9" />
                {['', ...filterSkills].map(skill => (
                  <button key={skill || 'all'} type="button" onClick={() => setActiveSkill(skill)} aria-pressed={activeSkill === skill}
                    className={`min-h-11 shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition-all sm:min-h-9 ${activeSkill === skill ? 'bg-primary text-primary-foreground scale-105' : 'bg-muted/60 hover:bg-primary/15'}`}>
                    {skill || 'All'}
                  </button>
                ))}
              </div>
              <Button variant="ghost" className="shrink-0 gap-1" asChild>
                <Link href="/projects">{str('viewAllLabel', 'View all')} <ChevronRight className="h-4 w-4" /></Link>
              </Button>
            </motion.div>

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
              rails ? (
                <ShowcaseRail label="Featured systems">
                  {filteredProjects.map(project => (
                    <div key={project.id} className={railItem}>
                      <ProjectCard project={project} />
                    </div>
                  ))}
                </ShowcaseRail>
              ) : (
                <div className="grid gap-6 md:grid-cols-2">
                  {filteredProjects.map(project => (
                    <ProjectCard key={project.id} project={project} />
                  ))}
                </div>
              )
            ) : (
              <div className="border-y border-dashed border-border px-4 py-10 text-center">
                <p className="text-muted-foreground">
                  {activeSkill ? 'No featured system matches that skill.' : str('homeProjectsEmptyText', 'Featured systems are on the way.')}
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
        <section style={{ order: sectionOrder('stack') }} className="px-4 py-8 sm:py-12 bg-muted/20">
          <div className="mx-auto max-w-6xl">
            <motion.div {...fadeUp} className="mb-4">
              <p className="font-mono text-xs uppercase tracking-widest text-primary">{str('stackKicker', '02 — Stack')}</p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{str('stackHeading', 'Stack')}</h2>
              <p className="mt-1 text-muted-foreground">{str('stackSubheading', 'Grouped by layer, once. Project cards carry their own stack.')}</p>
            </motion.div>
            {appSettings.enableStackMarquee !== false && (
              <div>
                <StackMarquee
                  items={flattenSkills(skillCategories)}
                  label="Tech stack logos"
                  speed={appSettings.stackMarqueeSpeed === 'slow' || appSettings.stackMarqueeSpeed === 'fast' ? appSettings.stackMarqueeSpeed : 'normal'}
                  onSelect={(name) => { setActiveSkill(name); document.getElementById('projects')?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' }) }}
                />
              </div>
            )}
            {appSettings.showStackCategories === true && (
              <SkillsMatrix activeSkills={[]} onSkillToggle={() => {}} categories={skillCategories} interactive={false} />
            )}
          </div>
        </section>
        )}

        {/* WRITING + COURSES — toggle in header blank space, one rail */}
        {appSettings.showWriting !== false && (appSettings.enableBlog !== false || appSettings.enableCourses !== false) && (recentBlogs.length > 0 || courses.length > 0) && (
          <section style={{ order: sectionOrder('writing') }} className="px-4 py-8 sm:py-12">
            <div className="mx-auto max-w-6xl">
              <motion.div {...fadeUp} className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                <div>
                  <p className="font-mono text-xs uppercase tracking-widest text-primary">{str('writingKicker', '03 — Writing')}</p>
                  <h2 className="mt-0.5 text-2xl font-bold tracking-tight sm:text-3xl">{str('writingHeading', 'Writing & courses')}</h2>
                </div>
                <div className="flex items-center gap-1 rounded-full bg-muted/60 p-1" role="group" aria-label="Writing or courses">
                  {([['blog', 'Writing'], ['courses', 'Courses']] as const).map(([tab, label]) => (
                    <button key={tab} type="button" aria-pressed={writingTab === tab} onClick={() => setWritingTab(tab)}
                      className={`min-h-11 rounded-full px-4 text-sm font-medium transition-all sm:min-h-9 ${writingTab === tab ? 'bg-primary text-primary-foreground scale-105' : 'text-muted-foreground'}`}>
                      {label}
                    </button>
                  ))}
                </div>
                <Button variant="ghost" className="ml-auto shrink-0 gap-1" asChild>
                  <Link href={writingTab === 'blog' ? '/blog' : '/courses'}>
                    {writingTab === 'blog' ? str('browseWritingLabel', 'Browse writing') : str('browseCoursesLabel', 'Browse courses')} <ChevronRight className="h-4 w-4" />
                  </Link>
                </Button>
              </motion.div>
              {loading ? <LoadingCards count={3} /> : (
                <ShowcaseRail label={writingTab === 'blog' ? 'Writing' : 'Courses'}>
                  {writingTab === 'blog'
                    ? recentBlogs.slice(0, Math.max(homeBlogCount, 8)).map(blog => (
                        <div key={blog.id} className={railItem}><BlogCard blog={blog} /></div>))
                    : courses.map(course => (
                        <div key={course.id} className={railItem}><CourseCard course={course} /></div>))}
                </ShowcaseRail>
              )}
            </div>
          </section>
        )}

        {/* SNIPPETS RAIL — code, HLD/LLD, designs */}
        {appSettings.showSnippetsRail !== false && appSettings.enableSnippets !== false && snippets.length > 0 && (
          <section style={{ order: sectionOrder('snippets') }} className="px-4 py-8 sm:py-12 bg-muted/20" aria-label="Snippets">
            <div className="mx-auto max-w-6xl">
              <motion.div {...fadeUp} className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="font-mono text-xs uppercase tracking-widest text-primary">{str('snippetsKicker', '04 — Snippets')}</p>
                  <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{str('snippetsHeading', 'Code & designs')}</h2>
                  <p className="mt-1 text-muted-foreground">{str('snippetsSubheading', 'Snippets, HLD/LLD sketches and API designs — swipe through.')}</p>
                </div>
                <Button variant="ghost" className="shrink-0 gap-1" asChild>
                  <Link href="/snippets">{str('allSnippetsLabel', 'All snippets')} <ChevronRight className="h-4 w-4" /></Link>
                </Button>
              </motion.div>
              <ShowcaseRail label="Snippets and designs">
                {snippets.map(snippet => (
                  <Link
                    key={snippet.id}
                    href="/snippets"
                    className={`${railItem} group block border-t border-border/60 py-5 transition-colors hover:border-primary/50`}
                  >
                    <span className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-primary">
                      <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {snippet.type}{snippet.language ? ` · ${snippet.language}` : ''}
                      {snippet.isSample && <SampleBadge />}
                    </span>
                    <span className="mt-2 block text-lg font-semibold leading-snug group-hover:text-primary">
                      {snippet.title}
                    </span>
                    <span className="mt-1.5 line-clamp-2 block text-sm text-muted-foreground">
                      {snippet.description}
                    </span>
                    {snippet.tags && (
                      <span className="mt-3 block font-mono text-[11px] text-muted-foreground">
                        {snippet.tags.split(',').map(tag => `#${tag.trim()}`).filter(Boolean).slice(0, 4).join('  ')}
                      </span>
                    )}
                  </Link>
                ))}
              </ShowcaseRail>
            </div>
          </section>
        )}

        {/* ALSO BUILDING — scrollable app rail, logo click plays preview */}
        {appSettings.showApps !== false && (
        <section style={{ order: sectionOrder('apps') }} className="px-4 py-8 sm:py-12 bg-muted/20" aria-label="Also building">
          <div className="mx-auto max-w-6xl">
            <motion.div {...fadeUp} className="mb-4">
              <p className="font-mono text-xs uppercase tracking-widest text-primary">{str('appsKicker', '05 — Apps')}</p>
              <h2 className="mt-0.5 text-2xl font-bold tracking-tight sm:text-3xl">{str('appsHeading', 'Also building')}</h2>
            </motion.div>
            <ShowcaseRail label="Apps">
              {([
                { id: 'gate', show: appSettings.showGate !== false && (appSettings.enableProjects !== false || !url('gateUrl', '/projects/gate-2027-cs-da').startsWith('/')), name: str('gateName', 'GATE 2027 CS + DA'), sub: str('gateDesc', 'GATE prep tracker — syllabus, PYQs, tests, progress'), logo: safeMediaSrc(str('gateLogoUrl', '')), mark: 'GATE', hue: 'from-emerald-500 to-green-700', href: url('gateUrl', '/projects/gate-2027-cs-da'), video: safeVideoSrc(str('gateVideoUrl', '')) },
                { id: 'gspace', show: appSettings.showGspace !== false, name: str('gspaceName', 'GSpace'), sub: str('gspaceDesc', 'Notes & progress, offline-first'), logo: safeMediaSrc(str('gspaceLogoUrl', '')), mark: 'G', hue: 'from-emerald-400 to-teal-600', href: url('gspaceUrl', GSPACE_URL), video: safeVideoSrc(str('gspaceVideoUrl', '')) },
                { id: 'inkforge', show: appSettings.showMarkdownStudio !== false, name: str('markdownStudioName', 'InkForge'), sub: str('inkforgeDesc', 'Markdown Studio — write .md / .mdx beautifully'), logo: safeMediaSrc(str('inkforgeLogoUrl', '')), mark: '✒', hue: 'from-amber-400 to-orange-600', href: url('markdownStudioUrl', MARKDOWN_STUDIO_URL), video: safeVideoSrc(str('inkforgeVideoUrl', '')) },
                { id: 'gmobilize', show: appSettings.showGmobilize !== false, name: str('gmobilizeName', 'G Mobilize'), sub: str('gmobilizeDesc', 'Every app, one thumb away'), logo: safeMediaSrc(str('gmobilizeLogoUrl', '')), mark: 'GM', hue: 'from-sky-400 to-indigo-600', href: url('gmobilizeUrl', 'https://gokulmobilize.vercel.app/apps/'), video: safeVideoSrc(str('gmobilizeVideoUrl', '')) },
              ]).filter(a => a.show).sort((a, b) => { const o = String(appSettings.appsOrder ?? '').split(',').map(s => s.trim()); const ia = o.indexOf(a.id); const ib = o.indexOf(b.id); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) }).map(app => (
                <div key={app.id} className={`${railItem} group`}>
                  <button type="button" aria-label={app.video ? `${playingApp === app.id ? 'Pause' : 'Play'} ${app.name} preview` : `Open ${app.name}`}
                    onClick={() => {
                      // No preview video: tile opens the app (a fake
                      // play/pause glyph that played nothing was a lie).
                      if (!app.video) {
                        if (app.href.startsWith('/')) window.location.assign(app.href)
                        else window.open(app.href, '_blank', 'noopener,noreferrer')
                        return
                      }
                      setPlayingApp(playingApp === app.id ? '' : app.id)
                    }}
                    className="relative block aspect-video w-full overflow-hidden rounded-3xl text-left">
                    {playingApp === app.id && app.video ? (
                      <video src={app.video} autoPlay muted loop playsInline className="h-full w-full object-cover" />
                    ) : (
                      <span className={`app-logo-tile flex h-full w-full items-center justify-center bg-gradient-to-br ${app.hue} ${playingApp === app.id ? 'is-playing' : ''}`}>
                        {app.logo ? (
                          // eslint-disable-next-line @next/next/no-img-element -- admin app logo
                          <img src={app.logo} alt="" loading="lazy" className="h-24 w-24 object-contain drop-shadow-lg transition-transform duration-500 group-hover:scale-110" />
                        ) : (
                          <span className="px-2 text-center text-5xl font-black sm:text-6xl text-white drop-shadow-lg transition-transform duration-500 group-hover:scale-125 group-hover:-rotate-6">{app.mark}</span>
                        )}
                        <span className="absolute bottom-3 right-3 grid h-11 w-11 place-items-center rounded-full bg-black/35 text-white backdrop-blur">
                          {app.video ? (playingApp === app.id ? '❚❚' : '▶') : <ArrowUpRight className="h-5 w-5" aria-hidden="true" />}
                        </span>
                      </span>
                    )}
                  </button>
                  <a href={app.href} {...(app.href.startsWith('/') ? {} : { target: '_blank', rel: 'noreferrer' })} className="mt-2 flex min-h-11 items-center gap-1.5 font-semibold [overflow-wrap:anywhere] hover:text-primary">
                    {app.name} <ArrowUpRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  </a>
                  <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">{app.sub}</p>
                </div>
              ))}
            </ShowcaseRail>
          </div>
        </section>
        )}

        {/* LATEST VIDEOS — YouTube sync cache */}
        {latestVideos.length > 0 && (
          <section style={{ order: sectionOrder('videos') }} className="px-4 py-8 sm:py-12" aria-label="Latest videos">
            <div className="mx-auto max-w-6xl">
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{str('latestVideosHeading', 'Latest videos')}</h2>
              <div className="mt-6 grid gap-6 sm:grid-cols-3">
                {latestVideos.map((video) => (
                  <a key={video.url} href={video.url} target="_blank" rel="noreferrer" className="group border-t border-border/60 py-4 transition-colors hover:border-primary/50">
                    <span className="text-sm font-semibold group-hover:text-primary">{video.title}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">{str('watchOnYoutubeLabel', 'Watch on YouTube')}</span>
                  </a>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* CONTACT — one clear close */}
        {appSettings.showHomeContact !== false && appSettings.enableContact !== false && (
        <section style={{ order: sectionOrder('contact') }} className="px-4 py-8 sm:py-12">
          <div className="mx-auto max-w-2xl text-center">
            <motion.div {...fadeUp}>
              <h2 className="text-2xl font-bold sm:text-3xl">{str('homeContactHeading', 'Building backend systems that hold up?')}</h2>
              <p className="mt-3 text-muted-foreground">{str('homeContactText', "Let's talk about the system, the trade-offs, and what ships.")}</p>
              <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Button size="lg" asChild>
                  <Link href={url('heroCtaUrl', '/contact')} className="gap-2">{str('heroCtaText', 'Get in Touch')} <ArrowRight className="h-4 w-4" /></Link>
                </Button>
                <Button size="lg" variant="outline" asChild>
                  <a href={safeMailto(str('email', 'gokulsaraswat07@gmail.com')) ?? 'mailto:gokulsaraswat07@gmail.com'} className="gap-2">
                    <Mail className="h-4 w-4" /> {str('emailMeLabel', 'Email me')}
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
