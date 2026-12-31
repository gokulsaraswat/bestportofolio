'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTheme } from 'next-themes'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { Menu, Sun, Moon, Github, Linkedin, Twitter, Mail, Settings, Home, FolderKanban, Newspaper, GraduationCap, User, Code2, Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { GlobalSearch } from '@/components/site/global-search'
import { NotificationBell } from '@/components/site/notification-bell'
import { useMounted } from '@/hooks/use-mounted'
import { useAppSettings } from '@/hooks/use-app-settings'
import { safeHref } from '@/lib/safe-url'
import { useLanguage } from '@/hooks/use-language'
export { Footer } from '@/components/site/footer'

const SECTION_SETTING: Record<string, string> = {
  '/projects': 'enableProjects',
  '/blog': 'enableBlog',
  '/courses': 'enableCourses',
  '/snippets': 'enableSnippets',
  '/contact': 'enableContact',
  '/about': 'enableAbout',
}

// Labels/order are admin-editable (Settings → Site copy); defaults here.
const navLinks = [
  { id: 'home', href: '/', label: 'Home', labelKey: 'navHomeLabel' },
  { id: 'about', href: '/about', label: 'About', labelKey: 'navAboutLabel' },
  { id: 'projects', href: '/projects', label: 'Projects', labelKey: 'navProjectsLabel' },
  { id: 'blog', href: '/blog', label: 'Blog', labelKey: 'navBlogLabel' },
  { id: 'courses', href: '/courses', label: 'Courses', labelKey: 'navCoursesLabel' },
  { id: 'snippets', href: '/snippets', label: 'Snippets', labelKey: 'navSnippetsLabel' },
  { id: 'contact', href: '/contact', label: 'Contact', labelKey: 'navContactLabel' },
] as const

// Phone thumb nav: the four primary destinations + More (full menu).
// Section toggles still apply; More is always present so every page
// stays reachable even if an admin hides a section.
const navIcons: Record<string, typeof Home> = {
  '/': Home, '/about': User, '/projects': FolderKanban, '/blog': Newspaper,
  '/courses': GraduationCap, '/snippets': Code2, '/contact': Send,
}
const bottomLinks = navLinks

// Fallbacks only; hrefs come from admin settings (githubUrl etc.).
const socialLinks = [
  { key: 'githubUrl', href: 'https://github.com/gokulsaraswat', label: 'GitHub', icon: Github, hover: 'text-foreground' },
  { key: 'linkedinUrl', href: 'https://www.linkedin.com/in/gokulsaraswat', label: 'LinkedIn', icon: Linkedin, hover: 'text-[#0A66C2]' },
  { key: 'twitterUrl', href: 'https://x.com/gokulsaraswat', label: 'X.com', icon: Twitter, hover: 'text-foreground' },
  { key: 'email', href: 'mailto:gokulsaraswat07@gmail.com', label: 'Email', icon: Mail, hover: 'text-[#EA4335]' },
] as const

/**
 * Nav name (Ft): full name on home; on other pages (or after scroll)
 * it playfully collapses to jumping initials — "Gokul Saraswat" -> "GS".
 * navNameStyle setting pins full/initials; reduced motion = plain swap.
 */
function AnimatedSiteName({ name, initialsOnly }: { name: string; initialsOnly: boolean }) {
  const reduceMotion = useReducedMotion()
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || name
  if (reduceMotion) {
    return <span className="truncate">{initialsOnly ? initials : name}</span>
  }
  return (
    <span className="relative inline-flex min-w-0 items-center" aria-label={name}>
      <AnimatePresence mode="wait" initial={false}>
        {initialsOnly ? (
          <motion.span
            key="initials"
            className="inline-flex items-baseline"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6, y: -6 }}
            transition={{ type: 'spring', stiffness: 500, damping: 18 }}
            aria-hidden="true"
          >
            {initials.split('').map((letter, i) => (
              <motion.span
                key={i}
                className={i === 1 ? 'text-primary' : undefined}
                animate={{ y: [0, -5, 0, -2, 0], rotate: [0, i === 0 ? -6 : 6, 0] }}
                transition={{ duration: 0.9, delay: i * 0.12, repeat: Infinity, repeatDelay: 2.6, ease: 'easeInOut' }}
              >
                {letter}
              </motion.span>
            ))}
          </motion.span>
        ) : (
          <motion.span
            key="full"
            className="truncate"
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 8 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            aria-hidden="true"
          >
            {name}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  )
}

