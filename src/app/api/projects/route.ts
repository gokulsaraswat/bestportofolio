import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { generateSlug, isUniqueViolation, isValidSlug } from '@/lib/slug'
import { logOperation, logError } from '@/lib/log-operation'
import { requirePermission, sectionGate } from '@/lib/require-admin'
import { publicCacheHeaders } from '@/lib/cache-headers'
import { HIDDEN_PUBLIC_SLUGS, isHiddenPublicSlug } from '@/lib/public-content'
import { parseListLimit, wantsCount } from '@/lib/list-params'

export async function GET(request: NextRequest) {
  const gate = await sectionGate(request, 'projects', 'enableProjects')
  if (gate) return gate
  try {
    const { searchParams } = new URL(request.url)
    const featured = searchParams.get('featured')
    const slug = searchParams.get('slug')

    const where: Record<string, unknown> = {}

    // Test/sample rows stay visible in admin (to delete), hidden publicly.
    const isAdmin = !(await requirePermission(request, 'projects'))
    if (!isAdmin) where.slug = { notIn: [...HIDDEN_PUBLIC_SLUGS.projects] }

    if (featured !== null) {
      where.featured = featured === 'true'
    }

    // Single-project lookup (detail page): without it the page downloaded
    // every project row — long descriptions, diagrams, embeds — to find one.
    if (slug) {
      const project = await db.project.findUnique({ where: { slug } })
      if (!project || (isHiddenPublicSlug('projects', slug) && !isAdmin)) {
        return NextResponse.json({ error: 'Project not found' }, { status: 404 })
      }
      return NextResponse.json(project, { headers: publicCacheHeaders(request) })
    }

    if (wantsCount(searchParams)) {
      const count = await db.project.count({ where })
      return NextResponse.json({ count }, { headers: publicCacheHeaders(request) })
    }

    const projects = await db.project.findMany({
      where: Object.keys(where).length > 0 ? where : undefined,
      orderBy: { createdAt: 'desc' },
      take: parseListLimit(searchParams.get('limit')),
    })

    return NextResponse.json(projects, { headers: publicCacheHeaders(request) })
  } catch (error) {
    console.error('Get projects error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

/** Normalize a JSON-array-like field to a JSON string. Falls back to default. */
function normalizeJsonArrayField(
  value: unknown,
  defaultValue = '[]'
): string {
  if (value == null || value === '') return defaultValue
  if (typeof value === 'string') {
    // Validate it parses; otherwise fall back to default
    try {
      JSON.parse(value)
      return value
    } catch {
      return defaultValue
    }
  }
  if (Array.isArray(value)) {
    return JSON.stringify(value)
  }
  if (typeof value === 'object') {
    return JSON.stringify(value)
  }
  return defaultValue
}

export async function POST(request: NextRequest) {
  const denied = await requirePermission(request, 'projects')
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

    if (typeof body.description !== 'string' || !body.description.trim()) {
      return NextResponse.json(
        { error: 'Description is required' },
        { status: 400 }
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

    const project = await db.project.create({
      data: {
        title: body.title,
        slug,
        description: body.description,
        shortDesc: body.shortDesc ?? '',
        banner: body.banner ?? '',
        website: body.website ?? '',
        downloadLink: body.downloadLink ?? '',
        repository: body.repository ?? '',
        stack: normalizeJsonArrayField(body.stack, '[]'),
        screenshots: normalizeJsonArrayField(body.screenshots, '[]'),
        featured: body.featured ?? false,
        complexity: typeof body.complexity === 'number' ? body.complexity : 1,
        role: body.role ?? '',
        process: body.process ?? '',
        results: body.results ?? '',
        architectureDiagramUrl: body.architectureDiagramUrl ?? '',
        dbSchemaUrl: body.dbSchemaUrl ?? '',
        adrContent: body.adrContent ?? '',
        cicdSnippet: body.cicdSnippet ?? '',
        iacSnippet: body.iacSnippet ?? '',
        observabilityUrl: body.observabilityUrl ?? '',
        testCoverageUrl: body.testCoverageUrl ?? '',
        performanceMetrics: body.performanceMetrics ?? '',
        securityImplementation: body.securityImplementation ?? '',
        swaggerUrl: body.swaggerUrl ?? '',
        terminalSessionUrl: body.terminalSessionUrl ?? '',
        behindTheScenes: body.behindTheScenes ?? '',
        videoUrl: body.videoUrl ?? '',
        // Multi-diagram architecture gallery (JSON array of {title,url,description,type})
        architectureDiagrams: normalizeJsonArrayField(body.architectureDiagrams, '[]'),
        // Team / contributors
        contributors: normalizeJsonArrayField(body.contributors, '[]'),
        showTeam: body.showTeam ?? false,
        // Embeds (JSON array of URLs / custom embeds)
        embeds: normalizeJsonArrayField(body.embeds, '[]'),
      },
    })

    await logOperation({
      action: 'project.create',
      entityType: 'project',
      entityId: project.id,
      details: JSON.stringify({ title: project.title, slug: project.slug }),
    })

    return NextResponse.json(project, { status: 201 })
  } catch (error) {
    if (isUniqueViolation(error)) {
      return NextResponse.json(
        { error: 'A project with this slug already exists' },
        { status: 409 }
      )
    }
    console.error('Create project error:', error)
    await logError('project.create', error, { entityType: 'project' })
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
