import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { logOperation } from '@/lib/log-operation'
import { verifyPassword, isHashed } from '@/lib/password'
import {
  SESSION_COOKIE,
  createSessionToken,
  sessionCookieOptions,
  verifySessionToken,
} from '@/lib/session'
import { getAdminSession } from '@/lib/require-admin'
import { parsePermissionGrants } from '@/lib/permissions'

/**
 * Admin authentication.
 *
 *   GET    -> current session (used by the admin UI instead of localStorage)
 *   POST   -> sign in, sets a signed HttpOnly session cookie
 *   DELETE -> sign out
 *
 * There is deliberately no default-credential bootstrap here. Seeding the
 * first admin is an operator action: `node --env-file=.env scripts/create-admin.mjs`.
 */

// Precomputed-format dummy so unknown-user logins cost the same scrypt
// work as real ones (see POST). Not a credential for any account.
const DUMMY_HASH =
  'scrypt$16384$8$1$4061d1f7f84d2533fcd5277d6112bf9c$8b54499640e3eb2d4380202d59d72c762726c9c4ead61fd65d90e9e7f89a2f44381a1eeb866031a29cf6fc3a7becfc118b9c951ee8e82d0f215065386ddcefbd'

export async function GET(request: NextRequest) {
  // DB-rechecked session: a deleted/demoted user must not keep reporting
  // their token's old role to the admin UI.
  const session = await getAdminSession(request)
  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 200 })
  }
  return NextResponse.json({
    authenticated: true,
    username: session.username,
    role: session.role,
    mustChangePassword: session.mustChangePassword === true,
    permissions: parsePermissionGrants(session.permissions),
  })
}

export async function POST(request: NextRequest) {
  try {
    const { username, password } = (await request.json().catch(() => null)) ?? {}

    if (
      typeof username !== 'string' || typeof password !== 'string' ||
      !username || !password || username.length > 128 || password.length > 1024
    ) {
      return NextResponse.json(
        { success: false, error: 'Username and password are required' },
        { status: 400 }
      )
    }

    const user = await db.adminUser.findUnique({ where: { username } })

    // A stored password that is not a scrypt hash is a legacy plaintext record.
    // Refuse it outright rather than silently trusting it.
    // Always run one scrypt verification — skipping it for unknown or
    // legacy-plaintext accounts made response timing reveal whether the
    // username exists, despite the identical error message.
    const stored = user && isHashed(user.password) ? user.password : DUMMY_HASH
    const verified = verifyPassword(password, stored)
    const ok = !!user && isHashed(user.password) && verified

    if (!ok) {
      await logOperation({
        action: 'login_failed',
        entityType: 'auth',
        entityId: username.slice(0, 128),
        details: user && !isHashed(user.password)
          ? 'Account still has a legacy plaintext password; run scripts/migrate-passwords.mjs'
          : 'Invalid credentials',
        actor: username.slice(0, 128),
      })
      // Same message either way — do not reveal whether the username exists.
      return NextResponse.json({ success: false, error: 'Invalid credentials' }, { status: 401 })
    }

    const token = await createSessionToken({
      sub: user.id,
      username: user.username,
      role: user.role || 'admin',
      mustChangePassword: user.mustChangePassword,
    })

    await db.adminUser.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    })

    await logOperation({
      action: 'login_success',
      entityType: 'auth',
      entityId: user.id,
      details: `User ${user.username} signed in`,
      actor: user.username,
    })

    const response = NextResponse.json({
      success: true,
      username: user.username,
      role: user.role || 'admin',
      mustChangePassword: user.mustChangePassword,
    })
    response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions())
    return response
  } catch (error) {
    console.error('Auth error:', error)
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  const session = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value)
  if (session) {
    await logOperation({
      action: 'logout',
      entityType: 'auth',
      entityId: session.sub,
      details: `User ${session.username} signed out`,
      actor: session.username,
    })
  }

  const response = NextResponse.json({ success: true })
  response.cookies.set(SESSION_COOKIE, '', sessionCookieOptions(0))
  return response
}
