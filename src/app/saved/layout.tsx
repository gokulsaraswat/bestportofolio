import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Saved for later',
  description: 'Posts, projects and courses you saved on this device.',
  robots: { index: false, follow: false },
}

export default function SavedLayout({ children }: { children: React.ReactNode }) {
  return children
}