export function Navbar() {
  const { t } = useLanguage()
  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  // resolvedTheme, not theme: with enableSystem the stored value can be
  // "system", and comparing that to "dark" is always false. The toggle then
  // set the theme to the mode already being displayed, so the first click
  // did nothing and the button looked dead (issue #1).
  const { resolvedTheme, setTheme } = useTheme()
  const mounted = useMounted()
  const pathname = usePathname()
  const appSettings = useAppSettings()
  const siteName = typeof appSettings.name === 'string' && appSettings.name ? appSettings.name : 'Gokul Saraswat'
  const resolvedSocials = socialLinks
    .map((s) => {
      const raw = appSettings[s.key]
      const candidate = typeof raw === 'string' && raw.trim()
        ? (s.key === 'email' && !raw.startsWith('mailto:') ? `mailto:${raw.trim()}` : raw)
        : s.href
      return { ...s, href: safeHref(candidate) ?? s.href }
    })
    .filter((s) => s.href)
  // Admin section toggles (profile-settings) hide nav entries when
  // explicitly off; unset keeps today's behaviour.
  const ordered = (list: readonly (typeof navLinks)[number][], orderKey: string) => {
    const order = String(appSettings[orderKey] ?? '').split(',').map((s) => s.trim()).filter(Boolean)
    return [...list].sort((a, b) => {
      const ia = order.indexOf(a.id); const ib = order.indexOf(b.id)
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib)
    })
  }
  const labelOf = (link: (typeof navLinks)[number]) => {
    const custom = appSettings[link.labelKey]
    // Custom admin label wins verbatim; default still translates.
    return typeof custom === 'string' && custom.trim() && custom.trim() !== link.label
      ? custom.trim() : t(link.label)
  }
  const visibleLinks = ordered(navLinks, 'navOrder').filter((link) => {
    const key = SECTION_SETTING[link.href]
    return !key || appSettings[key] !== false
  })
  const visibleBottomLinks = ordered(bottomLinks, 'bottomNavOrder')
    .filter((link) => {
      const key = SECTION_SETTING[link.href]
      return !key || appSettings[key] !== false
    })
    .slice(0, 4)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Lock body scroll when mobile menu is open
  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => { document.body.style.overflow = '' }
  }, [mobileOpen])

  // Close menu on route change
  useEffect(() => {
    setMobileOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!mobileOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mobileOpen])

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname === href || pathname?.startsWith(`${href}/`)

  const isDark = resolvedTheme === 'dark'

  const toggleTheme = useCallback(() => {
    try { localStorage.removeItem('portfolio-theme-from-default') } catch { /* noop */ }
    setTheme(isDark ? 'light' : 'dark')
  }, [isDark, setTheme])

  const announcement =
    appSettings.showAnnouncement === true &&
    typeof appSettings.announcementText === 'string' &&
    appSettings.announcementText.trim()
      ? appSettings.announcementText
      : ''
  // Announcement text wraps on phones: its real height (not a fixed
  // 44px) offsets the fixed header and pushes page content down via
  // --announcement-h, or the bar covered the header/page title.
  const announcementRef = useRef<HTMLDivElement>(null)
  const [announcementH, setAnnouncementH] = useState(0)
  useEffect(() => {
    const el = announcementRef.current
    if (!announcement || !el) {
      setAnnouncementH(0)
      document.documentElement.style.removeProperty('--announcement-h')
      return
    }
    const apply = () => {
      setAnnouncementH(el.offsetHeight)
      document.documentElement.style.setProperty('--announcement-h', `${el.offsetHeight}px`)
    }
    apply()
    const ro = new ResizeObserver(apply)
    ro.observe(el)
    return () => {
      ro.disconnect()
      document.documentElement.style.removeProperty('--announcement-h')
    }
  }, [announcement])
  return (
    <>
      {announcement && (
        <div ref={announcementRef} className="fixed inset-x-0 top-0 z-[55] flex min-h-11 items-center justify-center bg-primary px-4 text-center text-xs font-medium text-primary-foreground">
          {safeHref(appSettings.announcementUrl) ? (
            <a href={safeHref(appSettings.announcementUrl)!} className="inline-flex min-h-11 items-center underline-offset-2 hover:underline">{announcement}</a>
          ) : (
            announcement
          )}
        </div>
      )}
      <header style={{ top: announcementH }} className={`fixed left-0 right-0 z-50 transition-all duration-300 ${scrolled ? 'glass border-b shadow-sm' : 'bg-transparent'}`}>
        <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" aria-label={`${siteName} — home`} className="inline-flex min-h-11 min-w-0 items-center gap-2 text-lg font-bold tracking-tight transition-opacity hover:opacity-80">
            {typeof appSettings.logoUrl === 'string' && safeHref(appSettings.logoUrl) ? (
              // eslint-disable-next-line @next/next/no-img-element -- admin logo URL
              <img src={safeHref(appSettings.logoUrl)!} alt="" className="h-7 w-7 shrink-0 rounded-lg object-contain" />
            ) : (
            <motion.span
              className="h-2 w-2 shrink-0 rounded-full bg-primary"
              aria-hidden="true"
              animate={pathname !== '/' ? { scale: [1, 1.5, 1] } : { scale: 1 }}
              transition={{ duration: 0.9, repeat: pathname !== '/' ? Infinity : 0, repeatDelay: 2.6 }}
            />
            )}
            <AnimatedSiteName
              name={siteName}
              initialsOnly={
                appSettings.navNameStyle === 'initials' ||
                (appSettings.navNameStyle !== 'full' && (pathname !== '/' || scrolled))
              }
            />
          </Link>

          <div className="hidden md:flex items-center gap-1">
            {visibleLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                aria-current={isActive(link.href) ? 'page' : undefined}
                className={`whitespace-nowrap rounded-md px-2 py-2 text-[13px] font-medium transition-colors hover:bg-accent lg:px-3 lg:text-sm ${isActive(link.href) ? 'text-primary' : 'text-muted-foreground hover:text-foreground'}`}
              >
                {labelOf(link)}
              </Link>
            ))}
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            {appSettings.showSearch !== false && <GlobalSearch />}
            {appSettings.showNotifications === true && <NotificationBell />}
            {mounted && appSettings.allowThemeToggle !== false && (
              <Button variant="ghost" size="icon" className="h-11 w-11 md:h-9 md:w-9" data-theme-toggle onClick={toggleTheme} aria-label="Toggle theme">
                {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </Button>
            )}


            {appSettings.showVisitorSettingsButton !== false && (
            <Button
              variant="ghost"
              size="icon"
              className="h-11 w-11 md:h-9 md:w-9"
              aria-label="Display settings"
              onClick={() => window.dispatchEvent(new CustomEvent('open-visitor-settings'))}
            >
              <Settings className="h-4 w-4" />
            </Button>
            )}

            {appSettings.showAdminLogin !== false && (
              <Link href="/admin" aria-label="Sign in" title="Sign in"
                className="hidden h-9 w-9 items-center justify-center rounded-full text-xs text-muted-foreground/50 transition-all hover:scale-125 hover:text-primary md:inline-flex">
                {typeof appSettings.adminLoginLabel === 'string' && appSettings.adminLoginLabel.trim() ? appSettings.adminLoginLabel.trim().slice(0, 4) : '✦'}
              </Link>
            )}
            {/* Mobile menu trigger */}
            <Button variant="ghost" size="icon" className="h-11 w-11 md:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu" aria-expanded={mobileOpen}>
              <Menu className="h-5 w-5" />
            </Button>
          </div>
        </nav>
      </header>

      {/* Full-screen animated mobile navigation */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            className="fixed inset-0 z-[60] md:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          >
            {/* Backdrop */}
            <motion.div
              className="glass absolute inset-0"
              initial={{ clipPath: 'circle(0% at 100% 0%)' }}
              animate={{ clipPath: 'circle(150% at 100% 0%)' }}
              exit={{ clipPath: 'circle(0% at 100% 0%)' }}
              transition={{ duration: 0.5, ease: [0.76, 0, 0.24, 1] }}
            />

            {/* Content — tap outside the links to close; no label, no cross, no borders */}
            <div className="relative h-full flex flex-col" onClick={() => setMobileOpen(false)}>
              <nav aria-label="More" className="flex-1 overflow-y-auto px-5 py-8 flex flex-col justify-center" onClick={e => e.stopPropagation()}>
                {visibleLinks.map((link, i) => {
                  const active = isActive(link.href)
                  return (
                    <motion.div
                      key={link.href}
                      initial={{ opacity: 0, x: 40 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.1 + i * 0.06, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <Link
                        href={link.href}
                        onClick={() => setMobileOpen(false)}
                        className="group flex min-h-14 items-center gap-4 py-2"
                      >
                        {(() => { const Icon = navIcons[link.href] ?? Home; return (
                          <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl transition-transform group-active:scale-90 ${active ? 'bg-primary text-primary-foreground' : 'bg-primary/10 text-primary'}`}>
                            <Icon className="h-6 w-6" aria-hidden="true" />
                          </span>) })()}
                        <span className={`text-2xl font-semibold transition-colors ${active ? 'text-primary' : 'text-foreground group-hover:text-primary'}`}>
                          {labelOf(link)}
                        </span>
                      </Link>
                    </motion.div>
                  )
                })}
              </nav>

              {/* Footer: theme toggle + socials */}
              <motion.div
                className="px-5 py-6 flex items-center justify-between" onClick={e => e.stopPropagation()}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 + visibleLinks.length * 0.06 + 0.1, duration: 0.4 }}
              >
                <div className="flex items-center gap-3">
                  {appSettings.showNavSocials !== false && resolvedSocials.map((s) => (
                    <a key={s.label} href={s.href} target={s.href.startsWith('http') ? '_blank' : undefined} rel="noreferrer" className={`inline-flex h-11 w-11 items-center justify-center rounded-full transition-transform hover:scale-110 ${s.hover}`} aria-label={s.label}>
                      <s.icon className="h-5 w-5" />
                    </a>
                  ))}
                </div>
                {appSettings.showAdminLogin !== false && (
                  <Link href="/admin" onClick={() => setMobileOpen(false)} aria-label="Sign in"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full text-sm text-muted-foreground/50">
                    {typeof appSettings.adminLoginLabel === 'string' && appSettings.adminLoginLabel.trim() ? appSettings.adminLoginLabel.trim().slice(0, 4) : '✦'}
                  </Link>
                )}
                {mounted && (
                  <Button variant="outline" size="icon" className="h-11 w-11 rounded-full" onClick={toggleTheme} aria-label="Toggle theme">
                    {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                  </Button>
                )}
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Phone-first thumb navigation: fixed bottom bar, safe-area aware.
          Chat/music/back-to-top float above it (see their bottom offsets);
          footer clearance is in globals.css. Hidden from md up, where the
          top bar carries every link, and while the full menu is open. */}
      {!mobileOpen && appSettings.showBottomNav !== false && (
        <nav
          aria-label="Primary"
          className="glass fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom)] md:hidden"
        >
          <div className="mx-auto flex max-w-md items-stretch">
            {visibleBottomLinks.map((link) => {
              const active = isActive(link.href)
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                    active ? 'text-primary' : 'text-muted-foreground active:text-foreground'
                  }`}
                >
                  {(() => { const Icon = navIcons[link.href] ?? Home; return <Icon className="h-5 w-5" aria-hidden="true" /> })()}
                  {labelOf(link)}
                  <span
                    aria-hidden="true"
                    className={`h-1 w-1 rounded-full ${active ? 'bg-primary' : 'bg-transparent'}`}
                  />
                </Link>
              )
            })}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open full menu"
              aria-expanded={mobileOpen}
              className="flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-muted-foreground transition-colors active:text-foreground"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
              More
              <span aria-hidden="true" className="h-1 w-1 rounded-full bg-transparent" />
            </button>
          </div>
        </nav>
      )}
    </>
  )
}
