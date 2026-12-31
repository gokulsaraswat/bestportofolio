import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requirePermission } from '@/lib/require-admin'
import { parseListLimit, wantsCount } from '@/lib/list-params'

export async function GET(request: NextRequest) {
  // The todo board is internal planning data, not public content.
  const denied = await requirePermission(request, 'todos')
  if (denied) return denied

  try {
    const { searchParams } = new URL(request.url)
    const entityType = searchParams.get('entityType')
    const status = searchParams.get('status')
    const includeArchived = searchParams.get('includeArchived') === 'true'

    const where: Record<string, unknown> = {}
    if (entityType) where.entityType = entityType
    if (status) where.status = status
    if (!includeArchived) where.archived = false

    if (wantsCount(searchParams)) {
      const count = await db.todo.count({ where })
      return NextResponse.json({ count })
    }

    const todos = await db.todo.findMany({
      where: Object.keys(where).length > 0 ? where : { archived: false },
      orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
      take: parseListLimit(searchParams.get('limit')),
    })
    return NextResponse.json(todos)
  } catch (error) {
    console.error('Todos fetch error:', error)
    return NextResponse.json({ error: 'Failed to fetch todos' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const denied = await requirePermission(request, 'todos')
  if (denied) return denied

  try {
    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
    }
    if (typeof body.title !== 'string' || !body.title.trim()) return NextResponse.json({ error: 'Title is required' }, { status: 400 })
    // Non-string fields reached Prisma (500) and arbitrary status/
    // priority values fell out of every board filter and count.
    const text = (v: unknown, max: number) =>
      typeof v === 'string' ? v.slice(0, max) : ''
    const status = ['draft', 'in-progress', 'review', 'done'].includes(body.status)
      ? body.status
      : 'draft'
    const priority = ['low', 'medium', 'high'].includes(body.priority)
      ? body.priority
      : 'medium'

    const todo = await db.todo.create({
      data: {
        title: body.title.trim().slice(0, 300),
        description: text(body.description, 10000),
        status,
        priority,
        entityType: text(body.entityType, 100),
        entityId: text(body.entityId, 200),
        assignee: text(body.assignee, 200),
        remarks: text(body.remarks, 10000),
        dueDate: text(body.dueDate, 40),
        completedAt: status === 'done' ? new Date() : null,
        archived: status === 'done',
      },
    })

    // Log creation
    await db.todoHistory.create({
      data: {
        todoId: todo.id,
        action: 'created',
        field: '',
        oldValue: '',
        newValue: todo.title,
        actor: text(body.actor, 200) || 'admin',
      },
    })

    return NextResponse.json(todo, { status: 201 })
  } catch (error) {
    console.error('Todo create error:', error)
    return NextResponse.json({ error: 'Failed to create todo' }, { status: 500 })
  }
}