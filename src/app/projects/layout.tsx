import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { isSettingEnabled } from '@/lib/site-settings'

export const metadata: Metadata = {
  title: 'Projects',
  description: 'Featured projects and work by Gokul Saraswat — enterprise banking microservices, APIs, and full-stack applications.',
  openGraph: { title: 'Projects | Gokul Saraswat', description: 'Featured projects and work by Gokul Saraswat.' },
}

export default async function ProjectsLayout({ children }: { children: React.ReactNode }) {
  if (!(await isSettingEnabled('enableProjects'))) notFound()
  return children
}