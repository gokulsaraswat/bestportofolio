import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { logOperation } from '@/lib/log-operation'
import { requirePermission, sectionGate, getAdminSession } from '@/lib/require-admin'
import { parseListLimit } from '@/lib/list-params'
import { getFeatureToggles } from '@/lib/site-settings'
import { isHiddenPublicSlug } from '@/lib/public-content'

/**
 * Comments.
 *
 *   GET  ?entityType=&entityId=   public — the thread for one page
 *   GET  ?all=true                admin  — every comment, for moderation
 *   POST                          public — leave a comment
 *
 * Editing and deleting live in /api/comments/[id] and require a session.
 */

const MAX_NAME = 80
const MAX_EMAIL = 160
const MAX_CONTENT = 4000
const MIN_CONTENT = 2

// A disabled section's threads are not public either: detail APIs gate
// on enableBlog/enableProjects/..., but comments served (and accepted)
// posts for hidden sections by direct call.
const SECTION_GATES = {
  blog: ['blogs', 'enableBlog'],
  project: ['projects', 'enableProjects'],
  course: ['courses', 'enableCourses'],
  snippet: ['snippets', 'enableSnippets'],
} as const

async function gateFor(request: NextRequest, entityType: string) {
  const gate = Object.hasOwn(SECTION_GATES, entityType)
    ? SECTION_GATES[entityType as keyof typeof SECTION_GATES]
    : undefined
  return gate ? sectionGate(request, gate[0], gate[1]) : null
}

// Slice without splitting a surrogate pair (a lone half renders as �
// in the thread and the moderation queue).
function cap(value: string, max: number): string {
  const sliced = value.slice(0, max)
  const last = sliced.charCodeAt(sliced.length - 1)
  return last >= 0xd800 && last <= 0xdbff ? sliced.slice(0, -1) : sliced
}

