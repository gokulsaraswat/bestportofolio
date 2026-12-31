import { NextRequest, NextResponse } from 'next/server'
import { createHash } from 'crypto'
import { db } from '@/lib/db'

/**
 * Likes — anyone may like, one per IP per item (Ft). Stored as
 * OperationLog rows (action='like', entityId=`type:slug`,
 * details=sha256(ip+salt)) so no schema migration is needed and raw
 * IPs are never stored. POST toggles; GET returns count + liked.
 */
const TYPES = ['blog', 'project', 'course', 'snippet']

function ipHash(request: NextRequest): string {
  const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim()
    || request.headers.get('x-real-ip') || 'unknown'
  return createHash('sha256').update(`${ip}:${process.env.AUTH_SECRET || 'like'}`).digest('hex')
}
function valid(type: unknown, id: unknown): type is string {
  return typeof type === 'string' && TYPES.includes(type)
    && typeof id === 'string' && id.length > 0 && id.length <= 200
}
async function state(entityType: string, entityId: string, hash: string) {
  const key = `${entityType}:${entityId}`
  const [count, mine] = await Promise.all([
    db.operationLog.count({ where: { action: 'like', entityType: 'like', entityId: key } }),
    db.operationLog.findFirst({ where: { action: 'like', entityType: 'like', entityId: key, details: hash }, select: { id: true } }),
  ])
  return { count, liked: !!mine, key }
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const entityType = searchParams.get('entityType'); const entityId = searchParams.get('entityId')
  if (!valid(entityType, entityId)) return NextResponse.json({ error: 'Unknown item' }, { status: 404 })
  try {
    const { count, liked } = await state(entityType, entityId as string, ipHash(request))
    return NextResponse.json({ count, liked }, { headers: { 'Cache-Control': 'no-store' } })
  } catch { return NextResponse.json({ count: 0, liked: false }) }
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const { entityType, entityId } = (body ?? {}) as Record<string, unknown>
  if (!valid(entityType, entityId)) return NextResponse.json({ error: 'Unknown item' }, { status: 404 })
  try {
    const hash = ipHash(request)
    const { liked, key } = await state(entityType, entityId as string, hash)
    if (liked) {
      await db.operationLog.deleteMany({ where: { action: 'like', entityType: 'like', entityId: key, details: hash } })
    } else {
      await db.operationLog.create({ data: { action: 'like', entityType: 'like', entityId: key, details: hash, actor: 'visitor' } })
    }
    const after = await state(entityType, entityId as string, hash)
    return NextResponse.json({ count: after.count, liked: after.liked })
  } catch { return NextResponse.json({ error: 'Could not save like' }, { status: 500 }) }
}
