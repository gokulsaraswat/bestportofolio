import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { generateSlug, isValidSlug } from '@/lib/slug'
import { logOperation } from '@/lib/log-operation'
import { requirePermission, sectionGate } from '@/lib/require-admin'
import { chapterWriteError } from '@/lib/course-input'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ courseId: string; chapterId: string }> }
) {
  const gate = await sectionGate(request, 'courses', 'enableCourses')
  if (gate) return gate
  try {
    const { courseId, chapterId } = await params
    const chapter = await db.courseChapter.findFirst({
      where: { id: chapterId, courseId },
      include: {
        children: {
          orderBy: { order: 'asc' },
        },
      },
    })

    if (!chapter) {
      return NextResponse.json(
        { error: 'Chapter not found' },
        { status: 404 }
      )
    }

    return NextResponse.json(chapter)
  } catch (error) {
    console.error('Get chapter error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ courseId: string; chapterId: string }> }
) {
  const denied = await requirePermission(request, 'courses')
  if (denied) return denied

  try {
    const { courseId, chapterId } = await params
    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    const existing = await db.courseChapter.findFirst({
      where: { id: chapterId, courseId },
    })

    if (!existing) {
      return NextResponse.json(
        { error: 'Chapter not found' },
        { status: 404 }
      )
    }

    const invalid = chapterWriteError(body)
    if (invalid) return NextResponse.json({ error: invalid }, { status: 400 })

    // Parent must stay inside this course and must not create a cycle
    // (self/descendant parent made the whole subtree unreachable).
    if (typeof body.parentId === 'string' && body.parentId) {
      if (body.parentId === chapterId) {
        return NextResponse.json({ error: 'A chapter cannot be its own parent' }, { status: 400 })
      }
      let cursor: string | null = body.parentId
      for (let depth = 0; cursor && depth < 100; depth++) {
        const parent: { id: string; parentId: string | null } | null =
          await db.courseChapter.findFirst({ where: { id: cursor, courseId }, select: { id: true, parentId: true } })
        if (!parent) return NextResponse.json({ error: 'Parent chapter not found in this course' }, { status: 400 })
        if (parent.parentId === chapterId) {
          return NextResponse.json({ error: 'A chapter cannot be moved under its own descendant' }, { status: 400 })
        }
        cursor = parent.parentId
      }
      if (cursor) return NextResponse.json({ error: 'Chapter nesting is too deep' }, { status: 400 })
    }

    // Build a safe update payload — only persist known/whitelisted fields.
    const data: Record<string, unknown> = {}

    if (typeof body.title === 'string') {
      data.title = body.title.trim()
      // Regenerate slug only if title changed and no explicit slug provided
      if (body.title !== existing.title && !body.slug) {
        const regenerated = generateSlug(body.title)
        if (regenerated) data.slug = regenerated
      }
    }
    if (body.slug !== undefined && body.slug !== '' && !isValidSlug(body.slug)) {
      return NextResponse.json({ error: 'Slug must be a single URL segment' }, { status: 400 })
    }
    if (typeof body.slug === 'string' && body.slug) {
      data.slug = body.slug
    }
    if (typeof body.content === 'string') data.content = body.content
    if (typeof body.sectionName === 'string') data.sectionName = body.sectionName
    if (typeof body.chapterType === 'string') data.chapterType = body.chapterType
    if (typeof body.order === 'number' && Number.isFinite(body.order)) data.order = Math.round(body.order)
    if (body.parentId === null || typeof body.parentId === 'string') data.parentId = body.parentId || null

    // Feature #17: linked blog/snippet + title override
    if (typeof body.linkedBlogSlug === 'string') data.linkedBlogSlug = body.linkedBlogSlug
    if (typeof body.linkedSnippetSlug === 'string') data.linkedSnippetSlug = body.linkedSnippetSlug
    if (typeof body.titleOverride === 'string') data.titleOverride = body.titleOverride

    const chapter = await db.courseChapter.update({
      where: { id: chapterId },
      data,
    })

    await logOperation({
      action: 'chapter.update',
      entityType: 'course_chapter',
      entityId: chapter.id,
      details: `Updated chapter "${chapter.title}"${
        typeof body.linkedBlogSlug === 'string' || typeof body.linkedSnippetSlug === 'string'
          ? ` (linkedBlog=${body.linkedBlogSlug ?? existing.linkedBlogSlug}, linkedSnippet=${body.linkedSnippetSlug ?? existing.linkedSnippetSlug})`
          : ''
      }`,
      actor: typeof body.actor === 'string' ? body.actor.slice(0, 200) : 'admin',
    })

    return NextResponse.json(chapter)
  } catch (error) {
    console.error('Update chapter error:', error)
    await logOperation({
      action: 'error:chapter.update',
      entityType: 'course_chapter',
      entityId: (await params).chapterId,
      details: `Update chapter failed: ${error instanceof Error ? error.message : 'unknown'}`,
    })
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ courseId: string; chapterId: string }> }
) {

  const denied = await requirePermission(request, 'courses')
  if (denied) return denied
  try {
    const { courseId, chapterId } = await params

    const existing = await db.courseChapter.findFirst({
      where: { id: chapterId, courseId },
    })

    if (!existing) {
      return NextResponse.json(
        { error: 'Chapter not found' },
        { status: 404 }
      )
    }

    await db.courseChapter.delete({ where: { id: chapterId } })

    await logOperation({
      action: 'chapter.delete',
      entityType: 'course_chapter',
      entityId: chapterId,
      details: `Deleted chapter "${existing.title}"`,
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Delete chapter error:', error)
    await logOperation({
      action: 'error:chapter.delete',
      entityType: 'course_chapter',
      details: `Delete chapter failed: ${error instanceof Error ? error.message : 'unknown'}`,
    })
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
