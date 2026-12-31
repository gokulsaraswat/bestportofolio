import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { isSettingEnabled } from '@/lib/site-settings'

export const metadata: Metadata = {
  title: 'Contact',
  description: 'Get in touch with Gokul Saraswat for freelance work, collaboration, or just to say hello.',
  openGraph: { title: 'Contact | Gokul Saraswat', description: 'Get in touch for collaboration.' },
}

export default async function ContactLayout({ children }: { children: React.ReactNode }) {
  if (!(await isSettingEnabled('enableContact'))) notFound()
  return children
}