import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSiteSettings } from '@/lib/site-settings'
import { boolSetting } from '@/lib/settings-registry'

/**
 * Visitor counter (Settings > Features > Visitor Counter).
 * Counts are OperationLog rows of action 'visit' — no schema change.
 * POST records one visit (client sends once per browser session);
 * GET returns the total. Both are no-ops while the counter is off,
 * so a disabled counter costs no writes and reveals nothing.
 */

export async function GET() {
  const settings = await getSiteSettings()
  if (!boolSetting(settings, 'showVisitorCount')) {
    return NextResponse.json({ enabled: false, count: 0 })
  }
  const count = await db.operationLog.count({ where: { action: 'visit' } }).catch(() => 0)
  return NextResponse.json({ enabled: true, count })
}

export async function POST(request: NextRequest) {
  const settings = await getSiteSettings()
  if (!boolSetting(settings, 'showVisitorCount')) {
    return NextResponse.json({ enabled: false, count: 0 })
  }
  // Ignore obvious bots; per-IP rate limiting lives in src/proxy.ts.
  const ua = request.headers.get('user-agent') ?? ''
  if (!/bot|crawler|spider|preview/i.test(ua)) {
    await db.operationLog
      .create({ data: { action: 'visit', entityType: 'site', details: '' } })
      .catch(() => {})
  }
  const count = await db.operationLog.count({ where: { action: 'visit' } }).catch(() => 0)
  return NextResponse.json({ enabled: true, count })
}
