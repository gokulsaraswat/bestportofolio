import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { pickFields } from '@/lib/pick-fields'
import { Prisma } from '@prisma/client'
import { getAdminSession, requirePermission, requireAnyPermission } from '@/lib/require-admin'
import { hasPermission, parsePermissionGrants } from '@/lib/permissions'
import { publicCacheHeaders } from '@/lib/cache-headers'
import { parseSiteSettings } from '@/lib/site-settings'
import { isStaleSampleValue, CONFIRMED_SUFFIX } from '@/lib/settings-registry'
import { safeHref } from '@/lib/safe-url'

export async function GET(request: NextRequest) {
  try {
    const profile = await db.profile.findFirst()

    if (!profile) {
      return NextResponse.json(
        { error: 'Profile not found' },
        { status: 404 }
      )
    }

    // Phone is admin-only: viewer/editor sessions get the public profile.
    // (Profile editing and RAG settings are admin-only sections, so no
    // legitimate non-admin consumer needs the number.)
    if (await requirePermission(request, 'settings')) {
      // siteSettings is the raw admin blob (chat prompt, contact email,
      // backup defaults) — public settings come from /api/settings,
      // which filters by registry visibility. Stale sample avatar /
      // typing lines read as unset here too, unless admin-confirmed.
      const { phone: _phone, siteSettings: _blob, ...publicProfile } = profile
      const markers = parseSiteSettings(profile.siteSettings, true)
      if (
        isStaleSampleValue('avatarUrl', publicProfile.avatar) &&
        markers[`avatarUrl${CONFIRMED_SUFFIX}`] !== true
      ) {
        publicProfile.avatar = ''
      }
      if (
        isStaleSampleValue('heroTypingLines', publicProfile.typingLines) &&
        markers[`heroTypingLines${CONFIRMED_SUFFIX}`] !== true
      ) {
        publicProfile.typingLines = '["Backend SDE","Java / Spring Boot"]'
      }
      return NextResponse.json(publicProfile, { headers: publicCacheHeaders(request) })
    }

    return NextResponse.json(profile)
  } catch (error) {
    console.error('Get profile error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  const denied = await requireAnyPermission(request, ['settings', 'rag-bot'])
  if (denied) return denied
  // requireAnyPermission admits a chatbot-only (rag-bot) grant so the
  // RAG tab can flip chatBotEnabled; that grant must not rewrite the
  // whole profile (name/bio/phone/…) or the siteSettings blob.
  const session = await getAdminSession(request)
  const canSettings = Boolean(
    session && !session.mustChangePassword &&
    hasPermission(session.role, 'settings', parsePermissionGrants(session.permissions))
  )

  try {
    const rawBody: unknown = await request.json().catch(() => null)
    if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
    }
    if (!canSettings && Object.keys(rawBody).some((key) => key !== 'chatBotEnabled')) {
      return NextResponse.json(
        { error: 'Forbidden. Your role can only toggle the chatbot.' },
        { status: 403 }
      )
    }
    const data = pickFields(rawBody as Record<string, unknown>, Prisma.ProfileScalarFieldEnum)
    // The settings blob is written only through PUT /api/settings
    // (registry-validated); accepting it raw here bypassed every
    // coercion/cap. No UI sends it to this route.
    delete data.siteSettings
    // Every Profile column is String except chatBotEnabled; a wrong-typed
    // value reached Prisma as a 500. Drop mismatches, cap runaway text
    // (siteSettings is the one legitimately large blob).
    for (const [key, value] of Object.entries(data)) {
      if (key === 'chatBotEnabled') {
        if (typeof value !== 'boolean') delete data[key]
      } else if (typeof value !== 'string' || value.length > (key === 'siteSettings' ? 2000000 : 100000)) {
        delete data[key]
      }
    }
    // URL columns render as public hrefs — never store unsafe schemes.
    for (const field of ['avatar', 'resumeUrl', 'github', 'linkedin', 'twitter', 'website', 'youtube', 'spotify', 'codechef', 'leetcode']) {
      const v = (data as Record<string, unknown>)[field]
      if (typeof v === 'string' && v.trim() && !safeHref(v)) {
        delete (data as Record<string, unknown>)[field]
      }
    }

    const existing = await db.profile.findFirst()

    // Keep the enableRag twin in sync like PUT /api/settings does:
    // toggling the bot on here while a stored enableRag=false lingered
    // left chat-status off with the switch showing on. Preserve the
    // rest of the blob byte-for-byte (no resolve/coerce rewrite).
    if (typeof data.chatBotEnabled === 'boolean') {
      let blob: Record<string, unknown> = {}
      try {
        const parsed: unknown = JSON.parse(existing?.siteSettings || '{}')
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          blob = parsed as Record<string, unknown>
        }
      } catch { /* corrupt blob reads as empty everywhere else too */ }
      blob.enableRag = data.chatBotEnabled
      data.siteSettings = JSON.stringify(blob)
    }

    // A chatbot-only caller never receives phone / the raw blob back
    // (the PUT response previously leaked both to a rag-bot grant).
    const visible = (profile: Record<string, unknown>) => {
      if (canSettings) return profile
      const { phone: _phone, siteSettings: _blob, ...rest } = profile
      return rest
    }

    if (!existing) {
      const profile = await db.profile.create({ data })
      return NextResponse.json(visible(profile as Record<string, unknown>), { status: 201 })
    }

    const profile = await db.profile.update({
      where: { id: existing.id },
      data,
    })

    return NextResponse.json(visible(profile as Record<string, unknown>))
  } catch (error) {
    console.error('Update profile error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}