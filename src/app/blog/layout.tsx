import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { isSettingEnabled } from '@/lib/site-settings'

export const metadata: Metadata = {
  title: 'Blog',
  description: 'Thoughts on backend engineering, Java, Spring Boot, microservices, system design, and more by Gokul Saraswat.',
  openGraph: { title: 'Blog | Gokul Saraswat', description: 'Thoughts on backend engineering, Java, Spring Boot, microservices, system design, and more.' },
}

export default async function BlogLayout({ children }: { children: React.ReactNode }) {
  if (!(await isSettingEnabled('enableBlog'))) notFound()
  return children
}