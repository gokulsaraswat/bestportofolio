import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { generateSlug, isUniqueViolation, isValidSlug } from '@/lib/slug'
import { logOperation } from '@/lib/log-operation'
import { requirePermission, sectionGate } from '@/lib/require-admin'
import { isHiddenPublicSlug } from '@/lib/public-content'
import { parseOptionalDate } from '@/lib/validate-date'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const gate = await sectionGate(request, 'snippets', 'enableSnippets')
  if (gate) return gate
  try {
    const { id } = await params
    const snippet = await db.codeSnippet.findUnique({ where: { id } })
    const isLive = !!snippet && (snippet.published || (snippet.scheduledAt !== null && snippet.scheduledAt <= new Date()))
    const isHidden = !!snippet && isHiddenPublicSlug('snippets', snippet.slug)
    if (!snippet || ((!isLive || isHidden) && await requirePermission(request, 'snippets'))) {
      return NextResponse.json({ error: 'Snippet not found' }, { status: 404 })
    }
    return NextResponse.json(snippet)
  } catch (error) {
    console.error('Get snippet error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await requirePermission(request, 'snippets')
  if (denied) return denied

  try {
    const { id } = await params
    const body = await request.json().catch(() => null)

    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
    }
    const existing = await db.codeSnippet.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Snippet not found' }, { status: 404 })
    }

    const data: Record<string, unknown> = {}
    if (body.title !== undefined) data.title = body.title
    if (body.description !== undefined) data.description = body.description
    if (body.type !== undefined) data.type = body.type
    if (body.language !== undefined) data.language = body.language
    if (body.tags !== undefined) data.tags = body.tags
    if (body.content !== undefined) data.content = body.content
    if (body.tabs !== undefined) data.tabs = body.tabs
    if (body.category !== undefined) data.category = body.category
    if (body.comment !== undefined) data.comment = body.comment
    if (body.demoType !== undefined) data.demoType = body.demoType
    if (body.demoUrl !== undefined) data.demoUrl = body.demoUrl
    if (body.demoOutput !== undefined) data.demoOutput = body.demoOutput
    if (body.published !== undefined) data.published = body.published
    if (body.includeInRag !== undefined) data.includeInRag = body.includeInRag
    if (body.embeds !== undefined) data.embeds = body.embeds
    if (body.scheduledAt !== undefined) {
      const scheduledAt = parseOptionalDate(body.scheduledAt)
      if (scheduledAt === undefined) {
        return NextResponse.json({ error: 'scheduledAt must be a valid date' }, { status: 400 })
      }
      data.scheduledAt = scheduledAt
    }

    if (body.slug !== undefined && body.slug !== '' && !isValidSlug(body.slug)) {
      return NextResponse.json({ error: 'Slug must be a single URL segment' }, { status: 400 })
    }
    if (body.slug) {
      data.slug = body.slug
    } else if (typeof body.title === 'string' && body.title !== existing.title) {
      const regenerated = generateSlug(body.title)
      if (regenerated) data.slug = regenerated
    }

    const snippet = await db.codeSnippet.update({ where: { id }, data })
    await logOperation({ action: 'update', entityType: 'snippet', entityId: id, details: `Updated snippet: ${snippet.title}`, actor: body.actor || 'admin' })
    return NextResponse.json(snippet)
  } catch (error) {
    if (isUniqueViolation(error)) {
      return NextResponse.json({ error: 'A snippet with this slug already exists' }, { status: 409 })
    }
    console.error('Update snippet error:', error)
    await logOperation({ action: 'error', entityType: 'snippet', details: `Update snippet failed: ${error instanceof Error ? error.message : 'unknown'}` })
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await requirePermission(request, 'snippets')
  if (denied) return denied

  try {
    const { id } = await params
    const existing = await db.codeSnippet.findUnique({ where: { id }, select: { title: true } })
    await db.codeSnippet.delete({ where: { id } })
    await logOperation({ action: 'delete', entityType: 'snippet', entityId: id, details: `Deleted snippet: ${existing?.title || id}` })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Delete snippet error:', error)
    await logOperation({ action: 'error', entityType: 'snippet', details: `Delete snippet failed: ${error instanceof Error ? error.message : 'unknown'}` })
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}