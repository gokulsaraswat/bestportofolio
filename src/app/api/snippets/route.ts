import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { generateSlug, isUniqueViolation, isValidSlug } from '@/lib/slug'
import { logOperation } from '@/lib/log-operation'
import { requirePermission, sectionGate } from '@/lib/require-admin'
import { publicCacheHeaders } from '@/lib/cache-headers'
import { HIDDEN_PUBLIC_SLUGS, isHiddenPublicSlug } from '@/lib/public-content'
import { parseOptionalDate } from '@/lib/validate-date'
import { parseListLimit, wantsCount } from '@/lib/list-params'

function isLive(item: { published: boolean; scheduledAt: Date | null }, now: Date) {
  return item.published || (item.scheduledAt !== null && item.scheduledAt <= now)
}

export async function GET(request: NextRequest) {
  const gate = await sectionGate(request, 'snippets', 'enableSnippets')
  if (gate) return gate
  try {
    const { searchParams } = new URL(request.url)
    const slug = searchParams.get('slug')
    const published = searchParams.get('published')
    const type = searchParams.get('type')
    const language = searchParams.get('language')
    const tag = searchParams.get('tag')
    const category = searchParams.get('category')
    const search = searchParams.get('search')

    // Drafts only for roles that may use the snippets section (admin today);
    // viewer/other editors get the public, published-only view.
    const isAdmin = !(await requirePermission(request, 'snippets'))
    const now = new Date()

    if (isAdmin) {
      await db.codeSnippet.updateMany({
        where: { published: false, scheduledAt: { lte: now } },
        data: { published: true },
      })
    }

    // Feature #17: single-snippet lookup by slug (used by course chapter linking)
    if (slug) {
      const snippet = await db.codeSnippet.findUnique({ where: { slug } })
      if (!snippet || ((!isLive(snippet, now) || isHiddenPublicSlug('snippets', slug)) && !isAdmin)) {
        return NextResponse.json({ error: 'Snippet not found' }, { status: 404 })
      }
      return NextResponse.json(snippet, { headers: publicCacheHeaders(request) })
    }

    const where: Record<string, unknown> = {}

    if (!isAdmin) {
      where.slug = { notIn: [...HIDDEN_PUBLIC_SLUGS.snippets] }
      where.AND = [{ OR: [{ published: true }, { scheduledAt: { lte: now } }] }]
    } else if (published !== null) {
      where.published = published === 'true'
    }
    if (type) {
      where.type = type
    }
    if (language) {
      where.language = language
    }
    if (tag) {
      where.tags = { contains: tag }
    }
    if (category) {
      where.category = category
    }
    if (search) {
      where.OR = [
        { title: { contains: search } },
        { description: { contains: search } },
        { tags: { contains: search } },
        { content: { contains: search } },
        { category: { contains: search } },
      ]
    }

    if (wantsCount(searchParams)) {
      const count = await db.codeSnippet.count({ where })
      return NextResponse.json({ count }, { headers: publicCacheHeaders(request) })
    }

    const snippets = await db.codeSnippet.findMany({
      where: Object.keys(where).length > 0 ? where : undefined,
      orderBy: { createdAt: 'desc' },
      // Bounded by default: an unbounded list ships every snippet body.
      take: parseListLimit(searchParams.get('limit')) ?? 1000,
    })

    return NextResponse.json(snippets, { headers: publicCacheHeaders(request) })
  } catch (error) {
    console.error('Get snippets error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const denied = await requirePermission(request, 'snippets')
  if (denied) return denied

  try {
    const body = await request.json().catch(() => null)

    if (!body || typeof body !== 'object' || typeof body.title !== 'string' || !body.title.trim()) {
      return NextResponse.json({ error: 'Title is required' }, { status: 400 })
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

    const snippet = await db.codeSnippet.create({
      data: {
        title: body.title,
        slug,
        description: body.description ?? '',
        type: body.type ?? 'code',
        language: body.language ?? '',
        tags: body.tags ?? '',
        category: body.category ?? '',
        content: body.content ?? '',
        tabs: body.tabs ?? '[]',
        comment: body.comment ?? '',
        demoType: body.demoType ?? '',
        demoUrl: body.demoUrl ?? '',
        demoOutput: body.demoOutput ?? '',
        published: body.published ?? false,
        scheduledAt,
        includeInRag: body.includeInRag ?? false,
        embeds: body.embeds ?? '',
      },
    })

    await logOperation({ action: 'create', entityType: 'snippet', entityId: snippet.id, details: `Created snippet: ${snippet.title}`, actor: body.actor || 'admin' })

    return NextResponse.json(snippet, { status: 201 })
  } catch (error) {
    if (isUniqueViolation(error)) {
      return NextResponse.json({ error: 'A snippet with this slug already exists' }, { status: 409 })
    }
    console.error('Create snippet error:', error)
    await logOperation({ action: 'error', entityType: 'snippet', details: `Create snippet failed: ${error instanceof Error ? error.message : 'unknown'}` })
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
