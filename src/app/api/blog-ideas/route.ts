import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { logOperation, logError } from '@/lib/log-operation'
import { requirePermission } from '@/lib/require-admin'
import { parseListLimit } from '@/lib/list-params'

const VALID_STATUSES = ['idea', 'drafting', 'review', 'published']
const VALID_PRIORITIES = ['low', 'medium', 'high']

export async function GET(request: NextRequest) {
  // Unpublished article ideas are a private content pipeline.
  const denied = await requirePermission(request, 'blog-ideas')
  if (denied) return denied

  try {
    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status')
    const priority = searchParams.get('priority')
    // Bounded search terms: an unbounded contains-scan per field.
    const search = searchParams.get('search')?.slice(0, 200)
    const tag = searchParams.get('tag')?.slice(0, 200)

    const where: Record<string, unknown> = {}

    if (status && status !== 'all') {
      where.status = status
    }

    if (priority && priority !== 'all') {
      where.priority = priority
    }

    if (tag) {
      where.tags = { contains: tag }
    }

    if (search) {
      where.OR = [
        { title: { contains: search } },
        { description: { contains: search } },
        { tags: { contains: search } },
        { source: { contains: search } },
        { notes: { contains: search } },
      ]
    }

    const ideas = await db.blogIdea.findMany({
      where: Object.keys(where).length > 0 ? where : undefined,
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      take: parseListLimit(searchParams.get('limit')) ?? 1000,
    })

    return NextResponse.json(ideas)
  } catch (error) {
    console.error('Get blog ideas error:', error)
    await logError('blog_ideas_list', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  const denied = await requirePermission(request, 'blog-ideas')
  if (denied) return denied

  try {
    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    if (!body.title || typeof body.title !== 'string' || !body.title.trim()) {
      return NextResponse.json(
        { error: 'Title is required' },
        { status: 400 }
      )
    }

    const status = VALID_STATUSES.includes(body.status) ? body.status : 'idea'
    const priority = VALID_PRIORITIES.includes(body.priority)
      ? body.priority
      : 'medium'

    // Non-string fields reached Prisma (500); tags array joined
    // objects as "[object Object]".
    const text = (v: unknown, max: number) =>
      typeof v === 'string' ? v.slice(0, max) : ''
    const idea = await db.blogIdea.create({
      data: {
        title: body.title.trim().slice(0, 300),
        description: text(body.description, 10000),
        tags:
          typeof body.tags === 'string'
            ? body.tags.slice(0, 1000)
            : Array.isArray(body.tags)
            ? body.tags.filter((t: unknown) => typeof t === 'string').join(',').slice(0, 1000)
            : '',
        status,
        priority,
        source: text(body.source, 2000),
        notes: text(body.notes, 10000),
      },
    })

    await logOperation({
      action: 'blog_idea_create',
      entityType: 'BlogIdea',
      entityId: idea.id,
      details: `Created blog idea "${idea.title}" (status=${idea.status}, priority=${idea.priority})`,
      actor: text(body.actor, 200) || 'admin',
    })

    return NextResponse.json(idea, { status: 201 })
  } catch (error) {
    console.error('Create blog idea error:', error)
    await logError('blog_idea_create', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
