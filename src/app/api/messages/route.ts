import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { logOperation } from '@/lib/log-operation'
import { requirePermission } from '@/lib/require-admin'
import { parseListLimit, wantsCount } from '@/lib/list-params'

/**
 * GET /api/messages
 * Feature #18 retention cleanup is DELETE { bulk: 'cleanup', retentionDays }
 * (default 90, floor 30) — never a GET, which a cross-site link could fire.
 */
export async function GET(request: NextRequest) {
  // Contact messages are private correspondence — admin only.
  const denied = await requirePermission(request, 'messages')
  if (denied) return denied

  try {
    // Cleanup used to run here via ?cleanup=true — a destructive GET.
    // The session cookie is SameSite=Lax, so a cross-site top-level link
    // an admin merely opened carried it and deleted mail. Cleanup now
    // lives on DELETE { bulk: 'cleanup', retentionDays }; refuse here.
    if (request.nextUrl.searchParams.get('cleanup') === 'true') {
      return NextResponse.json(
        { error: 'Cleanup is a DELETE with { bulk: "cleanup", retentionDays }' },
        { status: 400 }
      )
    }

    // Count-only callers (dashboard/backup stats) get the number without
    // downloading the whole private inbox.
    if (wantsCount(request.nextUrl.searchParams)) {
      // ?unread=true: the navbar bell badge needs the true unread total
      // without downloading the inbox to count it client-side.
      const where = request.nextUrl.searchParams.get('unread') === 'true' ? { read: false } : undefined
      const count = await db.contactMessage.count({ where })
      return NextResponse.json({ count })
    }

    // --- Return remaining messages ---------------------------------------
    const messages = await db.contactMessage.findMany({
      orderBy: { createdAt: 'desc' },
      take: parseListLimit(request.nextUrl.searchParams.get('limit')),
    })

    return NextResponse.json(messages)
  } catch (error) {
    console.error('Get messages error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

/**
 * PUT /api/messages
 * Body: { id: string, read?: boolean, replied?: boolean, replyNote?: string }
 * Legacy bulk-update endpoint — kept for backwards compatibility. Prefer PATCH /api/messages/[id].
 */
export async function PUT(request: NextRequest) {
  const denied = await requirePermission(request, 'messages')
  if (denied) return denied

  try {
    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    // Bulk mark-all-read: one updateMany instead of the bell firing one
    // PUT per unread message (and only ever marking the loaded page).
    if (body.bulk === 'read' && body.read === true) {
      const result = await db.contactMessage.updateMany({
        where: { read: false },
        data: { read: true },
      })
      return NextResponse.json({ success: true, updatedCount: result.count })
    }

    if (typeof body.id !== 'string' || !body.id) {
      return NextResponse.json(
        { error: 'Message ID is required' },
        { status: 400 }
      )
    }

    const existing = await db.contactMessage.findUnique({
      where: { id: body.id },
    })

    if (!existing) {
      return NextResponse.json(
        { error: 'Message not found' },
        { status: 404 }
      )
    }

    const data: {
      read?: boolean
      replied?: boolean
      repliedAt?: Date | null
      replyNote?: string
    } = {}
    if (typeof body.read === 'boolean') data.read = body.read
    if (typeof body.replied === 'boolean') {
      data.replied = body.replied
      data.repliedAt = body.replied ? new Date() : null
    }
    if (typeof body.replyNote === 'string') data.replyNote = body.replyNote.slice(0, 4000)

    const message = await db.contactMessage.update({
      where: { id: body.id },
      data,
    })

    return NextResponse.json(message)
  } catch (error) {
    console.error('Update message error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

/**
 * DELETE /api/messages
 *
 * Single-message delete:
 *   Body: { id: string }
 *
 * Bulk "delete all read messages" (Feature #18):
 *   Body: { bulk: 'read' }
 *
 * Retention cleanup (Feature #18):
 *   Body: { bulk: 'cleanup', retentionDays?: number }
 *
 * Bulk delete by ids:
 *   Body: { ids: string[] }
 */
export async function DELETE(request: NextRequest) {
  const denied = await requirePermission(request, 'messages')
  if (denied) return denied

  try {
    const body = await request.json().catch(() => ({}))

    // --- Bulk: retention cleanup (Feature #18) ---------------------------
    if (body?.bulk === 'cleanup') {
      const MIN_RETENTION_DAYS = 30
      const raw = body.retentionDays
      // Strict integer: "30abc"/1.5 must fall back, not parse — this deletes.
      const parsed =
        typeof raw === 'number' && Number.isInteger(raw) ? raw
        : typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw)
        : NaN
      const retentionDays = Math.min(
        3650,
        Math.max(MIN_RETENTION_DAYS, Number.isFinite(parsed) ? parsed : 90)
      )
      const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000)
      const result = await db.contactMessage.deleteMany({
        where: { createdAt: { lt: cutoff } },
      })
      if (result.count > 0) {
        await logOperation({
          action: 'message.auto_cleanup',
          entityType: 'ContactMessage',
          details: `Deleted ${result.count} message(s) older than ${retentionDays} day(s) (cutoff ${cutoff.toISOString()}).`,
        })
      }
      return NextResponse.json({ success: true, deletedCount: result.count, retentionDays })
    }

    // --- Bulk: delete all read messages ---------------------------------
    if (body?.bulk === 'read') {
      const result = await db.contactMessage.deleteMany({
        where: { read: true },
      })
      await logOperation({
        action: 'message.bulk_delete_read',
        entityType: 'ContactMessage',
        details: `Bulk-deleted ${result.count} read message(s).`,
      })
      console.log(
        `[messages] Bulk delete read: removed ${result.count} message(s).`
      )
      return NextResponse.json({ success: true, deletedCount: result.count })
    }

    // --- Bulk: delete by ids --------------------------------------------
    if (Array.isArray(body?.ids) && body.ids.length > 0) {
      // Non-string/huge id lists reached Prisma as a 500; bound them.
      const ids = body.ids.filter((id: unknown) => typeof id === 'string' && id.length <= 200).slice(0, 500)
      if (ids.length === 0) {
        return NextResponse.json({ error: 'No valid message ids' }, { status: 400 })
      }
      const result = await db.contactMessage.deleteMany({
        where: { id: { in: ids } },
      })
      await logOperation({
        action: 'message.bulk_delete',
        entityType: 'ContactMessage',
        details: `Bulk-deleted ${result.count} message(s) by id.`,
      })
      return NextResponse.json({ success: true, deletedCount: result.count })
    }

    // --- Single delete --------------------------------------------------
    if (typeof body?.id !== 'string' || !body.id) {
      return NextResponse.json(
        { error: 'Message ID is required' },
        { status: 400 }
      )
    }

    const existing = await db.contactMessage.findUnique({
      where: { id: body.id },
    })

    if (!existing) {
      return NextResponse.json(
        { error: 'Message not found' },
        { status: 404 }
      )
    }

    await db.contactMessage.delete({
      where: { id: body.id },
    })

    await logOperation({
      action: 'message.delete',
      entityType: 'ContactMessage',
      entityId: body.id,
      details: `Deleted message from "${existing.name}" <${existing.email}> — subject: "${existing.subject || '(none)'}".`,
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Delete message error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
