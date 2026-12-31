import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { generateSlug, isUniqueViolation, isValidSlug } from '@/lib/slug'
import { requirePermission, sectionGate } from '@/lib/require-admin'
import { publicCacheHeaders } from '@/lib/cache-headers'
import { parseListLimit, wantsCount } from '@/lib/list-params'
import { courseWriteError } from '@/lib/course-input'

export async function GET(request: NextRequest) {
  const gate = await sectionGate(request, 'courses', 'enableCourses')
  if (gate) return gate
  try {
    const { searchParams } = new URL(request.url)
    const slug = searchParams.get('slug')

    // Single course by slug (includes chapters for the detail page)
    if (slug) {
      const course = await db.course.findUnique({
        where: { slug },
        include: {
          chapters: { orderBy: { order: 'asc' } },
          _count: { select: { chapters: true } },
        },
      })
      if (!course) {
        return NextResponse.json({ error: 'Course not found' }, { status: 404 })
      }
      return NextResponse.json(course, { headers: publicCacheHeaders(request) })
    }

    if (wantsCount(searchParams)) {
      const count = await db.course.count()
      return NextResponse.json({ count }, { headers: publicCacheHeaders(request) })
    }

    const courses = await db.course.findMany({
      orderBy: { createdAt: 'desc' },
      take: parseListLimit(searchParams.get('limit')),
      include: {
        _count: {
          select: { chapters: true },
        },
      },
    })

    return NextResponse.json(courses, { headers: publicCacheHeaders(request) })
  } catch (error) {
    console.error('Get courses error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  const denied = await requirePermission(request, 'courses')
  if (denied) return denied

  try {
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
    const invalid = courseWriteError(body)
    if (invalid) return NextResponse.json({ error: invalid }, { status: 400 })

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

    const course = await db.course.create({
      data: {
        title: body.title.trim(),
        slug,
        description: body.description ?? '',
        banner: body.banner ?? '',
        embeds: body.embeds ?? '',
      },
    })

    return NextResponse.json(course, { status: 201 })
  } catch (error) {
    if (isUniqueViolation(error)) {
      return NextResponse.json(
        { error: 'A course with this slug already exists' },
        { status: 409 }
      )
    }
    console.error('Create course error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}