'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTheme } from 'next-themes'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { Menu, X, Sun, Moon, Github, Linkedin, Twitter, Mail, ArrowUpRight, Settings, Home, FolderKanban, Newspaper, GraduationCap } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { GlobalSearch } from '@/components/site/global-search'
import { NotificationBell } from '@/components/site/notification-bell'
import { useMounted } from '@/hooks/use-mounted'
import { useAppSettings } from '@/hooks/use-app-settings'
import { safeHref } from '@/lib/safe-url'
export { Footer } from '@/components/site/footer'

const SECTION_SETTING: Record<string, string> = {
  '/projects': 'enableProjects',
  '/blog': 'enableBlog',
  '/courses': 'enableCourses',
  '/snippets': 'enableSnippets',
  '/contact': 'enableContact',
  '/about': 'enableAbout',
}

const navLinks = [
  { href: '/', label: 'Home', desc: 'Start here' },
  { href: '/about', label: 'About', desc: 'My story & experience' },
  { href: '/projects', label: 'Projects', desc: 'Things I have built' },
  { href: '/blog', label: 'Blog', desc: 'Articles & notes' },
  { href: '/courses', label: 'Courses', desc: 'Learning paths' },
  { href: '/snippets', label: 'Snippets', desc: 'Reusable code' },
  { href: '/contact', label: 'Contact', desc: 'Get in touch' },
]

// Phone thumb nav: the four primary destinations + More (full menu).
// Section toggles still apply; More is always present so every page
// stays reachable even if an admin hides a section.
const bottomLinks = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/projects', label: 'Projects', icon: FolderKanban },
  { href: '/blog', label: 'Blog', icon: Newspaper },
  { href: '/courses', label: 'Courses', icon: GraduationCap },
]

// Fallbacks only; hrefs come from admin settings (githubUrl etc.).
const socialLinks = [
  { key: 'githubUrl', href: 'https://github.com/gokulsaraswat', label: 'GitHub', icon: Github, hover: 'hover:text-foreground' },
  { key: 'linkedinUrl', href: 'https://www.linkedin.com/in/gokulsaraswat', label: 'LinkedIn', icon: Linkedin, hover: 'hover:text-[#0A66C2]' },
  { key: 'twitterUrl', href: 'https://x.com/gokulsaraswat', label: 'X.com', icon: Twitter, hover: 'hover:text-foreground dark:hover:text-white' },
  { key: 'email', href: 'mailto:gokulsaraswat07@gmail.com', label: 'Email', icon: Mail, hover: 'hover:text-[#EA4335]' },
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
  const visibleLinks = navLinks.filter((link) => {
    const key = SECTION_SETTING[link.href]
    return !key || appSettings[key] !== false
  })
  const visibleBottomLinks = bottomLinks.filter((link) => {
    const key = SECTION_SETTING[link.href]
    return !key || appSettings[key] !== false
  })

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
  return (
    <>
      {announcement && (
        <div className="fixed inset-x-0 top-0 z-[55] flex min-h-11 items-center justify-center bg-primary px-4 text-center text-xs font-medium text-primary-foreground">
          {safeHref(appSettings.announcementUrl) ? (
            <a href={safeHref(appSettings.announcementUrl)!} className="inline-flex min-h-11 items-center underline-offset-2 hover:underline">{announcement}</a>
          ) : (
            announcement
          )}
        </div>
      )}
      <header className={`fixed ${announcement ? 'top-11' : 'top-0'} left-0 right-0 z-50 transition-all duration-300 ${scrolled ? 'glass border-b shadow-sm' : 'bg-transparent'}`}>
        <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" aria-label={`${siteName} — home`} className="inline-flex min-h-11 min-w-0 items-center gap-2 text-lg font-bold tracking-tight transition-opacity hover:opacity-80">
            <motion.span
              className="h-2 w-2 shrink-0 rounded-full bg-primary"
              aria-hidden="true"
              animate={pathname !== '/' ? { scale: [1, 1.5, 1] } : { scale: 1 }}
              transition={{ duration: 0.9, repeat: pathname !== '/' ? Infinity : 0, repeatDelay: 2.6 }}
            />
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
                className={`px-3 py-2 text-sm font-medium transition-colors rounded-md hover:bg-accent ${isActive(link.href) ? 'text-primary' : 'text-muted-foreground hover:text-foreground'}`}
              >
                {link.label}
              </Link>
            ))}
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            {appSettings.showSearch !== false && <GlobalSearch />}
            {appSettings.showNotifications !== false && <NotificationBell />}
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

            {/* Content */}
            <div className="relative h-full flex flex-col">
              {/* Top bar */}
              <div className="flex items-center justify-between px-5 h-16 border-b">
                <span className="text-lg font-bold tracking-tight">Menu</span>
                <Button variant="ghost" size="icon" className="h-11 w-11" onClick={() => setMobileOpen(false)} aria-label="Close menu">
                  <X className="h-5 w-5" />
                </Button>
              </div>

              {/* Nav links with staggered entrance */}
              <nav className="flex-1 overflow-y-auto px-5 py-8 flex flex-col justify-center">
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
                        className="group flex items-center justify-between py-3 border-b border-border/50"
                      >
                        <div className="flex items-baseline gap-3">
                          <span className="text-xs font-mono text-muted-foreground/60 tabular-nums">
                            {String(i + 1).padStart(2, '0')}
                          </span>
                          <span className={`text-2xl font-semibold transition-colors ${active ? 'text-primary' : 'text-foreground group-hover:text-primary'}`}>
                            {link.label}
                          </span>
                        </div>
                        <ArrowUpRight className="h-5 w-5 text-muted-foreground opacity-0 -translate-x-2 transition-all duration-300 group-hover:opacity-100 group-hover:translate-x-0" />
                      </Link>
                    </motion.div>
                  )
                })}
              </nav>

              {/* Footer: theme toggle + socials */}
              <motion.div
                className="px-5 py-6 border-t flex items-center justify-between"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 + visibleLinks.length * 0.06 + 0.1, duration: 0.4 }}
              >
                <div className="flex items-center gap-3">
                  {resolvedSocials.map((s) => (
                    <a key={s.label} href={s.href} target={s.href.startsWith('http') ? '_blank' : undefined} rel="noreferrer" className={`inline-flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-primary ${s.hover}`} aria-label={s.label}>
                      <s.icon className="h-5 w-5" />
                    </a>
                  ))}
                </div>
                {mounted && (
                  <Button variant="outline" size="icon" className="h-9 w-9" onClick={toggleTheme} aria-label="Toggle theme">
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
                  <link.icon className="h-5 w-5" aria-hidden="true" />
                  {link.label}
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
