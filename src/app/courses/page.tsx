'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Navbar, Footer } from "@/components/site/navbar"
import { PageTransition } from "@/components/site/page-transition"
import { CourseCard, LoadingCards } from '@/components/site/cards'

interface Course { id: string; title: string; slug: string; description: string; banner: string; _count?: { chapters: number } }

export default function CoursesPage() {
  const [courses, setCourses] = useState<Course[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    setLoading(true); setLoadError(false)
    fetch('/api/courses').then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json() }).then(data => { setCourses(Array.isArray(data) ? data : []); setLoading(false) }).catch(() => { setLoadError(true); setLoading(false) })
  }, [reloadKey])

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 py-20 px-4">
        <div className="mx-auto max-w-6xl">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
            <h1 className="text-3xl font-bold sm:text-4xl">Courses</h1>
            <p className="mt-2 text-muted-foreground">Structured learning paths I&apos;ve created</p>
          </motion.div>

          {loading ? <LoadingCards count={2} /> : loadError ? (
            <div className="border-y border-dashed border-border px-4 py-12 text-center" role="alert">
              <p className="text-muted-foreground">Couldn&apos;t load right now. Check your connection and try again.</p>
              <button onClick={() => setReloadKey(k => k + 1)} className="mt-2 inline-flex min-h-11 items-center px-4 text-sm font-medium text-primary hover:underline">Retry</button>
            </div>
          ) : courses.length > 0 ? (
            <div className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
              {courses.map((course, i) => (
                <motion.div key={course.id} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.1, duration: 0.5 }}>
                  <CourseCard course={course} />
                </motion.div>
              ))}
            </div>
          ) : (
            <div className="border-y border-dashed border-border px-4 py-12 text-center">
              <p className="text-muted-foreground">No courses yet.</p>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  )
}