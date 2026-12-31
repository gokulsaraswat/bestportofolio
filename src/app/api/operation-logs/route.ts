import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requirePermission } from '@/lib/require-admin'
import { parseListLimit } from '@/lib/list-params'

export async function GET(request: NextRequest) {
  // Operation logs record admin activity and failed-login usernames.
  const denied = await requirePermission(request, 'logs')
  if (denied) return denied

  try {
    const { searchParams } = new URL(request.url)
    // Strict digits (parseInt("10abc") silently meant 10).
    const limit = parseListLimit(searchParams.get('limit')) ?? 1000

    const logs = await db.operationLog.findMany({
      // 'visit' rows are the visitor counter, not admin activity; a busy
      // site flooded the whole list (and the dashboard's recent activity).
      where: { action: { not: 'visit' } },
      orderBy: { createdAt: 'desc' },
      take: limit,
    })

    return NextResponse.json(logs)
  } catch (error) {
    console.error('Operation logs fetch error:', error)
    return NextResponse.json({ error: 'Failed to fetch operation logs' }, { status: 500 })
  }
}