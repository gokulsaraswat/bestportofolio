import type { Metadata } from 'next'
import { db } from '@/lib/db'
import { SITE_URL } from '@/lib/site-url'

// Per-course SEO/social metadata (page is a client component).
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  try {
    const course = await db.course.findUnique({
      where: { slug },
      select: { title: true, description: true, banner: true },
    })
    if (!course) return {}
    const description = course.description?.slice(0, 200) || undefined
    return {
      title: course.title,
      description,
      alternates: { canonical: `/courses/${slug}` },
      openGraph: {
        title: course.title,
        description,
        url: `${SITE_URL}/courses/${slug}`,
        ...(course.banner ? { images: [course.banner] } : {}),
      },
      twitter: { card: 'summary_large_image', title: course.title, description },
    }
  } catch {
    return {}
  }
}

export default function CourseLayout({ children }: { children: React.ReactNode }) {
  return children
}
