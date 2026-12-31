import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getSiteSettings, isSettingEnabled } from '@/lib/site-settings'
import { stringSetting } from '@/lib/settings-registry'


export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings()
  const name = typeof settings.name === 'string' && settings.name ? settings.name : 'Gokul Saraswat'
  const title = stringSetting(settings, 'snippetsSeoTitle')
  const description = stringSetting(settings, 'snippetsSeoDescription')
  return { title, description, openGraph: { title: `${title} | ${name}`, description } }
}

export default async function SnippetsLayout({ children }: { children: React.ReactNode }) {
  if (!(await isSettingEnabled('enableSnippets'))) notFound()
  return children
}