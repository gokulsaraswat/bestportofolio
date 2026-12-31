'use client'

import React, { useCallback, useState } from 'react'
import { motion, AnimatePresence, type Transition } from 'framer-motion'
import { useTheme } from 'next-themes'
import {
  LayoutDashboard,
  FileText,
  FolderKanban,
  GraduationCap,
  Mail,
  Settings,
  LogOut,
  Menu,
  Moon,
  Sun,
  ShieldCheck,
  Database,
  CheckSquare,
  Users,
  Bot,
  Code2,
  ScrollText,
  Lightbulb,
  MessageSquare,
  Search,
  Star,
  X,
  Eye,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from '@/components/ui/sheet'
import { Separator } from '@/components/ui/separator'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { AdminDashboard } from './admin-dashboard'
import { BlogManager } from './blog-manager'
import { ProjectManager } from './project-manager'
import { CourseManager } from './course-manager'
import { MessageManager } from './message-manager'
import { ProfileSettings } from './profile-settings'
import { BackupManager } from './backup-manager'
import { TodoManager } from './todo-manager'
import { UserManager } from './user-manager'
import { RagSettings } from './rag-settings'
import { SnippetManager } from './snippet-manager'
import { CommentManager } from './comment-manager'
import OperationLogsViewer from "./operation-logs-viewer";
import { BlogIdeasManager } from './blog-ideas-manager'
import { hasPermission, roleLabel, type AdminSection } from '@/lib/permissions'

type Section = 'dashboard' | 'blogs' | 'blog-ideas' | 'projects' | 'courses' | 'snippets' | 'messages' | 'comments' | 'todos' | 'backup' | 'rag-bot' | 'users' | 'settings' | 'logs';

interface NavItem {
  id: Section
  label: string
  icon: React.ElementType
}

const navItems: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'blogs', label: 'Blogs', icon: FileText },
  { id: 'blog-ideas', label: 'Blog Ideas', icon: Lightbulb },
  { id: 'projects', label: 'Projects', icon: FolderKanban },
  { id: 'courses', label: 'Courses', icon: GraduationCap },
  { id: 'snippets', label: 'Snippets', icon: Code2 },
  { id: 'logs', label: 'Logs', icon: ScrollText },
  { id: 'messages', label: 'Messages', icon: Mail },
  { id: 'comments', label: 'Comments', icon: MessageSquare },
  { id: 'todos', label: 'Todos', icon: CheckSquare },
  { id: 'rag-bot', label: 'AI Chat Bot', icon: Bot },
  { id: 'backup', label: 'Backup', icon: Database },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'settings', label: 'Settings', icon: Settings },
]


import { SitePreview } from './site-preview'


function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  React.useEffect(() => {
    const timeout = setTimeout(() => setMounted(true), 0)
    return () => clearTimeout(timeout)
  }, [])
  if (!mounted) {
    return (
      <Button variant="ghost" size="icon" className="h-9 w-9" aria-label="Toggle theme">
        <Sun className="h-4 w-4" />
      </Button>
    )
  }
  return (
    <TooltipProvider delayDuration={0}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="icon" className="h-9 w-9 text-muted-foreground hover:text-foreground"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            <span className="sr-only">Toggle theme</span>
          </Button>
        </TooltipTrigger>
        <TooltipContent><p>Toggle {theme === 'dark' ? 'light' : 'dark'} mode</p></TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}

