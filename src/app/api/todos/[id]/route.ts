import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requirePermission } from '@/lib/require-admin'

function diffFields(oldRec: Record<string, unknown>, newBody: Record<string, unknown>): Array<{ field: string; oldValue: string; newValue: string }> {
  const changes: Array<{ field: string; oldValue: string; newValue: string }> = []
  const trackFields = ['title', 'description', 'status', 'priority', 'assignee', 'remarks', 'dueDate']
  for (const f of trackFields) {
    if (!(f in newBody)) continue
    const ov = String(oldRec[f] ?? '')
    const nv = String(newBody[f] ?? '')
    if (ov !== nv) changes.push({ field: f, oldValue: ov, newValue: nv })
  }
  return changes
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requirePermission(request, 'todos')
  if (denied) return denied

  try {
    const { id } = await params
    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    const existing = await db.todo.findUnique({ where: { id } })
    if (!existing) return NextResponse.json({ error: 'Todo not found' }, { status: 404 })

    // Determine data to update
    const updateData: Record<string, unknown> = { updatedAt: new Date() }

    // Only well-typed, in-enum, capped values: a number/object field
    // reached Prisma as a 500 and an unknown status vanished from the
    // board's filters. Invalid values are ignored, not stored.
    const textField = (key: string, max: number) => {
      if (typeof body[key] === 'string') updateData[key] = body[key].slice(0, max)
    }
    if (typeof body.title === 'string' && body.title.trim()) {
      updateData.title = body.title.trim().slice(0, 300)
    }
    textField('description', 10000)
    if (['draft', 'in-progress', 'review', 'done'].includes(body.status)) {
      updateData.status = body.status
    }
    if (['low', 'medium', 'high'].includes(body.priority)) {
      updateData.priority = body.priority
    }
    textField('entityType', 100)
    textField('entityId', 200)
    textField('assignee', 200)
    textField('remarks', 10000)
    textField('dueDate', 40)

    // Moving to 'done' stamps + archives; moving OUT of done must undo
    // both, else the reopened todo stayed archived (invisible on the
    // board) with a stale completion time.
    if (updateData.status === 'done' && existing.status !== 'done') {
      updateData.completedAt = new Date()
      updateData.archived = true
    } else if (
      typeof updateData.status === 'string' &&
      updateData.status !== 'done' &&
      existing.status === 'done'
    ) {
      updateData.completedAt = null
      updateData.archived = false
    }

    // Explicit archive toggle wins over the status-derived value.
    if (typeof body.archived === 'boolean') {
      updateData.archived = body.archived
    }

    // Log changes
    // Diff what will actually be stored, not the raw body (invalid
    // values are ignored above but were logged as changes).
    const changes = diffFields(existing as unknown as Record<string, unknown>, updateData)
    const actor = typeof body.actor === 'string' && body.actor ? body.actor.slice(0, 200) : 'admin'

    if (changes.length > 0) {
      await db.todoHistory.createMany({
        data: changes.map(c => ({
          todoId: id,
          action: updateData.status === 'done' && existing.status !== 'done' ? 'completed' : 'updated',
          field: c.field,
          oldValue: c.oldValue,
          newValue: c.newValue,
          actor,
        })),
      })
    }

    const todo = await db.todo.update({ where: { id }, data: updateData })
    return NextResponse.json(todo)
  } catch (error) {
    console.error('Todo update error:', error)
    return NextResponse.json({ error: 'Failed to update todo' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requirePermission(request, 'todos')
  if (denied) return denied

  try {
    const { id } = await params
    // Unknown id was a Prisma throw -> 500 instead of an honest 404.
    const existing = await db.todo.findUnique({ where: { id }, select: { id: true } })
    if (!existing) return NextResponse.json({ error: 'Todo not found' }, { status: 404 })
    await db.todo.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: 'Failed to delete todo' }, { status: 500 })
  }
}