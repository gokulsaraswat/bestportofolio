'use client'

import { useState, useEffect, useMemo } from 'react'
import { motion } from 'framer-motion'
import { Navbar, Footer } from "@/components/site/navbar"
import { ProjectCard, LoadingCards } from '@/components/site/cards'
import { FilterBar, FilterSearch, FilterSelect, MultiFilter, FilterMeta, Pagination, usePageParam } from '@/components/site/list-controls'
import { useAppSettings } from '@/hooks/use-app-settings'
import { paginate } from '@/lib/pagination'
import { mergeSample, SAMPLE_PROJECTS } from '@/lib/sample-content'
import { projectType, sortProjects } from '@/lib/project-type'
import { mergeGateProject } from '@/lib/gate-project'

interface Project {
  id: string; title: string; slug: string; shortDesc: string; banner: string
  website: string; downloadLink: string; repository: string; stack: string
  featured: boolean; createdAt: string; role: string; results: string; complexity: number; videoUrl: string
  isSample?: boolean; writer?: string; tags?: string
}

export default function ProjectsPage() {
  const settings = useAppSettings()
  const str = (key: string, fallback: string) => typeof settings[key] === 'string' && (settings[key] as string).trim() ? (settings[key] as string) : fallback
  const [projects, setProjects] = useState<Project[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [search, setSearch] = useState('')
  const [selectedSkills, setSelectedSkills] = useState<string[]>([])
  const [featuredOnly, setFeaturedOnly] = useState('')
  const [kind, setKind] = useState('')
  const [page, setPage, resetPage] = usePageParam()

  useEffect(() => {
    setLoading(true); setLoadError(false)
    fetch('/api/projects').then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json() }).then(data => { setProjects(Array.isArray(data) ? data : []); setLoading(false) }).catch(() => { setLoadError(true); setLoading(false) })
  }, [reloadKey])

  const allProjects = useMemo(
    () => mergeSample(
      // API down: built-in GATE still lists (detail page already
      // falls back); never when Projects section is switched off.
      loadError && settings.enableProjects !== false ? mergeGateProject(projects) : projects,
      SAMPLE_PROJECTS, settings.showSampleContent !== false) as Project[],
    [projects, settings.showSampleContent, settings.enableProjects, loadError],
  )

  const allSkills = useMemo(() =>
    [...new Set(allProjects.flatMap(p => {
      try {
        const parsed: unknown = JSON.parse(p.stack)
        return Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === 'string' && !!s.trim()) : []
      } catch { return [] }
    }))].sort()
  , [allProjects])

  const handleSkillToggle = (skill: string) => {
    resetPage()
    setSelectedSkills(prev => {
      if (prev.includes(skill)) return prev.filter(s => s !== skill)
      if (prev.length >= 5) return prev
      return [...prev, skill]
    })
  }

  const filtered = sortProjects(allProjects, settings.projectOrder).filter(p => {
    const haystack = `${p.title} ${p.shortDesc} ${p.tags ?? ''} ${p.writer ?? ''} ${p.stack}`.toLowerCase()
    const matchSearch = search.trim().toLowerCase().split(/\s+/).filter(Boolean).every((token) => haystack.includes(token))
    const matchFeatured = featuredOnly !== 'featured' || p.featured
    const matchKind = !kind || projectType(p.role) === kind
    const matchSkills = selectedSkills.length === 0 || (() => {
      try {
        const parsed: unknown = JSON.parse(p.stack || '[]')
        const stack = Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === 'string') : []
        return selectedSkills.every(sel => stack.some(s => s.toLowerCase().includes(sel.toLowerCase())))
      } catch { return false }
    })()
    return matchSearch && matchFeatured && matchKind && matchSkills
  })

  const pageSize = typeof settings.listPageSize === 'number' ? settings.listPageSize : 9
  const paged = settings.enablePagination === false
    ? { items: filtered, page: 1, totalPages: 1 }
    : paginate(filtered, page, pageSize)
  const hasFilters = !!(search || selectedSkills.length > 0 || featuredOnly || kind)
  const clearFilters = () => { setSearch(''); setSelectedSkills([]); setFeaturedOnly(''); setKind(''); resetPage() }

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 px-4 pb-10 pt-20">
        <div className="mx-auto max-w-6xl">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-2 flex flex-wrap items-baseline gap-x-3">
            <h1 className="text-3xl font-bold sm:text-4xl">{str('projectsPageHeading', 'Projects')}</h1>
            <p className="text-sm text-muted-foreground">{str('projectsPageSubheading', 'A curated selection of my work — quality over quantity')}</p>
          </motion.div>

          {settings.showListFilters !== false && (
            <FilterBar label="Filter projects">
              <FilterSearch
                value={search}
                onChange={(v) => { setSearch(v); resetPage() }}
                placeholder={str('projectsSearchPlaceholder', 'Search')}
                label="Search projects"
              />
              <div className="flex shrink-0 rounded-full bg-muted p-1" role="group" aria-label="Office or personal projects">
                {([['', 'All'], ['office', '🏢 Office'], ['personal', '🧑‍💻 Personal']] as const).map(([value, label]) => (
                  <button key={value || 'all'} type="button" aria-pressed={kind === value}
                    onClick={() => { setKind(value); resetPage() }}
                    className={`min-h-11 whitespace-nowrap rounded-full px-3 text-xs font-semibold transition-all active:scale-95 ${kind === value ? 'bg-primary text-primary-foreground shadow' : 'text-muted-foreground'}`}>
                    {label}
                  </button>
                ))}
              </div>
              <FilterSelect
                label="Filter by featured"
                value={featuredOnly}
                onChange={(v) => { setFeaturedOnly(v); resetPage() }}
                options={[{ value: '', label: 'All projects' }, { value: 'featured', label: 'Featured only' }]}
              />
              <MultiFilter
                label="Skills"
                options={allSkills}
                selected={selectedSkills}
                onToggle={handleSkillToggle}
                onClear={() => { setSelectedSkills([]); resetPage() }}
                max={5}
              />
              <FilterMeta count={filtered.length} noun="project" onClear={hasFilters ? clearFilters : undefined} />
            </FilterBar>
          )}

          {loading ? <LoadingCards count={6} /> : loadError && allProjects.length === 0 ? (
            <div className="border-y border-dashed border-border px-4 py-12 text-center" role="alert">
              <p className="text-muted-foreground">Couldn&apos;t load right now. Check your connection and try again.</p>
              <button onClick={() => setReloadKey(k => k + 1)} className="mt-2 inline-flex min-h-11 items-center px-4 text-sm font-medium text-primary hover:underline">{str('retryLabel', 'Retry')}</button>
            </div>
          ) : paged.items.length > 0 ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {paged.items.map((project, i) => (
                  <motion.div key={project.id} className="min-w-0" initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.05, duration: 0.4 }}>
                    <ProjectCard project={project} />
                  </motion.div>
                ))}
              </div>
              <Pagination page={paged.page} totalPages={paged.totalPages} onPage={setPage} />
            </>
          ) : (
            <div className="border-y border-dashed border-border px-4 py-12 text-center">
              <p className="text-muted-foreground">{hasFilters ? str('projectsNoMatchText', 'No projects match your filters.') : str('projectsEmptyText', 'No projects yet — check back soon.')}</p>
              {hasFilters && (
                <button onClick={clearFilters} className="mt-2 inline-flex min-h-11 items-center text-sm text-primary hover:underline">{str('clearFiltersLabel', 'Clear all filters')}</button>
              )}
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  )
}
