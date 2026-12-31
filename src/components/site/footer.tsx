'use client'

import Link from 'next/link'
import { useAppSettings } from '@/hooks/use-app-settings'
import { Github, Linkedin, Twitter, Mail } from 'lucide-react'
import { Footer as SharedFooter, type FooterColumn, type FooterSocial } from '@gokulsaraswat/ui'

const columns: FooterColumn[] = [
  {
    title: 'Explore',
    links: [
      { label: 'Home', href: '/' },
      { label: 'Projects', href: '/projects' },
      { label: 'Blog', href: '/blog' },
    ],
  },
  {
    title: 'Learn',
    links: [
      { label: 'Courses', href: '/courses' },
      { label: 'Snippets', href: '/snippets' },
    ],
  },
  {
    // Verified from gokulmobilize hub config; Markdown Studio link only (paused).
    title: 'Apps',
    links: [
      { label: 'GSpace', href: 'https://g-space-mauve.vercel.app/' },
      { label: 'Markdown Studio', href: 'https://gokulsaraswat.github.io/Markdown-studio/' },
    ],
  },
]

const iconClass = 'h-4 w-4'
const socials: FooterSocial[] = [
  { label: 'GitHub', href: 'https://github.com/gokulsaraswat', icon: <Github className={iconClass} /> },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/gokulsaraswat', icon: <Linkedin className={iconClass} /> },
  { label: 'X.com', href: 'https://x.com/gokulsaraswat', icon: <Twitter className={iconClass} /> },
  { label: 'Email', href: 'mailto:gokulsaraswat07@gmail.com', icon: <Mail className={iconClass} /> },
]

const SECTION_SETTING: Record<string, string> = {
  '/projects': 'enableProjects',
  '/blog': 'enableBlog',
  '/courses': 'enableCourses',
  '/snippets': 'enableSnippets',
}

export function Footer() {
  const settings = useAppSettings()
  const visibleColumns = columns
    .map((column) => ({
      ...column,
      links: column.links.filter((link) => {
        const key = SECTION_SETTING[link.href]
        return !key || settings[key] !== false
      }),
    }))
    .filter((column) => column.links.length > 0)
  const footerText =
    typeof settings.footerText === 'string' && settings.footerText.trim()
      ? settings.footerText
      : "Backend SDE — Java / Spring Boot. APIs and services that stay up when traffic doesn't stay down."
  const copyrightName =
    typeof settings.copyrightName === 'string' && settings.copyrightName.trim()
      ? settings.copyrightName
      : 'Gokul Saraswat'
  return (
    <SharedFooter
      siteName={copyrightName}
      tagline={footerText}
      columns={visibleColumns}
      socials={socials}
      linkComponent={Link}
    />
  )
}
