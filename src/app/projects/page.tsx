'use client'

import { useState, useEffect, useMemo } from 'react'
import { motion } from 'framer-motion'
import { Search, X } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Navbar, Footer } from "@/components/site/navbar"
import { PageTransition } from "@/components/site/page-transition"
import { ProjectCard, LoadingCards } from '@/components/site/cards'

interface Project {
  id: string; title: string; slug: string; shortDesc: string; banner: string
  website: string; downloadLink: string; repository: string; stack: string
  featured: boolean; createdAt: string; role: string; results: string; complexity: number; videoUrl: string
}

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [search, setSearch] = useState('')
  const [selectedSkills, setSelectedSkills] = useState<string[]>([])

  useEffect(() => {
    setLoading(true); setLoadError(false)
    fetch('/api/projects').then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json() }).then(data => { setProjects(Array.isArray(data) ? data : []); setLoading(false) }).catch(() => { setLoadError(true); setLoading(false) })
  }, [reloadKey])

  const allSkills = useMemo(() =>
    // Non-array / non-string stack values crashed the chip render
    // (React cannot render an object child).
    [...new Set(projects.flatMap(p => {
      try {
        const parsed: unknown = JSON.parse(p.stack)
        return Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === 'string' && !!s.trim()) : []
      } catch { return [] }
    }))]
  , [projects])

  const handleSkillToggle = (skill: string) => {
    setSelectedSkills(prev => {
      if (prev.includes(skill)) return prev.filter(s => s !== skill)
      if (prev.length >= 5) return prev
      return [...prev, skill]
    })
  }

  const filtered = projects.filter(p => {
    const matchSearch = !search || p.title.toLowerCase().includes(search.toLowerCase()) || p.shortDesc.toLowerCase().includes(search.toLowerCase())
    const matchSkills = selectedSkills.length === 0 || (() => {
      try {
        const parsed: unknown = JSON.parse(p.stack || '[]')
        const stack = Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === 'string') : []
        return selectedSkills.every(sel => stack.some(s => s.toLowerCase().includes(sel.toLowerCase())))
      } catch { return false }
    })()
    return matchSearch && matchSkills
  })

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 py-20 px-4">
        <div className="mx-auto max-w-6xl">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
            <h1 className="text-3xl font-bold sm:text-4xl">Projects</h1>
            <p className="mt-2 text-muted-foreground">A curated selection of my work — quality over quantity</p>
          </motion.div>

          {/* Search */}
          <div className="mb-4">
            <div className="relative max-w-md">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Search projects..." aria-label="Search projects" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
              {search && <button type="button" aria-label="Clear search" className="absolute right-0 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center text-muted-foreground hover:text-foreground" onClick={() => setSearch('')}><X className="h-4 w-4" /></button>}
            </div>
          </div>

          {/* Skill Filters - multi select, max 5 */}
          <div className="mb-8 space-y-3">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span>Filter by skills</span>
              {selectedSkills.length > 0 && (
                <span className="text-xs">({selectedSkills.length}/5 selected)</span>
              )}
            </div>
            {/* Selected skills badges */}
            {selectedSkills.length > 0 && (
              <div className="filter-row flex items-center gap-1.5 overflow-x-auto pb-1">
                {selectedSkills.map(skill => (
                  <Badge key={skill} variant="default" className="gap-1 pr-1 text-xs">
                    {skill}
                    <button type="button" aria-label={`Remove skill filter ${skill}`} onClick={() => handleSkillToggle(skill)} className="ml-0.5 inline-flex h-3.5 w-3.5 items-center justify-center rounded-full hover:bg-primary-foreground/20 transition-colors">
                      <X className="h-2.5 w-2.5" />
                    </button>
                  </Badge>
                ))}
                <button onClick={() => setSelectedSkills([])} className="text-xs text-primary hover:underline ml-1">Clear all</button>
                <span className="text-xs text-muted-foreground ml-auto">{filtered.length} project{filtered.length !== 1 ? 's' : ''} found</span>
              </div>
            )}
            {/* All skill chips */}
            <div className="filter-row flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label="Filter by skills">
              {allSkills.map(skill => {
                const isSelected = selectedSkills.includes(skill)
                return (
                  <button
                    key={skill}
                    onClick={() => handleSkillToggle(skill)}
                    disabled={!isSelected && selectedSkills.length >= 5}
                    aria-pressed={isSelected}
                    className={`min-h-9 shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                      isSelected
                        ? 'border-primary bg-primary text-primary-foreground'
                        : selectedSkills.length >= 5
                          ? 'opacity-40 cursor-not-allowed'
                          : 'hover:border-primary/50'
                    }`}
                  >
                    {skill}
                  </button>
                )
              })}
            </div>
          </div>

          {loading ? <LoadingCards count={6} /> : loadError ? (
            <div className="border-y border-dashed border-border px-4 py-12 text-center" role="alert">
              <p className="text-muted-foreground">Couldn&apos;t load right now. Check your connection and try again.</p>
              <button onClick={() => setReloadKey(k => k + 1)} className="mt-2 inline-flex min-h-11 items-center px-4 text-sm font-medium text-primary hover:underline">Retry</button>
            </div>
          ) : filtered.length > 0 ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((project, i) => (
                <motion.div key={project.id} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.05, duration: 0.4 }}>
                  <ProjectCard project={project} />
                </motion.div>
              ))}
            </div>
          ) : (
            <div className="border-y border-dashed border-border px-4 py-12 text-center">
              <p className="text-muted-foreground">{search || selectedSkills.length > 0 ? 'No projects match your filters.' : 'No projects yet. Add them from the admin panel!'}</p>
              {(search || selectedSkills.length > 0) && (
                <button onClick={() => { setSearch(''); setSelectedSkills([]) }} className="mt-2 text-sm text-primary hover:underline">Clear all filters</button>
              )}
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  )
}