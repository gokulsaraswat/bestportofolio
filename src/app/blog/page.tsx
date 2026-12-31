'use client'

import { useState, useEffect, useMemo } from 'react'
import { motion } from 'framer-motion'
import { Navbar, Footer } from "@/components/site/navbar"
import { BlogCard, LoadingCards } from '@/components/site/cards'
import { FilterBar, FilterSearch, FilterSelect, MultiFilter, FilterMeta, Pagination, usePageParam } from '@/components/site/list-controls'
import { useAppSettings } from '@/hooks/use-app-settings'
import { paginate } from '@/lib/pagination'
import { mergeSample, SAMPLE_BLOGS } from '@/lib/sample-content'

interface Blog { id: string; title: string; slug: string; excerpt: string; coverImage: string; tags: string; category: string; type: string; embedUrl: string; published: boolean; createdAt: string; writtenBy: string; acceptedBy: string; isSample?: boolean }

const types = ['all', 'article', 'youtube', 'spotify', 'tweet']

export default function BlogPage() {
  const settings = useAppSettings()
  const str = (key: string, fallback: string) => typeof settings[key] === 'string' && (settings[key] as string).trim() ? (settings[key] as string) : fallback
  const [blogs, setBlogs] = useState<Blog[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [selectedTags, setSelectedTags] = useState<string[]>([])
  const [page, setPage, resetPage] = usePageParam()

  useEffect(() => {
    setLoading(true); setLoadError(false)
    fetch('/api/blogs?published=true').then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json() }).then(data => { setBlogs(Array.isArray(data) ? data : []); setLoading(false) }).catch(() => { setLoadError(true); setLoading(false) })
  }, [reloadKey])

  const allBlogs = useMemo(
    () => mergeSample(blogs, SAMPLE_BLOGS, settings.showSampleContent !== false) as Blog[],
    [blogs, settings.showSampleContent],
  )

  const allCategories = useMemo(() => {
    const catSet = new Set<string>()
    allBlogs.forEach(b => {
      const c = (b.category || '').trim()
      if (c) catSet.add(c)
    })
    return [...catSet].sort()
  }, [allBlogs])

  const allTags = useMemo(() => {
    const tagSet = new Set<string>()
    allBlogs.forEach(b => {
      if (b.tags) {
        b.tags.split(',').map(t => t.trim()).filter(Boolean).forEach(t => tagSet.add(t))
      }
    })
    return [...tagSet].sort()
  }, [allBlogs])

  const handleTagToggle = (tag: string) => {
    resetPage()
    setSelectedTags(prev => {
      if (prev.includes(tag)) return prev.filter(t => t !== tag)
      if (prev.length >= 5) return prev
      return [...prev, tag]
    })
  }

  const filtered = allBlogs.filter(b => {
    const matchSearch = !search || b.title.toLowerCase().includes(search.toLowerCase()) || b.excerpt.toLowerCase().includes(search.toLowerCase())
    const matchType = typeFilter === 'all' || b.type === typeFilter
    const matchCategory = !categoryFilter || (b.category || '').trim() === categoryFilter
    const matchTags = selectedTags.length === 0 || (() => {
      const blogTags = (b.tags || '').split(',').map(t => t.trim().toLowerCase()).filter(Boolean)
      return selectedTags.some(st => blogTags.some(bt => bt.includes(st.toLowerCase()) || st.toLowerCase().includes(bt)))
    })()
    return matchSearch && matchType && matchCategory && matchTags
  })

  const pageSize = typeof settings.listPageSize === 'number' ? settings.listPageSize : 9
  const paged = settings.enablePagination === false
    ? { items: filtered, page: 1, totalPages: 1 }
    : paginate(filtered, page, pageSize)
  const hasFilters = !!(search || typeFilter !== 'all' || categoryFilter || selectedTags.length > 0)
  const clearFilters = () => { setSearch(''); setTypeFilter('all'); setCategoryFilter(''); setSelectedTags([]); resetPage() }

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 px-4 pb-10 pt-20">
        <div className="mx-auto max-w-6xl">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-2 flex flex-wrap items-baseline gap-x-3">
            <h1 className="text-3xl font-bold sm:text-4xl">{str('blogPageHeading', 'Blog')}</h1>
            <p className="text-sm text-muted-foreground">{str('blogPageSubheading', 'Articles, videos, playlists, and thoughts')}</p>
          </motion.div>

          {settings.showListFilters !== false && (
            <FilterBar label="Filter posts">
              <FilterSearch
                value={search}
                onChange={(v) => { setSearch(v); resetPage() }}
                placeholder={str('blogSearchPlaceholder', 'Search posts...')}
                label="Search posts"
              />
              <FilterSelect
                label="Filter by type"
                value={typeFilter}
                onChange={(v) => { setTypeFilter(v); resetPage() }}
                options={types.map(t => ({ value: t, label: t === 'all' ? 'All types' : t[0].toUpperCase() + t.slice(1) }))}
              />
              {allCategories.length > 0 && (
                <FilterSelect
                  label="Filter by category"
                  value={categoryFilter}
                  onChange={(v) => { setCategoryFilter(v); resetPage() }}
                  options={[{ value: '', label: 'All categories' }, ...allCategories.map(c => ({ value: c, label: c }))]}
                />
              )}
              <MultiFilter
                label="Tags"
                options={allTags}
                selected={selectedTags}
                onToggle={handleTagToggle}
                onClear={() => { setSelectedTags([]); resetPage() }}
                max={5}
              />
              <FilterMeta count={filtered.length} noun="post" onClear={hasFilters ? clearFilters : undefined} />
            </FilterBar>
          )}

          {loading ? <LoadingCards count={6} /> : loadError && blogs.length === 0 && settings.showSampleContent === false ? (
            <div className="border-y border-dashed border-border px-4 py-12 text-center" role="alert">
              <p className="text-muted-foreground">Couldn&apos;t load right now. Check your connection and try again.</p>
              <button onClick={() => setReloadKey(k => k + 1)} className="mt-2 inline-flex min-h-11 items-center px-4 text-sm font-medium text-primary hover:underline">{str('retryLabel', 'Retry')}</button>
            </div>
          ) : paged.items.length > 0 ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {paged.items.map((blog, i) => (
                  <motion.div key={blog.id} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.05, duration: 0.4 }}>
                    <BlogCard blog={blog} />
                  </motion.div>
                ))}
              </div>
              <Pagination page={paged.page} totalPages={paged.totalPages} onPage={setPage} />
            </>
          ) : (
            <div className="border-y border-dashed border-border px-4 py-12 text-center">
              <p className="text-muted-foreground">{hasFilters ? str('blogNoMatchText', 'No posts match your filters.') : str('blogEmptyText', 'No blog posts yet.')}</p>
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
