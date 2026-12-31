import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { pickFields } from '@/lib/pick-fields'
import { Prisma } from '@prisma/client'
import { generateSlug, isUniqueViolation, isValidSlug } from '@/lib/slug'
import { logOperation, logError } from '@/lib/log-operation'
import { requirePermission, sectionGate } from '@/lib/require-admin'
import { isHiddenPublicSlug } from '@/lib/public-content'
import { parseOptionalDate } from '@/lib/validate-date'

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

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // Section off = detail API off too (list route already gated; the
  // by-id route served full posts to anyone who knew an id).
  const gate = await sectionGate(request, 'blogs', 'enableBlog')
  if (gate) return gate
  try {
    const { id } = await params
    const blog = await db.blogPost.findUnique({ where: { id } })

    const isLive = !!blog && (blog.published || (blog.scheduledAt !== null && blog.scheduledAt <= new Date()))
    // Hidden sample rows are admin-only here too, not just in lists.
    const isHidden = !!blog && isHiddenPublicSlug('blogs', blog.slug)
    if (!blog || ((!isLive || isHidden) && await requirePermission(request, 'blogs'))) {
      return NextResponse.json(
        { error: 'Blog not found' },
        { status: 404 }
      )
    }

    return NextResponse.json(blog)
  } catch (error) {
    console.error('Get blog error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await requirePermission(request, 'blogs')
  if (denied) return denied

  try {
    const { id } = await params
    const body = await request.json().catch(() => null)

    const existing = await db.blogPost.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json(
        { error: 'Blog not found' },
        { status: 404 }
      )
    }

    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
    }
    const data = pickFields(body, Prisma.BlogPostScalarFieldEnum)
    if ('scheduledAt' in data) {
      const scheduledAt = parseOptionalDate(data.scheduledAt)
      if (scheduledAt === undefined) {
        return NextResponse.json({ error: 'scheduledAt must be a valid date' }, { status: 400 })
      }
      data.scheduledAt = scheduledAt
    }

    // If title changed and no explicit slug provided, regenerate slug
    if (body.slug !== undefined && body.slug !== '' && !isValidSlug(body.slug)) {
      return NextResponse.json({ error: 'Slug must be a single URL segment' }, { status: 400 })
    }
    if (typeof body.title === 'string' && body.title !== existing.title && !body.slug) {
      // A punctuation-only new title slugifies to '' — keep the live slug.
      const regenerated = generateSlug(body.title)
      if (regenerated) data.slug = regenerated
    }

    // Remove slug from data if not explicitly provided (to avoid overwriting)
    if (!body.slug) {
      delete data.slug
    }

    // Feature #16: always normalize resourceLinks into a JSON string
    // (handles both JS arrays and JSON strings; falls back to existing value).
    if ('resourceLinks' in body) {
      data.resourceLinks = normalizeResourceLinks(body.resourceLinks)
    }

    // Defensive: ensure embeds is always a string when provided
    if ('embeds' in body && typeof body.embeds !== 'string') {
      data.embeds = Array.isArray(body.embeds)
        ? body.embeds.join('\n')
        : String(body.embeds ?? '')
    }

    // Track which fields actually changed for the operation log
    const changedFields: string[] = []
    for (const key of Object.keys(data)) {
      if (data[key] !== (existing as Record<string, unknown>)[key]) {
        changedFields.push(key)
      }
    }

    const blog = await db.blogPost.update({
      where: { id },
      data,
    })

    await logOperation({
      action: 'blog.update',
      entityType: 'blog',
      entityId: blog.id,
      details:
        changedFields.length > 0
          ? `Updated blog "${blog.title}" — changed: ${changedFields.join(', ')}`
          : `Updated blog "${blog.title}" (no field changes detected)`,
    })

    return NextResponse.json(blog)
  } catch (error) {
    if (isUniqueViolation(error)) {
      return NextResponse.json(
        { error: 'A blog with this slug already exists' },
        { status: 409 }
      )
    }
    await logError('blog.update', error, {
      entityType: 'blog',
      entityId: (await params).id,
    })
    console.error('Update blog error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {

  const denied = await requirePermission(request, 'blogs')
  if (denied) return denied
  try {
    const { id } = await params
    const existing = await db.blogPost.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json(
        { error: 'Blog not found' },
        { status: 404 }
      )
    }

    await db.blogPost.delete({ where: { id } })

    await logOperation({
      action: 'blog.delete',
      entityType: 'blog',
      entityId: id,
      details: `Deleted blog "${existing.title}" (slug: ${existing.slug})`,
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    await logError('blog.delete', error, {
      entityType: 'blog',
      entityId: (await params).id,
    })
    console.error('Delete blog error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
