import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { generateSlug, isValidSlug } from '@/lib/slug'
import { logOperation } from '@/lib/log-operation'
import { requirePermission, sectionGate } from '@/lib/require-admin'
import { chapterWriteError } from '@/lib/course-input'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ courseId: string }> }
) {
  const gate = await sectionGate(request, 'courses', 'enableCourses')
  if (gate) return gate
  try {
    const { courseId } = await params
    const chapters = await db.courseChapter.findMany({
      where: { courseId },
      orderBy: { order: 'asc' },
      include: {
        children: {
          orderBy: { order: 'asc' },
        },
      },
    })

    return NextResponse.json(chapters)
  } catch (error) {
    console.error('Get chapters error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ courseId: string }> }
) {
  const denied = await requirePermission(request, 'courses')
  if (denied) return denied

  try {
    const { courseId } = await params
    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    if (typeof body.title !== 'string' || !body.title.trim()) {
      return NextResponse.json(
        { error: 'Title is required' },
        { status: 400 }
      )
    }

    const invalid = chapterWriteError(body)
    if (invalid) return NextResponse.json({ error: invalid }, { status: 400 })

    const course = await db.course.findUnique({ where: { id: courseId } })
    if (!course) {
      return NextResponse.json(
        { error: 'Course not found' },
        { status: 404 }
      )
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

    // A parent from another course (or a nonexistent id) stored a chapter
    // the tree builder could never reach — it vanished from the course page.
    const parentId = typeof body.parentId === 'string' && body.parentId ? body.parentId : null
    if (parentId) {
      const parent = await db.courseChapter.findFirst({ where: { id: parentId, courseId }, select: { id: true } })
      if (!parent) return NextResponse.json({ error: 'Parent chapter not found in this course' }, { status: 400 })
    }

    // Feature #17: persist linked blog/snippet slugs + optional title override
    const linkedBlogSlug = typeof body.linkedBlogSlug === 'string' ? body.linkedBlogSlug : ''
    const linkedSnippetSlug = typeof body.linkedSnippetSlug === 'string' ? body.linkedSnippetSlug : ''
    const titleOverride = typeof body.titleOverride === 'string' ? body.titleOverride : ''

    const chapter = await db.courseChapter.create({
      data: {
        title: body.title.trim(),
        slug,
        content: body.content ?? '',
        order: typeof body.order === 'number' ? Math.round(body.order) : 0,
        sectionName: body.sectionName ?? '',
        chapterType: body.chapterType ?? 'content',
        courseId,
        parentId,
        linkedBlogSlug,
        linkedSnippetSlug,
        titleOverride,
      },
    })

    await logOperation({
      action: 'chapter.create',
      entityType: 'course_chapter',
      entityId: chapter.id,
      details: `Created chapter "${chapter.title}" in course "${course.title}"${
        linkedBlogSlug ? ` (linked blog: ${linkedBlogSlug})` : ''
      }${linkedSnippetSlug ? ` (linked snippet: ${linkedSnippetSlug})` : ''}`,
      actor: typeof body.actor === 'string' ? body.actor.slice(0, 200) : 'admin',
    })

    return NextResponse.json(chapter, { status: 201 })
  } catch (error) {
    console.error('Create chapter error:', error)
    await logOperation({
      action: 'error:chapter.create',
      entityType: 'course_chapter',
      details: `Create chapter failed: ${error instanceof Error ? error.message : 'unknown'}`,
    })
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