/** Cheap heuristics — enough to stop drive-by link spam without a service. */
function looksLikeSpam(content: string): boolean {
  const links = (content.match(/https?:\/\//gi) || []).length
  if (links > 3) return true
  if (/\b(viagra|casino|crypto giveaway|forex signals)\b/i.test(content)) return true
  // Long runs of one character, e.g. "aaaaaaaaaaaaaaaa".
  if (/(.)\1{25,}/.test(content)) return true
  return false
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)

    // Moderation view: the whole list, newest first.
    if (searchParams.get('all') === 'true') {
      const denied = await requirePermission(request, 'comments')
      if (denied) return denied
      // Bounded: moderation downloaded every comment (emails included)
      // however large the table grew.
      const comments = await db.comment.findMany({
        orderBy: { createdAt: 'desc' },
        take: parseListLimit(searchParams.get('limit')) ?? 1000,
      })
      return NextResponse.json(comments)
    }

    const entityType = searchParams.get('entityType')
    const entityId = searchParams.get('entityId')

    if (!entityType || !entityId) {
      return NextResponse.json(
        { error: 'entityType and entityId are required' },
        { status: 400 }
      )
    }

    if (!['blog', 'project', 'course', 'snippet'].includes(entityType) || entityId.length > 200) {
      return NextResponse.json({ error: 'Unknown content item' }, { status: 404 })
    }
    // Comments off hides existing threads too, not just new posts;
    // hidden sample rows have no public thread at all.
    const toggles = await getFeatureToggles()
    if (toggles && !toggles.commentsEnabled) {
      return NextResponse.json({ error: 'Comments are disabled' }, { status: 403 })
    }
    const gate = await gateFor(request, entityType)
    if (gate) return gate
    if (
      (entityType === 'blog' && isHiddenPublicSlug('blogs', entityId)) ||
      (entityType === 'project' && isHiddenPublicSlug('projects', entityId)) ||
      (entityType === 'snippet' && isHiddenPublicSlug('snippets', entityId))
    ) {
      return NextResponse.json({ error: 'Unknown content item' }, { status: 404 })
    }
    const comments = await db.comment.findMany({
      where: { entityType, entityId },
      orderBy: { createdAt: 'desc' },
      take: 200,
      // Commenter emails are collected for replies, not for publication.
      select: {
        id: true,
        name: true,
        content: true,
        entityType: true,
        entityId: true,
        createdAt: true,
      },
    })

    return NextResponse.json(comments)
  } catch (error) {
    console.error('Comments fetch error:', error)
    return NextResponse.json({ error: 'Failed to fetch comments' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    // Ft: non-logged visitors cannot comment (like is open to anyone).
    const session = await getAdminSession(request)
    if (!session) return NextResponse.json({ error: 'Log in to comment' }, { status: 401 })
    const toggles = await getFeatureToggles()
    if (toggles && !toggles.commentsEnabled) {
      return NextResponse.json({ error: 'Comments are disabled' }, { status: 403 })
    }
    // Fields cap at ~4.3k chars; refuse a huge body before parsing it.
    const declared = Number(request.headers.get('content-length') ?? 0)
    if (Number.isFinite(declared) && declared > 16384) {
      return NextResponse.json({ error: 'Comment is too large' }, { status: 413 })
    }
    const body = await request.json().catch(() => null)
    const { name, email, content, entityType, entityId } = (body ?? {}) as Record<string, unknown>

    // Non-string JSON (number/object) must be a 400, not a 500 from
    // calling .trim() on it or handing it to Prisma.
    if (
      (name != null && typeof name !== 'string') ||
      typeof content !== 'string' || !content.trim() ||
      typeof entityType !== 'string' || !entityType ||
      typeof entityId !== 'string' || !entityId || entityId.length > 200 ||
      (email != null && typeof email !== 'string')
    ) {
      return NextResponse.json(
        { error: 'Name, content, entityType, and entityId are required' },
        { status: 400 }
      )
    }

    // Control/bidi-override chars in the name disguise the commenter in
    // the thread, moderation queue and operation log (contact strips
    // them for the same reason).
    const singleLine = (v: string) =>
      v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim()
    const cleanName = cap(singleLine(typeof name === 'string' && name.trim() ? name : session.username), MAX_NAME)
    const cleanEmail = cap(singleLine(typeof email === 'string' ? email : ''), MAX_EMAIL)
    const cleanContent = content.trim()

    if (cleanContent.length < MIN_CONTENT) {
      return NextResponse.json({ error: 'Comment is too short' }, { status: 400 })
    }
    if (cleanContent.length > MAX_CONTENT) {
      return NextResponse.json(
        { error: `Comment must be ${MAX_CONTENT} characters or fewer` },
        { status: 400 }
      )
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return NextResponse.json({ error: 'Email address looks invalid' }, { status: 400 })
    }
    if (looksLikeSpam(cleanContent)) {
      return NextResponse.json(
        { error: 'That comment looks like spam. Please rephrase.' },
        { status: 422 }
      )
    }

    const gate = await gateFor(request, entityType)
    if (gate) return gate
    // Reject a comment attached to something that does not exist, so the
    // moderation queue cannot be filled with orphans.
    const exists = await entityExists(entityType, entityId)
    if (!exists) {
      return NextResponse.json({ error: 'Unknown content item' }, { status: 404 })
    }

    const comment = await db.comment.create({
      data: {
        name: cleanName,
        email: cleanEmail,
        content: cleanContent,
        entityType,
        entityId,
      },
      select: {
        id: true,
        name: true,
        content: true,
        entityType: true,
        entityId: true,
        createdAt: true,
      },
    })

    await logOperation({
      action: 'comment.create',
      entityType: 'comment',
      entityId: comment.id,
      details: `New comment by ${cleanName} on ${entityType}/${entityId}`,
      actor: 'visitor',
    })

    return NextResponse.json(comment, { status: 201 })
  } catch (error) {
    console.error('Comment create error:', error)
    return NextResponse.json({ error: 'Failed to post comment' }, { status: 500 })
  }
}

/** entityId is a slug for every commentable type. */
async function entityExists(entityType: string, entityId: string): Promise<boolean> {
  switch (entityType) {
    case 'blog': {
      if (isHiddenPublicSlug('blogs', entityId)) return false
      // Drafts are not commentable (also avoids confirming a draft slug exists).
      const blog = await db.blogPost.findUnique({
        where: { slug: entityId },
        select: { published: true, scheduledAt: true },
      })
      return !!blog && (blog.published || (blog.scheduledAt !== null && blog.scheduledAt <= new Date()))
    }
    case 'project':
      if (isHiddenPublicSlug('projects', entityId)) return false
      return !!(await db.project.findUnique({ where: { slug: entityId }, select: { id: true } }))
    case 'course':
      return !!(await db.course.findUnique({ where: { slug: entityId }, select: { id: true } }))
    case 'snippet': {
      if (isHiddenPublicSlug('snippets', entityId)) return false
      const snippet = await db.codeSnippet.findUnique({
        where: { slug: entityId },
        select: { published: true, scheduledAt: true },
      })
      return !!snippet && (snippet.published || (snippet.scheduledAt !== null && snippet.scheduledAt <= new Date()))
    }
    default:
      return false
  }
}
