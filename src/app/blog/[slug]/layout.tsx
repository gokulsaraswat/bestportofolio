import type { Metadata } from 'next'
import { db } from '@/lib/db'
import { SITE_URL } from '@/lib/site-url'

// Per-post SEO/social metadata. The page itself is a client component, so
// without this every post shared the generic "Blog" title/description.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  try {
    const post = await db.blogPost.findFirst({
      where: { slug, published: true },
      select: { title: true, excerpt: true, coverImage: true, createdAt: true, updatedAt: true },
    })
    if (!post) return {}
    const description = post.excerpt || undefined
    return {
      title: post.title,
      description,
      alternates: { canonical: `/blog/${slug}` },
      openGraph: {
        type: 'article',
        title: post.title,
        description,
        url: `${SITE_URL}/blog/${slug}`,
        publishedTime: post.createdAt.toISOString(),
        modifiedTime: post.updatedAt.toISOString(),
        ...(post.coverImage ? { images: [post.coverImage] } : {}),
      },
      twitter: { card: 'summary_large_image', title: post.title, description },
    }
  } catch {
    return {}
  }
}

export default function BlogPostLayout({ children }: { children: React.ReactNode }) {
  return children
}