function SidebarContent({
  activeSection, onNavigate, onLogout, items, rail = false,
  initialSearchOpen = false, onClose, onSearchEscape,
}: {
  activeSection: Section
  onNavigate: (section: Section) => void
  onLogout: () => void
  items: NavItem[]
  rail?: boolean
  /** Only after an explicit search tap (tablet rail overlay). */
  initialSearchOpen?: boolean
  onClose?: () => void
  /** Escape with an empty filter in the rail overlay: close the
      overlay itself, not just this instance's search field. */
  onSearchEscape?: () => void
}) {
  // Search is opt-in only: never rendered (hence never auto-focused by
  // the drawer) until the admin taps the search icon. Ft bug: opening
  // nav auto-opened search/keyboard because Radix focuses the first
  // focusable element, which was this input.
  const [searchOpen, setSearchOpen] = useState(initialSearchOpen)
  const railSearchRef = React.useRef<HTMLButtonElement>(null)
  // Closing the rail overlay unmounts the focused search field:
  // hand focus back to the rail search button, not <body>.
  const closeRailSearch = () => {
    setSearchOpen(false)
    requestAnimationFrame(() => railSearchRef.current?.focus())
  }
  const [filter, setFilter] = useState('')
  const [pins, setPins] = useState<Section[]>([])
  React.useEffect(() => {
    try {
      const raw: unknown = JSON.parse(localStorage.getItem('portfolio-admin-pins') || '[]')
      if (Array.isArray(raw)) {
        const valid = new Set(items.map((i) => i.id))
        // Dedupe: a duplicated stored pin rendered the section twice
        // (duplicate React keys) in every sidebar instance.
        setPins([...new Set(raw.filter((id): id is Section => typeof id === 'string' && valid.has(id as Section)))])
      }
    } catch { /* storage blocked */ }
    // Rail + laptop + drawer instances are all mounted: a pin in one
    // must reorder the others now, not after reload.
    const onPins = (e: Event) => {
      const next = (e as CustomEvent<Section[]>).detail
      if (Array.isArray(next)) setPins(next)
    }
    window.addEventListener('portfolio-admin-pins', onPins)
    return () => window.removeEventListener('portfolio-admin-pins', onPins)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const togglePin = (id: Section) => {
    const next = pins.includes(id) ? pins.filter((p) => p !== id) : [...pins, id]
    setPins(next)
    try { localStorage.setItem('portfolio-admin-pins', JSON.stringify(next)) } catch { /* noop */ }
    window.dispatchEvent(new CustomEvent('portfolio-admin-pins', { detail: next }))
  }
  const orderedItems = [
    ...pins.map((id) => items.find((i) => i.id === id)).filter((i): i is NavItem => Boolean(i)),
    ...items.filter((i) => !pins.includes(i.id)),
  ]
  // Token-AND: "ai bot" / "blog ideas" word order must still match.
  const filterTokens = filter.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const visibleItems = orderedItems.filter((item) =>
    filterTokens.every((token) => item.label.toLowerCase().includes(token)),
  )
  const content = (
    <div className="glass flex h-full min-h-0 flex-col text-card-foreground">
      <div className={`flex items-center gap-2.5 px-3 py-3 ${rail ? 'justify-center px-2' : ''}`}>
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary">
          <ShieldCheck className="h-4.5 w-4.5 text-primary-foreground" />
        </div>
        {!rail && (
          <div className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-sm font-semibold">Studio</span>
            <span className="block truncate text-[11px] text-muted-foreground">Gokul Saraswat</span>
          </div>
        )}
        {onClose && (
          <button type="button" aria-label="Close menu" onClick={onClose}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-accent">
            <X className="h-4 w-4" aria-hidden />
          </button>
        )}
        {!rail && (
          <button type="button" aria-label={searchOpen ? 'Hide section search' : 'Search sections'}
            aria-expanded={searchOpen}
            onClick={() => { setSearchOpen((v) => !v); if (searchOpen) setFilter('') }}
            className={`grid h-9 w-9 shrink-0 place-items-center rounded-full hover:bg-accent ${searchOpen ? 'text-primary' : 'text-muted-foreground'}`}>
            <Search className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>
      {rail && (
        <button type="button" ref={railSearchRef} aria-label="Search sections" aria-expanded={searchOpen}
          onClick={() => setSearchOpen(true)}
          className="mx-auto mb-1 grid h-10 w-10 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-accent hover:text-foreground">
          <Search className="h-[18px] w-[18px]" aria-hidden />
        </button>
      )}
      <Separator />
      {!rail && searchOpen && (
        <div className="px-2.5 pt-2.5">
          <label className="relative block">
            <span className="sr-only">Filter admin sections</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input type="search" autoFocus value={filter} onChange={(e) => setFilter(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); if (filter) setFilter(''); else if (onSearchEscape) onSearchEscape(); else setSearchOpen(false) } }}
              placeholder="Find a section"
              className="h-10 w-full rounded-full border border-border bg-background/60 pl-9 pr-10 text-sm outline-none placeholder:text-muted-foreground focus:border-primary/60" />
            {filter && (
              <button type="button" aria-label="Clear section filter" onClick={() => setFilter('')}
                className="absolute right-1 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground">
                <X className="h-4 w-4" aria-hidden />
              </button>
            )}
          </label>
        </div>
      )}
      <nav aria-label="Sections"
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-2 [scrollbar-width:thin]">
        <div className="flex flex-col gap-0.5">
          {visibleItems.length === 0 && (
            <p role="status" className="px-2 py-3 text-[13px] text-muted-foreground">
              No section matches “{filter}”.
            </p>
          )}
          {visibleItems.map((item) => {
            const isActive = activeSection === item.id
            const pinned = pins.includes(item.id)
            if (rail) {
              return (
                <button key={item.id} type="button" onClick={() => onNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined} aria-label={item.label} title={item.label}
                  className={`mx-auto grid h-10 w-10 place-items-center rounded-xl transition-colors ${
                    isActive ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'}`}>
                  <item.icon className="h-[18px] w-[18px]" aria-hidden />
                </button>
              )
            }
            return (
              <div key={item.id} className="group flex items-center gap-0.5">
                <button type="button" onClick={() => onNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex h-10 min-w-0 flex-1 items-center gap-2.5 rounded-xl px-2.5 text-[13px] font-medium transition-colors lg:h-9 ${
                    isActive ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'}`}>
                  <item.icon className="h-4 w-4 shrink-0" aria-hidden />
                  <span className="truncate">{item.label}</span>
                  {pinned && <Star className="ml-auto h-3 w-3 shrink-0 opacity-70" fill="currentColor" aria-hidden />}
                </button>
                <button type="button" onClick={() => togglePin(item.id)} aria-pressed={pinned}
                  aria-label={pinned ? `Unpin ${item.label}` : `Pin ${item.label} to top`}
                  title={pinned ? 'Unpin section' : 'Pin section to top'}
                  className={`grid h-9 w-7 shrink-0 place-items-center rounded-full transition-opacity hover:bg-accent focus-visible:opacity-100 ${
                    pinned ? 'text-primary opacity-100' : 'text-muted-foreground/60 opacity-0 hover:text-primary group-hover:opacity-100 max-lg:opacity-60'}`}>
                  <Star className="h-3.5 w-3.5" fill={pinned ? 'currentColor' : 'none'} aria-hidden />
                </button>
              </div>
            )
          })}
        </div>
      </nav>
      <Separator />
      <div className={`flex items-center gap-1 p-2 ${rail ? 'flex-col' : ''}`}>
        <ThemeToggle />
        <Button variant="ghost" size="sm" onClick={onLogout} aria-label="Logout" title="Logout"
          className={`h-9 gap-2 text-muted-foreground hover:text-destructive ${rail ? 'w-9 px-0' : 'flex-1 justify-start px-2'}`}>
          <LogOut className="h-4 w-4" aria-hidden />
          {!rail && <span className="text-[13px]">Logout</span>}
        </Button>
      </div>
    </div>
  )
  // Tablet rail has no room for a search field: explicit tap opens a
  // full sidebar overlay (search already open from that tap, never
  // auto-opened on arrival); navigating or X/Escape closes it.
  if (rail && searchOpen) {
    return (
      <>
        {content}
        <button type="button" aria-label="Close section search" onClick={closeRailSearch}
          className="fixed inset-0 z-40 cursor-default bg-black/30" />
        <div className="fixed inset-y-0 left-14 z-50 w-[min(17rem,calc(100vw-3.5rem))] border-r shadow-2xl"
          role="dialog" aria-label="Search sections"
          onKeyDown={(e) => { if (e.key === 'Escape') closeRailSearch() }}>
          <SidebarContent activeSection={activeSection} items={items} onLogout={onLogout}
            initialSearchOpen onClose={closeRailSearch} onSearchEscape={closeRailSearch}
            onNavigate={(s) => { setSearchOpen(false); onNavigate(s) }} />
        </div>
      </>
    )
  }
  return content
}

const pageVariants = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -8 },
}
const pageTransition: Transition = { type: 'tween', ease: 'easeInOut', duration: 0.18 }

/** Public page that best previews each admin section. */
const SECTION_PREVIEW: Partial<Record<Section, string>> = {
  blogs: '/blog', 'blog-ideas': '/blog', projects: '/projects', courses: '/courses',
  snippets: '/snippets', settings: '/', dashboard: '/', messages: '/contact',
  comments: '/blog', todos: '/saved',
}
const BOTTOM_NAV: Section[] = ['dashboard', 'blogs', 'projects', 'messages']

export function AdminLayout({ onLogout, role = 'admin', permissions }: { onLogout: () => void; role?: string; permissions?: string[] }) {
  const [activeSection, setActiveSection] = useState<Section>('dashboard')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const previewBtnRef = React.useRef<HTMLButtonElement>(null)
  const closePreview = useCallback(() => {
    setPreviewOpen(false)
    requestAnimationFrame(() => previewBtnRef.current?.focus())
  }, [])

  const filteredNavItems = navItems.filter(item => hasPermission(role, item.id, permissions as AdminSection[] | undefined))
  const canAccess = useCallback(
    (section: string) => hasPermission(role, section as AdminSection, permissions as AdminSection[] | undefined),
    [role, permissions],
  )
  const handleNavigate = (section: string) => {
    if (!canAccess(section)) return
    setActiveSection(section as Section)
    setMobileOpen(false)
    window.scrollTo({ top: 0 })
  }

  // A role with no granted sections (or whose grants changed) must
  // not land on the Dashboard it cannot access.
  const effectiveSection: Section | null =
    filteredNavItems.find((i) => i.id === activeSection)?.id ?? filteredNavItems[0]?.id ?? null
  const renderContent = () => {
    if (!effectiveSection) {
      return (
        <div className="py-16 text-center">
          <p className="text-sm font-medium">No sections are available for your account yet.</p>
          <p className="mt-1 text-[13px] text-muted-foreground">Ask the site owner to grant you a section, or log out below.</p>
        </div>
      )
    }
    switch (effectiveSection) {
      case 'dashboard': return <AdminDashboard onNavigate={handleNavigate} canAccess={canAccess} />
      case 'blogs': return <BlogManager />
      case 'blog-ideas': return <BlogIdeasManager />
      case 'projects': return <ProjectManager />
      case 'courses': return <CourseManager />
      case 'snippets': return <SnippetManager />
      case 'logs': return <OperationLogsViewer />
      case 'messages': return <MessageManager />
      case 'comments': return <CommentManager />
      case 'todos': return <TodoManager />
      case 'rag-bot': return <RagSettings />
      case 'backup': return <BackupManager />
      case 'users': return <UserManager />
      case 'settings': return <ProfileSettings />
      default: return <AdminDashboard onNavigate={handleNavigate} canAccess={canAccess} />
    }
  }

  React.useEffect(() => {
    if (!previewOpen) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closePreview() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [previewOpen, closePreview])

  const sectionTitle = filteredNavItems.find((item) => item.id === effectiveSection)?.label ?? 'Studio'
  const bottomItems = BOTTOM_NAV
    .map((id) => filteredNavItems.find((i) => i.id === id))
    .filter((i): i is NavItem => Boolean(i))

  return (
    // Natural document scroll (no h-dvh/overflow-hidden trap): the page
    // itself scrolls on every device; sidebars are sticky. Ft bug:
    // dashboard was not scrollable inside the nested overflow shell.
    <div className="admin-shell flex min-h-dvh bg-background">
      {/* Tablet icon rail */}
      <aside className="sticky top-0 hidden h-dvh w-14 shrink-0 border-r md:block lg:hidden">
        <SidebarContent rail activeSection={effectiveSection ?? activeSection} onNavigate={handleNavigate}
          onLogout={onLogout} items={filteredNavItems} />
      </aside>
      {/* Laptop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 border-r lg:block">
        <SidebarContent activeSection={effectiveSection ?? activeSection} onNavigate={handleNavigate}
          onLogout={onLogout} items={filteredNavItems} />
      </aside>

      <div className="min-w-0 flex-1">
        {/* Compact glass top bar: one line, icon-first */}
        <header className="glass sticky top-0 z-40 border-b">
          <div className="mx-auto flex h-12 max-w-6xl items-center gap-1.5 px-3 sm:px-5">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="h-9 w-9 md:hidden" aria-label="Open sections menu">
                  <Menu className="h-5 w-5" aria-hidden />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" showClose={false} className="w-[min(17rem,85vw)] p-0"
                onOpenAutoFocus={(e) => e.preventDefault()}>
                <SheetTitle className="sr-only">Navigation Menu</SheetTitle>
                <SidebarContent activeSection={effectiveSection ?? activeSection} onNavigate={handleNavigate}
                  onLogout={onLogout} items={filteredNavItems}
                  onClose={() => setMobileOpen(false)} />
              </SheetContent>
            </Sheet>
            <h1 className="min-w-0 truncate text-[15px] font-semibold tracking-tight">{sectionTitle}</h1>
            {role !== 'owner' && role !== 'admin' && (
              <Badge variant="secondary" className="shrink-0 text-[11px]">{roleLabel(role)}</Badge>
            )}
            <button type="button" ref={previewBtnRef} onClick={() => setPreviewOpen(true)}
              className="ml-auto inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
              aria-label="Preview site">
              <Eye className="h-4 w-4" aria-hidden /><span className="max-sm:sr-only">Preview</span>
            </button>
            <span className="md:hidden"><ThemeToggle /></span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl px-3 pb-24 pt-3 sm:px-5 sm:pt-4 md:pb-10">
          <AnimatePresence mode="wait">
            <motion.div key={effectiveSection ?? 'none'} variants={pageVariants} initial="initial"
              animate="animate" exit="exit" transition={pageTransition}>
              {renderContent()}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Phone thumb nav: 4 primary + More (all 14 sections in drawer) */}
      <nav aria-label="Primary" className="glass fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom)] md:hidden">
        <div className="mx-auto flex max-w-md items-stretch justify-around px-1">
          {bottomItems.map((item) => {
            const isActive = effectiveSection === item.id
            return (
              <button key={item.id} type="button" onClick={() => handleNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex h-[52px] min-w-14 flex-col items-center justify-center gap-0.5 rounded-xl px-2 text-[10px] font-medium ${
                  isActive ? 'text-primary' : 'text-muted-foreground'}`}>
                <item.icon className="h-5 w-5" aria-hidden />
                <span className="leading-none">{item.label}</span>
              </button>
            )
          })}
          <button type="button" onClick={() => setMobileOpen(true)} aria-label="All sections"
            className="flex h-[52px] min-w-14 flex-col items-center justify-center gap-0.5 rounded-xl px-2 text-[10px] font-medium text-muted-foreground">
            <Menu className="h-5 w-5" aria-hidden />
            <span className="leading-none">More</span>
          </button>
        </div>
      </nav>

      {previewOpen && (
        <div className="fixed inset-0 z-[70] flex flex-col bg-background" role="dialog" aria-modal="true" aria-label="Site preview">
          <SitePreview initialPath={(effectiveSection && SECTION_PREVIEW[effectiveSection]) || '/'} onClose={closePreview} autoFocusClose />
        </div>
      )}
    </div>
  )
}
