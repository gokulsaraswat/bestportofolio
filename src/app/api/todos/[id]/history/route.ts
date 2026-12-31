import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requirePermission } from '@/lib/require-admin'

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requirePermission(request, 'todos')
  if (denied) return denied

  try {
    const { id } = await params

    const history = await db.todoHistory.findMany({
      where: { todoId: id },
      orderBy: { createdAt: 'desc' },
      take: 500,
    })

    return NextResponse.json(history)
  } catch (error) {
    console.error('Todo history fetch error:', error)
    return NextResponse.json({ error: 'Failed to fetch history' }, { status: 500 })
  }
}