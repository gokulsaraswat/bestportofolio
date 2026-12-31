'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useAppSettings } from '@/hooks/use-app-settings'
import { Github, Linkedin, Twitter, Mail, Youtube } from 'lucide-react'
import { Footer as SharedFooter, type FooterColumn, type FooterSocial } from '@gokulsaraswat/ui'
import { safeHref } from '@/lib/safe-url'

// Column titles/labels/URLs/order inputs are admin settings (Site copy);
// built inside the component from settings, defaults = previous copy.
function buildColumns(s: Record<string, unknown>): FooterColumn[] {
  const str = (k: string, d: string) => typeof s[k] === 'string' && (s[k] as string).trim() ? (s[k] as string).trim() : d
  const href = (k: string, d: string) => safeHref(str(k, d)) ?? d
  const cols: FooterColumn[] = [
    { title: str('footerExploreTitle', 'Explore'), links: [
      { label: str('navHomeLabel', 'Home'), href: '/' },
      { label: str('navProjectsLabel', 'Projects'), href: '/projects' },
      { label: str('navBlogLabel', 'Blog'), href: '/blog' },
    ] },
    { title: str('footerLearnTitle', 'Learn'), links: [
      { label: str('navCoursesLabel', 'Courses'), href: '/courses' },
      { label: str('navSnippetsLabel', 'Snippets'), href: '/snippets' },
    ] },
  ]
  if (s.showFooterApps !== false) {
    const apps: Record<string, { label: string; href: string; show: boolean }> = {
      gate: { label: str('gateName', 'GATE 2027 CS + DA'), href: href('gateUrl', '/projects/gate-2027-cs-da'), show: s.showGate !== false },
      gspace: { label: str('gspaceName', 'GSpace'), href: href('gspaceUrl', 'https://g-space-mauve.vercel.app/'), show: s.showGspace !== false },
      gmobilize: { label: str('gmobilizeName', 'G Mobilize'), href: href('gmobilizeUrl', 'https://gokulmobilize.vercel.app/apps/'), show: s.showGmobilize !== false },
      inkforge: { label: str('markdownStudioName', 'InkForge'), href: href('markdownStudioUrl', 'https://gokulsaraswat.github.io/Markdown-studio/'), show: s.showMarkdownStudio !== false },
    }
    const order = String(s.appsOrder ?? '').split(',').map((x) => x.trim()).filter((x) => x in apps)
    const ids = [...order, ...Object.keys(apps).filter((id) => !order.includes(id))]
    cols.push({ title: str('footerAppsTitle', 'Apps'),
      links: ids.filter((id) => apps[id].show).map((id) => ({ label: apps[id].label, href: apps[id].href })) })
  }
  return cols
}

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
  const columns = buildColumns(settings as Record<string, unknown>)
  const columnsWithSaved: FooterColumn[] = columns.map((column, idx) =>
    idx === 1 && settings.enableReadingList !== false
      ? { ...column, links: [...column.links, { label: readingListTitle, href: '/saved' }] }
      : column,
  )
  const visibleColumns = columnsWithSaved
    .map((column) => ({
      ...column,
      links: column.links.filter((link) => {
        if (link.href === '/admin' && settings.showAdminLink === false) return false
        const key = SECTION_SETTING[link.href]
        if (key && settings[key] === false) return false
        // GATE app link defaults to the project detail: hide it with
        // Projects off (an external live-Space URL stays).
        if (link.href.startsWith('/projects/') && settings.enableProjects === false) return false
        return true
      }),
    }))
    .filter((column) => column.links.length > 0)
  const footerRole =
    typeof settings.footerRole === 'string' && settings.footerRole.trim() ? settings.footerRole.trim() : 'Developer'
  const footerText =
    typeof settings.footerText === 'string' && settings.footerText.trim()
      ? settings.footerText
      : (typeof settings.footerTagline === 'string' && settings.footerTagline.trim()
          ? settings.footerTagline
          : '{role} — Java / Spring Boot. APIs and services that stay up when traffic doesn\'t stay down.')
          .replaceAll('{role}', footerRole)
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
        socials={settings.showFooterSocials === false ? [] : socials}
        linkComponent={Link}
      />
      {settings.showAdminLogin !== false && (
        <div className="pb-2 text-center">
          <Link href="/admin" aria-label="Sign in" className="inline-flex min-h-11 min-w-11 items-center justify-center text-xs text-muted-foreground/40 transition-all hover:scale-125 hover:text-primary">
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
