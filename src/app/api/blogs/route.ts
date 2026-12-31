import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { generateSlug, isUniqueViolation, isValidSlug } from '@/lib/slug'
import { logOperation, logError } from '@/lib/log-operation'
import { requirePermission, sectionGate } from '@/lib/require-admin'
import { publicCacheHeaders } from '@/lib/cache-headers'
import { HIDDEN_PUBLIC_SLUGS, isHiddenPublicSlug } from '@/lib/public-content'
import { parseOptionalDate } from '@/lib/validate-date'
import { parseListLimit, wantsCount } from '@/lib/list-params'

/**
 * Coerce a resourceLinks payload into a JSON string.
 * Accepts: a JS array of {label,url,description}, a JSON string, or undefined.
 * Always returns a string (default "[]").
 */
function normalizeResourceLinks(raw: unknown): string {
  if (raw == null) return '[]'
  if (typeof raw === 'string') {
    const trimmed = raw.trim()
    if (!trimmed) return '[]'
    try {
      const parsed = JSON.parse(trimmed)
      if (Array.isArray(parsed)) return JSON.stringify(parsed)
    } catch {
      return '[]'
    }
    return '[]'
  }
  if (Array.isArray(raw)) {
    try {
      return JSON.stringify(raw)
    } catch {
      return '[]'
    }
  }
  return '[]'
}

function isLive(item: { published: boolean; scheduledAt: Date | null }, now: Date) {
  return item.published || (item.scheduledAt !== null && item.scheduledAt <= now)
}

export async function GET(request: NextRequest) {
  const gate = await sectionGate(request, 'blogs', 'enableBlog')
  if (gate) return gate
  try {
    const { searchParams } = new URL(request.url)
    const slug = searchParams.get('slug')
    const published = searchParams.get('published')
    const type = searchParams.get('type')
    const search = searchParams.get('search')
    const category = searchParams.get('category')
    const tag = searchParams.get('tag')

    // Drafts (and the scheduled auto-publish flip) only for roles that may
    // use the blogs section; viewer/other editors get the public view.
    const isAdmin = !(await requirePermission(request, 'blogs'))
    const now = new Date()

    if (isAdmin) {
      await db.blogPost.updateMany({
        where: { published: false, scheduledAt: { lte: now } },
        data: { published: true },
      })
    }

    // Feature #17: single-blog lookup by slug (used by course chapter linking)
    if (slug) {
      const blog = await db.blogPost.findUnique({ where: { slug } })
      if (!blog || ((!isLive(blog, now) || isHiddenPublicSlug('blogs', slug)) && !isAdmin)) {
        return NextResponse.json({ error: 'Blog not found' }, { status: 404 })
      }
      return NextResponse.json(blog, { headers: publicCacheHeaders(request) })
    }

    const where: Record<string, unknown> = {}

    if (!isAdmin) {
      where.slug = { notIn: [...HIDDEN_PUBLIC_SLUGS.blogs] }
      where.AND = [{ OR: [{ published: true }, { scheduledAt: { lte: now } }] }]
    } else if (published !== null) {
      where.published = published === 'true'
    }

    if (type) {
      where.type = type
    }

    if (category) {
      where.category = category
    }

    if (tag) {
      where.tags = { contains: tag }
    }

    if (search) {
      where.OR = [
        { title: { contains: search } },
        { excerpt: { contains: search } },
        { tags: { contains: search } },
        { category: { contains: search } },
      ]
    }

    // Count-only callers (backup stats) must not download every post body
    // just to show a number; visibility rules above apply either way.
    if (wantsCount(searchParams)) {
      const count = await db.blogPost.count({ where })
      return NextResponse.json({ count }, { headers: publicCacheHeaders(request) })
    }

    const blogs = await db.blogPost.findMany({
      where: Object.keys(where).length > 0 ? where : undefined,
      orderBy: { createdAt: 'desc' },
      take: parseListLimit(searchParams.get('limit')),
    })

    return NextResponse.json(blogs, { headers: publicCacheHeaders(request) })
  } catch (error) {
    console.error('Get blogs error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  const denied = await requirePermission(request, 'blogs')
  if (denied) return denied

  try {
    const body = await request.json().catch(() => null)

    if (!body || typeof body !== 'object' || typeof body.title !== 'string' || !body.title.trim()) {
      return NextResponse.json(
        { error: 'Title is required' },
        { status: 400 }
      )
    }

    const scheduledAt = parseOptionalDate(body.scheduledAt)
    if (scheduledAt === undefined) {
      return NextResponse.json({ error: 'scheduledAt must be a valid date' }, { status: 400 })
    }
    if (body.slug !== undefined && body.slug !== '' && !isValidSlug(body.slug)) {
      return NextResponse.json({ error: 'Slug must be a single URL segment' }, { status: 400 })
    }
    const slug = body.slug || generateSlug(body.title)
    if (!slug) {
      return NextResponse.json(
        { error: 'Title must contain letters or numbers to build a slug' },
        { status: 400 }
      )
    }

    const blog = await db.blogPost.create({
      data: {
        title: body.title,
        slug,
        excerpt: body.excerpt ?? '',
        content: body.content ?? '',
        coverImage: body.coverImage ?? '',
        tags: body.tags ?? '',
        category: body.category ?? '',
        type: body.type ?? 'article',
        embedUrl: body.embedUrl ?? '',
        embeds: body.embeds ?? '',
        resourceLinks: normalizeResourceLinks(body.resourceLinks),
        writtenBy: body.writtenBy ?? '',
        acceptedBy: body.acceptedBy ?? '',
        behindTheScenes: body.behindTheScenes ?? '',
        status: typeof body.status === 'string' && body.status ? body.status : (body.published ? 'published' : 'draft'),
        published: body.published ?? false,
        scheduledAt,
      },
    })

    await logOperation({
      action: 'blog.create',
      entityType: 'blog',
      entityId: blog.id,
      details: `Created blog "${blog.title}" (slug: ${blog.slug})`,
    })

    return NextResponse.json(blog, { status: 201 })
  } catch (error) {
    if (isUniqueViolation(error)) {
      return NextResponse.json(
        { error: 'A blog with this slug already exists' },
        { status: 409 }
      )
    }
    await logError('blog.create', error, { entityType: 'blog' })
    console.error('Create blog error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
