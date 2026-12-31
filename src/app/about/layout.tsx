import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getSiteSettings, isSettingEnabled } from '@/lib/site-settings'
import { stringSetting } from '@/lib/settings-registry'


export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings()
  const name = typeof settings.name === 'string' && settings.name ? settings.name : 'Gokul Saraswat'
  const title = stringSetting(settings, 'aboutSeoTitle')
  const description = stringSetting(settings, 'aboutSeoDescription')
  return { title, description, openGraph: { title: `${title} | ${name}`, description } }
}

export default async function AboutLayout({ children }: { children: React.ReactNode }) {
  if (!(await isSettingEnabled('enableAbout'))) notFound()
  return children
}