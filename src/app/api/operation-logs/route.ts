import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requirePermission } from '@/lib/require-admin'

export async function GET(request: NextRequest) {
  // Operation logs record admin activity and failed-login usernames.
  const denied = await requirePermission(request, 'logs')
  if (denied) return denied

  try {
    const { searchParams } = new URL(request.url)
    const parsedLimit = parseInt(searchParams.get('limit') || '1000', 10)
    const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(parsedLimit, 1), 1000) : 1000

    const logs = await db.operationLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
    })

    return NextResponse.json(logs)
  } catch (error) {
    console.error('Operation logs fetch error:', error)
    return NextResponse.json({ error: 'Failed to fetch operation logs' }, { status: 500 })
  }
}