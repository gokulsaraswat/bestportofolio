import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requirePermission } from '@/lib/require-admin'
import { getSiteSettings } from '@/lib/site-settings'
import { boolSetting } from '@/lib/settings-registry'
import { Prisma } from '@prisma/client'
import { pickFields } from '@/lib/pick-fields'

export async function GET(request: NextRequest) {
  // This endpoint dumps every table, including contact messages and admin
  // accounts. It was previously reachable by anyone.
  const denied = await requirePermission(request, 'backup')
  if (denied) return denied

  try {
    // FIX: Support entity filtering via query param
    const { searchParams } = new URL(request.url)
    const entitiesParam = searchParams.get('entities')
    const entities = entitiesParam ? entitiesParam.split(',').map(e => e.trim()) : null

    // If no entities specified, export all except users/messages when
    // the admin turned those backup defaults off (Settings > Backup).
    const settings = entities ? {} : await getSiteSettings()
    const includeBlogs = !entities || entities.includes('blogs')
    const includeProjects = !entities || entities.includes('projects')
    const includeCourses = !entities || entities.includes('courses')
    const includeSnippets = !entities || entities.includes('snippets')
    const includeMessages = entities ? entities.includes('messages') : boolSetting(settings, 'backupIncludeMessages')
    const includeTodos = !entities || entities.includes('todos')
    const includeProfile = !entities || entities.includes('profile')
    const includeComments = !entities || entities.includes('comments')
    const includeBlogIdeas = !entities || entities.includes('blogIdeas')
    const includeOperationLogs = !entities || entities.includes('operationLogs')
    const includeUsers = entities ? entities.includes('users') : boolSetting(settings, 'backupIncludeUsers')

    const queries: Promise<[string, unknown]>[] = []
    if (includeProfile) queries.push(db.profile.findFirst().then(p => ['profile', p]))
    if (includeBlogs) queries.push(db.blogPost.findMany({ orderBy: { createdAt: 'desc' } }).then(p => ['blogs', p]))
    if (includeProjects) queries.push(db.project.findMany({ orderBy: { createdAt: 'desc' } }).then(p => ['projects', p]))
    if (includeCourses) queries.push(db.course.findMany({ orderBy: { createdAt: 'desc' }, include: { chapters: { orderBy: { order: 'asc' } } } }).then(p => ['courses', p]))
    if (includeSnippets) queries.push(db.codeSnippet.findMany({ orderBy: { createdAt: 'desc' } }).then(p => ['snippets', p]))
    if (includeMessages) queries.push(db.contactMessage.findMany({ orderBy: { createdAt: 'desc' } }).then(p => ['messages', p]))
    if (includeTodos) queries.push(db.todo.findMany({ orderBy: { createdAt: 'desc' } }).then(p => ['todos', p]))
    if (includeComments) queries.push(db.comment.findMany({ orderBy: { createdAt: 'desc' } }).then(p => ['comments', p]))
    if (includeUsers) queries.push(db.adminUser.findMany({ orderBy: { createdAt: 'desc' }, select: { id: true, username: true, role: true, permissions: true, totpEnabled: true } }).then(p => ['users', p]))

    if (includeBlogIdeas) queries.push(db.blogIdea.findMany({ orderBy: { createdAt: 'desc' } }).then(p => ['blogIdeas', p]))
    if (includeOperationLogs) queries.push(db.operationLog.findMany({ orderBy: { createdAt: 'desc' }, take: 1000 }).then(p => ['operationLogs', p]))

    const results = await Promise.all(queries)

    const data: Record<string, unknown > = {}
    for (const [key, value] of results ) {
      data[key as string] = value
    }

    const backup = {
      exportedAt: new Date().toISOString(),
      version: 2,
      entities: entities || ['all'],
      data,
    }

    return new NextResponse(JSON.stringify(backup, null, 2), {
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="portfolio-backup-${new Date().toISOString().slice(0, 10)}.json"`,
      },
    })
  } catch (error) {
    console.error('Backup failed:', error)
    return NextResponse.json({ error: 'Backup failed' }, { status: 500 })
  }
}

const MAX_BACKUP_BYTES = 10 * 1024 * 1024
const MAX_ROWS_PER_ENTITY = 5000

type Row = Record<string, unknown>

function rows(value: unknown): Row[] {
  if (!Array.isArray(value)) return []
  return value
    .slice(0, MAX_ROWS_PER_ENTITY)
    .filter((r): r is Row => !!r && typeof r === 'object' && !Array.isArray(r))
}

function validDate(value: unknown): Date | undefined {
  if (typeof value !== 'string' && !(value instanceof Date)) return undefined
  const d = new Date(value as string)
  return Number.isFinite(d.getTime()) ? d : undefined
}

export async function POST(request: NextRequest) {
  const denied = await requirePermission(request, 'backup')
  if (denied) return denied

  try {
    // Support both JSON body and FormData, size-capped either way: an
    // unbounded upload was parsed and row-by-row inserted as-is.
    let body: { data?: Record<string, unknown> }

    const contentType = request.headers.get('content-type') || ''

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData()
      const file = formData.get('file') as File | null
      if (!file) {
        return NextResponse.json({ error: 'No file provided' }, { status: 400 })
      }
      if (file.size > MAX_BACKUP_BYTES) {
        return NextResponse.json({ error: 'Backup file too large' }, { status: 413 })
      }
      body = JSON.parse(await file.text())
    } else {
      const text = await request.text()
      if (text.length > MAX_BACKUP_BYTES) {
        return NextResponse.json({ error: 'Backup payload too large' }, { status: 413 })
      }
      body = JSON.parse(text)
    }

    const data = body?.data
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return NextResponse.json({ error: 'Invalid backup format: missing data' }, { status: 400 })
    }

    // Every row goes through pickFields: unknown keys / nested relation
    // objects previously reached Prisma verbatim and aborted the restore
    // half-way (after earlier entities were already written).
    const restored: Record<string, number> = {}

    if (data.profile && typeof data.profile === 'object' && !Array.isArray(data.profile)) {
      const rest = pickFields(data.profile as Row, Prisma.ProfileScalarFieldEnum)
      const existing = await db.profile.findFirst()
      if (existing) {
        await db.profile.update({ where: { id: existing.id }, data: rest as any })
      } else {
        await db.profile.create({ data: rest as any })
      }
      restored.profile = 1
    }

    // Slug-keyed upserts; rows without a usable slug are skipped and
    // not counted (previously slug: undefined crashed mid-restore).
    const upsertBySlug = async (
      list: Row[],
      fields: Record<string, string>,
      upsert: (slug: string, rest: Row) => Promise<unknown>,
    ) => {
      let count = 0
      for (const row of list) {
        if (typeof row.slug !== 'string' || !row.slug.trim()) continue
        await upsert(row.slug, pickFields(row, fields))
        count++
      }
      return count
    }

    restored.blogs = await upsertBySlug(rows(data.blogs), Prisma.BlogPostScalarFieldEnum, (slug, rest) =>
      db.blogPost.upsert({ where: { slug }, create: rest as any, update: rest as any }))
    restored.projects = await upsertBySlug(rows(data.projects), Prisma.ProjectScalarFieldEnum, (slug, rest) =>
      db.project.upsert({ where: { slug }, create: rest as any, update: rest as any }))
    restored.snippets = await upsertBySlug(rows(data.snippets), Prisma.CodeSnippetScalarFieldEnum, (slug, rest) =>
      db.codeSnippet.upsert({ where: { slug }, create: rest as any, update: rest as any }))

    // Courses with chapters. Chapter parentId is remapped old-id ->
    // new-id in a second pass; it was previously dropped, flattening
    // every restored course hierarchy.
    {
      let count = 0
      for (const course of rows(data.courses)) {
        if (typeof course.slug !== 'string' || !course.slug.trim()) continue
        const courseRest = pickFields(course, Prisma.CourseScalarFieldEnum)
        const existingCourse = await db.course.findUnique({ where: { slug: course.slug } })
        let resolvedCourseId: string
        if (existingCourse) {
          await db.course.update({ where: { slug: course.slug }, data: courseRest as any })
          await db.courseChapter.deleteMany({ where: { courseId: existingCourse.id } })
          resolvedCourseId = existingCourse.id
        } else {
          resolvedCourseId = (await db.course.create({ data: courseRest as any })).id
        }
        const idMap = new Map<string, string>()
        const chapters = rows(course.chapters)
        for (const chapter of chapters) {
          if (typeof chapter.title !== 'string' || typeof chapter.slug !== 'string') continue
          const { parentId: _parent, courseId: _course, ...chRest } =
            pickFields(chapter, Prisma.CourseChapterScalarFieldEnum)
          const created = await db.courseChapter.create({
            data: { ...chRest, courseId: resolvedCourseId } as any,
          })
          if (typeof chapter.id === 'string') idMap.set(chapter.id, created.id)
        }
        for (const chapter of chapters) {
          const newId = typeof chapter.id === 'string' ? idMap.get(chapter.id) : undefined
          const newParent = typeof chapter.parentId === 'string' ? idMap.get(chapter.parentId) : undefined
          if (newId && newParent && newId !== newParent) {
            await db.courseChapter.update({ where: { id: newId }, data: { parentId: newParent } })
          }
        }
        count++
      }
      restored.courses = count
    }

    // Append-only entities dedupe on natural key + original createdAt,
    // and createdAt is preserved on insert — without that, the dedupe
    // check could never match a previously restored row (its createdAt
    // was the first restore time), so every re-import duplicated
    // todos/comments/blog-ideas/messages.
    {
      let count = 0
      for (const todo of rows(data.todos)) {
        if (typeof todo.title !== 'string' || !todo.title.trim()) continue
        const createdAt = validDate(todo.createdAt)
        const exists = await db.todo.findFirst({
          where: { title: todo.title, ...(createdAt ? { createdAt } : {}) },
        })
        if (!exists) {
          await db.todo.create({
            data: { ...pickFields(todo, Prisma.TodoScalarFieldEnum), ...(createdAt ? { createdAt } : {}) } as any,
          })
          count++
        }
      }
      restored.todos = count
    }
    {
      let count = 0
      for (const comment of rows(data.comments)) {
        if (typeof comment.content !== 'string' || typeof comment.email !== 'string') continue
        const createdAt = validDate(comment.createdAt)
        const exists = await db.comment.findFirst({
          where: {
            email: comment.email,
            content: comment.content,
            ...(typeof comment.entityId === 'string' ? { entityId: comment.entityId } : {}),
            ...(createdAt ? { createdAt } : {}),
          },
        })
        if (!exists) {
          await db.comment.create({
            data: { ...pickFields(comment, Prisma.CommentScalarFieldEnum), ...(createdAt ? { createdAt } : {}) } as any,
          })
          count++
        }
      }
      restored.comments = count
    }
    {
      let count = 0
      for (const idea of rows(data.blogIdeas)) {
        if (typeof idea.title !== 'string' || !idea.title.trim()) continue
        const createdAt = validDate(idea.createdAt)
        const exists = await db.blogIdea.findFirst({
          where: { title: idea.title, ...(createdAt ? { createdAt } : {}) },
        })
        if (!exists) {
          await db.blogIdea.create({
            data: { ...pickFields(idea, Prisma.BlogIdeaScalarFieldEnum), ...(createdAt ? { createdAt } : {}) } as any,
          })
          count++
        }
      }
      restored.blogIdeas = count
    }
    {
      let count = 0
      for (const message of rows(data.messages)) {
        if (typeof message.email !== 'string' || typeof message.message !== 'string') continue
        const createdAt = validDate(message.createdAt)
        const exists = await db.contactMessage.findFirst({
          where: {
            email: message.email,
            message: message.message,
            ...(createdAt ? { createdAt } : {}),
          },
        })
        if (!exists) {
          await db.contactMessage.create({
            data: { ...pickFields(message, Prisma.ContactMessageScalarFieldEnum), ...(createdAt ? { createdAt } : {}) } as any,
          })
          count++
        }
      }
      restored.messages = count
    }

    // Operation logs and admin users are export-only: restoring logs
    // would forge history, and user rows carry no password hashes.

    const parts = Object.entries(restored).filter(([, v]) => v > 0).map(([k, v]) => `${v} ${k}`).join(', ')
    return NextResponse.json({
      success: true,
      restored,
      message: `Restored: ${parts || 'nothing'}`,
    })
  } catch (error) {
    // Generic message: the raw Prisma error leaked schema/column detail.
    console.error('Restore failed:', error)
    return NextResponse.json({ error: 'Restore failed. Check the backup file format.' }, { status: 500 })
  }
}
