import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getAdminSession } from '@/lib/require-admin'

/**
 * Logged-in progress sync (Ft): saved list, recently viewed, likes
 * and read marks follow the account across devices. Stored as one
 * capped JSON row per user (Todo table, entityType='progress') so
 * no schema migration is needed; only the owner of the row can
 * read/write it (session sub must match).
 */
const MAX_BYTES = 24_000

async function rowFor(userId: string) {
  return db.todo.findFirst({ where: { entityType: 'progress', entityId: userId } })
}

export async function GET(request: NextRequest) {
  const session = await getAdminSession(request)
  if (!session) return NextResponse.json({ authenticated: false }, { status: 200 })
  const row = await rowFor(session.sub).catch(() => null)
  let progress: unknown = null
  try { progress = row?.description ? JSON.parse(row.description) : null } catch { progress = null }
  return NextResponse.json({ authenticated: true, username: session.username, role: session.role, progress })
}

export async function PUT(request: NextRequest) {
  const session = await getAdminSession(request)
  if (!session) return NextResponse.json({ error: 'Sign in first' }, { status: 401 })
  const body = await request.json().catch(() => null)
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ error: 'Invalid progress' }, { status: 400 })
  }
  const clean: Record<string, unknown> = {}
  for (const key of ['saved', 'recent', 'likes', 'read'] as const) {
    if (Array.isArray(body[key])) clean[key] = body[key].slice(0, 200)
  }
  const json = JSON.stringify(clean)
  if (json.length > MAX_BYTES) return NextResponse.json({ error: 'Progress too large' }, { status: 413 })
  const existing = await rowFor(session.sub)
  if (existing) {
    await db.todo.update({ where: { id: existing.id }, data: { description: json } })
  } else {
    await db.todo.create({
      data: { title: 'progress', description: json, status: 'done', entityType: 'progress', entityId: session.sub, assignee: session.username },
    })
  }
  return NextResponse.json({ success: true })
}
