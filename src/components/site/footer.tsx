'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useAppSettings } from '@/hooks/use-app-settings'
import { Github, Linkedin, Twitter, Mail, Youtube } from 'lucide-react'
import { Footer as SharedFooter, type FooterColumn, type FooterSocial } from '@gokulsaraswat/ui'
import { safeHref } from '@/lib/safe-url'

const columns: FooterColumn[] = [
  {
    title: 'Explore',
    links: [
      { label: 'Home', href: '/' },
      { label: 'Projects', href: '/projects' },
      { label: 'Blog', href: '/blog' },
    ],
  },
  {
    title: 'Learn',
    links: [
      { label: 'Courses', href: '/courses' },
      { label: 'Snippets', href: '/snippets' },
    ],
  },
  {
    // Verified from gokulmobilize hub config; Markdown Studio link only (paused).
    title: 'Apps',
    links: [
      { label: 'GSpace', href: 'https://g-space-mauve.vercel.app/' },
      { label: 'G Mobilize', href: 'https://gokulmobilize.vercel.app/apps/' },
      { label: 'InkForge', href: 'https://gokulsaraswat.github.io/Markdown-studio/' },
    ],
  },
]

const iconClass = 'h-4 w-4'
// Fallbacks only; hrefs come from admin settings.
const socialDefs = [
  { key: 'githubUrl', label: 'GitHub', href: 'https://github.com/gokulsaraswat', icon: <Github className={`${iconClass} text-foreground`} /> },
  { key: 'linkedinUrl', label: 'LinkedIn', href: 'https://www.linkedin.com/in/gokulsaraswat', icon: <Linkedin className={`${iconClass} text-[#0A66C2]`} /> },
  { key: 'youtube', label: 'YouTube', href: 'https://www.youtube.com/@gokulsaraswat', icon: <Youtube className={`${iconClass} text-[#FF0000]`} /> },
  { key: 'twitterUrl', label: 'X.com', href: 'https://x.com/gokulsaraswat', icon: <Twitter className={`${iconClass} text-foreground`} /> },
  { key: 'email', label: 'Email', href: 'mailto:gokulsaraswat07@gmail.com', icon: <Mail className={`${iconClass} text-[#EA4335]`} /> },
] as const

const SECTION_SETTING: Record<string, string> = {
  '/projects': 'enableProjects',
  '/blog': 'enableBlog',
  '/courses': 'enableCourses',
  '/snippets': 'enableSnippets',
  '/contact': 'enableContact',
}

export function Footer() {
  const settings = useAppSettings()
  const [visitorCount, setVisitorCount] = useState<number | null>(null)

  useEffect(() => {
    if (settings.showVisitorCount !== true) return
    let cancelled = false
    void (async () => {
      try {
        const counted = sessionStorage.getItem('visit-counted')
        const res = await fetch('/api/visit', { method: counted ? 'GET' : 'POST' })
        if (!counted) sessionStorage.setItem('visit-counted', '1')
        const data = res.ok ? await res.json() : null
        if (!cancelled && data?.enabled) setVisitorCount(Number(data.count) || 0)
      } catch { /* counter is decorative */ }
    })()
    return () => { cancelled = true }
  }, [settings.showVisitorCount])

  const socials: FooterSocial[] = socialDefs.map((s) => {
    const raw = settings[s.key]
    const candidate = typeof raw === 'string' && raw.trim()
      ? (s.key === 'email' && !raw.trim().startsWith('mailto:') ? `mailto:${raw.trim()}` : raw.trim())
      : s.href
    // Same guard as the navbar: a stored javascript:/mailto:?cc= value
    // must never reach the shared footer's anchors.
    return { label: s.label, href: safeHref(candidate) ?? s.href, icon: s.icon }
  })

  let githubStats: { publicRepos?: number; followers?: number } | null = null
  if (settings.showGithubStats === true && typeof settings.githubStatsCache === 'string' && settings.githubStatsCache) {
    try {
      const parsed: unknown = JSON.parse(settings.githubStatsCache)
      // Shape-guard: a stored {"publicRepos":{}} crashed every page's
      // footer (object as React child); non-finite counts read as 0.
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const p = parsed as Record<string, unknown>
        const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0)
        githubStats = { publicRepos: num(p.publicRepos), followers: num(p.followers) }
      }
    } catch { githubStats = null }
  }
  const readingListTitle =
    typeof settings.readingListTitle === 'string' && settings.readingListTitle.trim()
      ? settings.readingListTitle.trim().slice(0, 40)
      : 'Saved for later'
  const columnsWithSaved: FooterColumn[] = columns.map((column) =>
    column.title === 'Learn' && settings.enableReadingList !== false
      ? { ...column, links: [...column.links, { label: readingListTitle, href: '/saved' }] }
      : column,
  )
  const visibleColumns = columnsWithSaved
    .map((column) => ({
      ...column,
      links: column.links.filter((link) => {
        if (link.href === '/admin' && settings.showAdminLink === false) return false
        const key = SECTION_SETTING[link.href]
        return !key || settings[key] !== false
      }),
    }))
    .filter((column) => column.links.length > 0)
  const footerRole =
    typeof settings.footerRole === 'string' && settings.footerRole.trim() ? settings.footerRole.trim() : 'Developer'
  const footerText =
    typeof settings.footerText === 'string' && settings.footerText.trim()
      ? settings.footerText
      : `${footerRole} — Java / Spring Boot. APIs and services that stay up when traffic doesn't stay down.`
  const copyrightName =
    typeof settings.copyrightName === 'string' && settings.copyrightName.trim()
      ? settings.copyrightName
      : 'Gokul Saraswat'
  return (
    <>
      <SharedFooter
        siteName={copyrightName}
        tagline={footerText}
        columns={visibleColumns}
        socials={socials}
        linkComponent={Link}
      />
      {settings.showAdminLogin !== false && (
        <div className="pb-2 text-center">
          <Link href="/admin" aria-label="Admin login" className="inline-flex min-h-11 min-w-11 items-center justify-center text-xs text-muted-foreground/40 transition-all hover:scale-125 hover:text-primary">
            {typeof settings.adminLoginLabel === 'string' && settings.adminLoginLabel.trim() ? settings.adminLoginLabel.trim().slice(0, 4) : '✦'}
          </Link>
        </div>
      )}
      {(visitorCount !== null || githubStats) && (
        <div className="border-t px-4 py-3 text-center text-xs text-muted-foreground">
          {githubStats && (
            <span>GitHub: {githubStats.publicRepos ?? 0} public repos · {githubStats.followers ?? 0} followers</span>
          )}
          {githubStats && visitorCount !== null && <span> · </span>}
          {visitorCount !== null && <span>{visitorCount.toLocaleString()} visits</span>}
        </div>
      )}
    </>
  )
}
