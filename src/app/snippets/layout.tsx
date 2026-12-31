import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { isSettingEnabled } from '@/lib/site-settings'

export const metadata: Metadata = {
  title: 'Snippets',
  description: 'Code snippets, HLDs, LLDs, API designs, DB designs, and more by Gokul Saraswat.',
  openGraph: {
    title: 'Snippets | Gokul Saraswat',
    description: 'Code snippets, HLDs, LLDs, API designs, DB designs, and more.',
  },
}

export default async function SnippetsLayout({ children }: { children: React.ReactNode }) {
  if (!(await isSettingEnabled('enableSnippets'))) notFound()
  return children
}