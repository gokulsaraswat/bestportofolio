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
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from '@/components/ui/sheet'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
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


function ThemeToggle() {
  const { theme, setTheme } = useTheme()
 const [mounted, setMounted] = useState(false)

React.useEffect(() => {
  const timeout = setTimeout(() => setMounted(true), 0)
  return () => clearTimeout(timeout)
}, [])

if (!mounted) {
  return (
    <Button variant="ghost" size="icon" className="h-9 w-9">
      <Sun className="h-4 w-4" />
    </Button>
  )
}

  return (
    <TooltipProvider delayDuration={0}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 text-muted-foreground hover:text-foreground"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            <span className="sr-only">Toggle theme</span>
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          <p>Toggle {theme === 'dark' ? 'light' : 'dark'} mode</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}

function SidebarContent({
  activeSection,
  onNavigate,
  onLogout,
  items,
}: {
  activeSection: Section
  onNavigate: (section: Section) => void
  onLogout: () => void
  items: NavItem[]
}) {
  const [filter, setFilter] = useState('')
  // Pinned sections (device-local, star toggles): pinned float to the
  // top in pin order; every section stays listed and reachable.
  const [pins, setPins] = useState<Section[]>([])
  React.useEffect(() => {
    try {
      const raw: unknown = JSON.parse(localStorage.getItem('portfolio-admin-pins') || '[]')
      if (Array.isArray(raw)) {
        const valid = new Set(items.map((i) => i.id))
        setPins(raw.filter((id): id is Section => typeof id === 'string' && valid.has(id as Section)))
      }
    } catch { /* storage blocked */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const togglePin = (id: Section) => {
    setPins((prev) => {
      const next = prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
      try { localStorage.setItem('portfolio-admin-pins', JSON.stringify(next)) } catch { /* noop */ }
      return next
    })
  }
  const orderedItems = [
    ...pins.map((id) => items.find((i) => i.id === id)).filter((i): i is NavItem => Boolean(i)),
    ...items.filter((i) => !pins.includes(i.id)),
  ]
  const visibleItems = orderedItems.filter((item) =>
    item.label.toLowerCase().includes(filter.trim().toLowerCase()),
  )
  return (
    <div className="glass flex h-full flex-col text-card-foreground">
      <div className="flex items-center gap-3 px-4 py-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
          <ShieldCheck className="h-5 w-5 text-primary-foreground" />
        </div>
        <div className="flex flex-col">
          <span className="text-sm font-semibold leading-tight">Studio ✨</span>
          <span className="text-xs text-muted-foreground">Gokul Saraswat</span>
        </div>
      </div>

      <Separator />

      <div className="px-3 pt-3">
        <label className="relative block">
          <span className="sr-only">Filter admin sections</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            type="search"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Find a section"
            className="min-h-11 w-full rounded-full border border-border bg-background/60 pl-9 pr-11 text-sm outline-none placeholder:text-muted-foreground focus:border-primary/60"
          />
          {filter && (
            <button
              type="button"
              aria-label="Clear section filter"
              onClick={() => setFilter('')}
              className="absolute right-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          )}
        </label>
      </div>
      <ScrollArea className="flex-1 px-3 py-3">
        <nav aria-label="Sections" className="flex flex-col gap-0.5">
          {visibleItems.length === 0 && (
            <p role="status" className="px-3 py-4 text-sm text-muted-foreground">
              No section matches “{filter}”.
            </p>
          )}
          {visibleItems.map((item) => {
            const isActive = activeSection === item.id
            const pinned = pins.includes(item.id)
            return (
              <div key={item.id} className="flex items-center gap-0.5">
                <button
                  onClick={() => onNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-full px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                  }`}
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
                <button
                  type="button"
                  onClick={() => togglePin(item.id)}
                  aria-pressed={pinned}
                  aria-label={pinned ? `Unpin ${item.label}` : `Pin ${item.label} to top`}
                  title={pinned ? 'Unpin section' : 'Pin section to top'}
                  className={`grid h-11 w-9 shrink-0 place-items-center rounded-full transition-colors hover:bg-accent ${
                    pinned ? 'text-primary' : 'text-muted-foreground/50 hover:text-primary'
                  }`}
                >
                  <Star className="h-4 w-4" fill={pinned ? 'currentColor' : 'none'} aria-hidden />
                </button>
              </div>
            )
          })}
        </nav>
      </ScrollArea>

      <Separator />

      <div className="flex items-center gap-2 p-3">
        <ThemeToggle />
        <TooltipProvider delayDuration={0}>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="flex-1 justify-start gap-2 text-muted-foreground hover:text-destructive"
                onClick={onLogout}
              >
                <LogOut className="h-4 w-4" />
                <span>Logout</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>Logout</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
    </div>
  )
}

const pageVariants = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -12 },
}


  const pageTransition: Transition = {
    type: 'tween',
    ease: 'easeInOut',
    duration: 0.2,
  }

export function AdminLayout({ onLogout, role = 'admin', permissions }: { onLogout: () => void; role?: string; permissions?: string[] }) {
  const [activeSection, setActiveSection] = useState<Section>('dashboard')
  const [mobileOpen, setMobileOpen] = useState(false)

  const filteredNavItems = navItems.filter(item => hasPermission(role, item.id, permissions as AdminSection[] | undefined))

  const canAccess = useCallback(
    (section: string) =>
      hasPermission(role, section as AdminSection, permissions as AdminSection[] | undefined),
    [role, permissions],
  )
  const handleNavigate = (section: string) => {
    // Single choke point: dashboard cards/quick actions must not open
    // sections the role lacks (nav already filters; APIs also block).
    if (!canAccess(section)) return
    setActiveSection(section as Section)
    setMobileOpen(false)
  }

  const renderContent = () => {
    switch (activeSection) {
      case 'dashboard':
        // return <AdminDashboard onNavigate={handleNavigate} canAccess={canAccess} /> Error as AdminDashboard expects a function that takes a string, but handleNavigate expects a Section type. We can cast the section to Section type to fix this.
        return <AdminDashboard onNavigate={handleNavigate} canAccess={canAccess} />
      case 'blogs':
        return <BlogManager />
      case 'blog-ideas':
        return <BlogIdeasManager />
      case 'projects':
        return <ProjectManager />
      case 'courses':
        return <CourseManager />
      case 'snippets':
        return <SnippetManager />
      case 'logs':
        return <OperationLogsViewer />
      case 'messages':
        return <MessageManager />
      case 'comments':
        return <CommentManager />
      case 'todos':
        return <TodoManager />
      case 'rag-bot':
        return <RagSettings />
      case 'backup':
        return <BackupManager />
      case 'users':
        return <UserManager />
      case 'settings':
        return <ProfileSettings />
      default:
        return <AdminDashboard onNavigate={handleNavigate} canAccess={canAccess} />
    }
  }

  const sectionTitle = filteredNavItems.find((item) => item.id === activeSection)?.label ?? 'Dashboard'

  return (
    <div className="flex h-dvh overflow-hidden bg-background">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r lg:block">
        <SidebarContent
          activeSection={activeSection}
          onNavigate={handleNavigate}
          onLogout={onLogout}
          items={filteredNavItems}
        />
      </aside>

      {/* Mobile Sidebar */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="fixed left-3 top-3 z-40 h-11 w-11 lg:hidden"
          >
            <Menu className="h-5 w-5" />
            <span className="sr-only">Toggle menu</span>
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="w-64 p-0">
          <SheetTitle className="sr-only">Navigation Menu</SheetTitle>
          <SidebarContent
            activeSection={activeSection}
            onNavigate={handleNavigate}
            onLogout={onLogout}
            items={filteredNavItems}
          />
        </SheetContent>
      </Sheet>

      {/* Main Content */}
      <main className="flex-1 overflow-hidden">
        <div className="h-full overflow-y-auto">
          <div className="mx-auto max-w-6xl px-4 pb-32 pt-6 sm:px-6 lg:px-8 lg:pb-10">
            {/* Header */}
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="mb-6 flex items-center gap-3"
            >
              <div className="lg:hidden w-11 shrink-0" />
              <div className="flex items-center gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="text-2xl font-bold tracking-tight">{sectionTitle}</h1>
                    {role !== 'owner' && role !== 'admin' && (
                      <Badge variant="secondary" className="text-xs">
                        {roleLabel(role)}
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Manage your portfolio content
                  </p>
                </div>
              </div>
            </motion.div>

            {/* Page Content */}
            <AnimatePresence mode="wait">
              <motion.div
                key={activeSection}
                variants={pageVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                transition={pageTransition}
              >
                {renderContent()}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </main>
    </div>
  )
}