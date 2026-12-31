import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { isSettingEnabled } from '@/lib/site-settings'

export const metadata: Metadata = {
  title: 'Courses',
  description: 'Free structured learning paths on Go, System Design, and more by Gokul Saraswat.',
  openGraph: { title: 'Courses | Gokul Saraswat', description: 'Free structured learning paths.' },
}

export default async function CoursesLayout({ children }: { children: React.ReactNode }) {
  if (!(await isSettingEnabled('enableCourses'))) notFound()
  return children
}