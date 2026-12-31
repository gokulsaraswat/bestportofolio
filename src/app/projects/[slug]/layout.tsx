import type { Metadata } from 'next'
import { db } from '@/lib/db'
import { SITE_URL } from '@/lib/site-url'

// Per-project SEO/social metadata (page is a client component).
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  try {
    const project = await db.project.findUnique({
      where: { slug },
      select: { title: true, shortDesc: true, description: true, banner: true },
    })
    if (!project) return {}
    const description = (project.shortDesc || project.description || '').slice(0, 200) || undefined
    return {
      title: project.title,
      description,
      alternates: { canonical: `/projects/${slug}` },
      openGraph: {
        title: project.title,
        description,
        url: `${SITE_URL}/projects/${slug}`,
        ...(project.banner ? { images: [project.banner] } : {}),
      },
      twitter: { card: 'summary_large_image', title: project.title, description },
    }
  } catch {
    return {}
  }
}

export default function ProjectLayout({ children }: { children: React.ReactNode }) {
  return children
}
