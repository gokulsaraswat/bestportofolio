import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { pickFields } from '@/lib/pick-fields'
import { Prisma } from '@prisma/client'
import { generateSlug, isUniqueViolation, isValidSlug } from '@/lib/slug'
import { requirePermission, sectionGate } from '@/lib/require-admin'
import { courseWriteError } from '@/lib/course-input'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ courseId: string }> }
) {
  const gate = await sectionGate(request, 'courses', 'enableCourses')
  if (gate) return gate
  try {
    const { courseId } = await params
    const course = await db.course.findUnique({
      where: { id: courseId },
      include: {
        chapters: {
          orderBy: { order: 'asc' },
        },
      },
    })

    if (!course) {
      return NextResponse.json(
        { error: 'Course not found' },
        { status: 404 }
      )
    }

    return NextResponse.json(course)
  } catch (error) {
    console.error('Get course error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function PUT(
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

    const existing = await db.course.findUnique({ where: { id: courseId } })
    if (!existing) {
      return NextResponse.json(
        { error: 'Course not found' },
        { status: 404 }
      )
    }

    const invalid = courseWriteError(body)
    if (invalid) return NextResponse.json({ error: invalid }, { status: 400 })

    const data = pickFields(body, Prisma.CourseScalarFieldEnum)
    if (typeof data.title === 'string') data.title = data.title.trim()

    if (body.slug !== undefined && body.slug !== '' && !isValidSlug(body.slug)) {
      return NextResponse.json({ error: 'Slug must be a single URL segment' }, { status: 400 })
    }
    if (typeof body.title === 'string' && body.title !== existing.title && !body.slug) {
      // A punctuation-only new title slugifies to '' — keep the live slug.
      const regenerated = generateSlug(body.title)
      if (regenerated) data.slug = regenerated
    }

    if (!body.slug) {
      delete data.slug
    }

    const course = await db.course.update({
      where: { id: courseId },
      data,
    })

    return NextResponse.json(course)
  } catch (error) {
    if (isUniqueViolation(error)) {
      return NextResponse.json(
        { error: 'A course with this slug already exists' },
        { status: 409 }
      )
    }
    console.error('Update course error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ courseId: string }> }
) {

  const denied = await requirePermission(request, 'courses')
  if (denied) return denied
  try {
    const { courseId } = await params
    const existing = await db.course.findUnique({ where: { id: courseId } })
    if (!existing) {
      return NextResponse.json(
        { error: 'Course not found' },
        { status: 404 }
      )
    }

    await db.course.delete({ where: { id: courseId } })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Delete course error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}