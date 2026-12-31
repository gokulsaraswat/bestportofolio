'use client'

import { useState, useEffect, useMemo } from 'react'
import { motion } from 'framer-motion'
import { Navbar, Footer } from "@/components/site/navbar"
import { CourseCard, LoadingCards } from '@/components/site/cards'
import { FilterBar, FilterSearch, FilterSelect, FilterMeta, Pagination, usePageParam } from '@/components/site/list-controls'
import { useAppSettings } from '@/hooks/use-app-settings'
import { paginate } from '@/lib/pagination'
import { mergeSample, SAMPLE_COURSES } from '@/lib/sample-content'

interface Course { id: string; title: string; slug: string; description: string; banner: string; _count?: { chapters: number }; isSample?: boolean }

export default function CoursesPage() {
  const settings = useAppSettings()
  const str = (key: string, fallback: string) => typeof settings[key] === 'string' && (settings[key] as string).trim() ? (settings[key] as string) : fallback
  const [courses, setCourses] = useState<Course[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('')
  const [page, setPage, resetPage] = usePageParam()

  useEffect(() => {
    setLoading(true); setLoadError(false)
    fetch('/api/courses').then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json() }).then(data => { setCourses(Array.isArray(data) ? data : []); setLoading(false) }).catch(() => { setLoadError(true); setLoading(false) })
  }, [reloadKey])

  const allCourses = useMemo(
    () => mergeSample(courses, SAMPLE_COURSES, settings.showSampleContent !== false) as Course[],
    [courses, settings.showSampleContent],
  )

  const filtered = useMemo(() => {
    const matched = allCourses.filter(c =>
      !search ||
      c.title.toLowerCase().includes(search.toLowerCase()) ||
      c.description.toLowerCase().includes(search.toLowerCase()),
    )
    if (sort === 'chapters') return [...matched].sort((a, b) => (b._count?.chapters ?? 0) - (a._count?.chapters ?? 0))
    if (sort === 'title') return [...matched].sort((a, b) => a.title.localeCompare(b.title))
    return matched
  }, [allCourses, search, sort])

  const pageSize = typeof settings.listPageSize === 'number' ? settings.listPageSize : 9
  const paged = settings.enablePagination === false
    ? { items: filtered, page: 1, totalPages: 1 }
    : paginate(filtered, page, pageSize)
  const hasFilters = !!(search || sort)
  const clearFilters = () => { setSearch(''); setSort(''); resetPage() }

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 px-4 pb-10 pt-20">
        <div className="mx-auto max-w-6xl">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-5">
            <h1 className="text-3xl font-bold sm:text-4xl">{str('coursesPageHeading', 'Courses')}</h1>
            <p className="mt-1 text-muted-foreground">{str('coursesPageSubheading', "Structured learning paths I've created")}</p>
          </motion.div>

          {settings.showListFilters !== false && (
            <FilterBar label="Filter courses">
              <FilterSearch
                value={search}
                onChange={(v) => { setSearch(v); resetPage() }}
                placeholder={str('coursesSearchPlaceholder', 'Search courses...')}
                label="Search courses"
              />
              <FilterSelect
                label="Sort courses"
                value={sort}
                onChange={(v) => { setSort(v); resetPage() }}
                options={[
                  { value: '', label: 'Default order' },
                  { value: 'chapters', label: 'Most chapters' },
                  { value: 'title', label: 'Title A-Z' },
                ]}
              />
              <FilterMeta count={filtered.length} noun="course" onClear={hasFilters ? clearFilters : undefined} />
            </FilterBar>
          )}

          {loading ? <LoadingCards count={2} /> : loadError && courses.length === 0 && settings.showSampleContent === false ? (
            <div className="border-y border-dashed border-border px-4 py-12 text-center" role="alert">
              <p className="text-muted-foreground">Couldn&apos;t load right now. Check your connection and try again.</p>
              <button onClick={() => setReloadKey(k => k + 1)} className="mt-2 inline-flex min-h-11 items-center px-4 text-sm font-medium text-primary hover:underline">{str('retryLabel', 'Retry')}</button>
            </div>
          ) : paged.items.length > 0 ? (
            <>
              <div className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
                {paged.items.map((course, i) => (
                  <motion.div key={course.id} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.1, duration: 0.5 }}>
                    <CourseCard course={course} />
                  </motion.div>
                ))}
              </div>
              <Pagination page={paged.page} totalPages={paged.totalPages} onPage={setPage} />
            </>
          ) : (
            <div className="border-y border-dashed border-border px-4 py-12 text-center">
              <p className="text-muted-foreground">{hasFilters ? str('coursesNoMatchText', 'No courses match your filters.') : str('coursesEmptyText', 'No courses yet.')}</p>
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
