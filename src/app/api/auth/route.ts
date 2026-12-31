import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { logOperation } from '@/lib/log-operation'
import { verifyPassword, isHashed, hashPassword } from '@/lib/password'
import { timingSafeEqual } from 'crypto'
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
 * No hardcoded/default credentials. Operator bootstrap (Ft, 2026-12-31):
 * when ADMIN_BOOTSTRAP_USERNAME + ADMIN_BOOTSTRAP_PASSWORD env vars are
 * set on the deployment, signing in with exactly those credentials
 * creates/resets that AdminUser (scrypt-hashed) and logs in. Remove the
 * env vars after first sign-in — the DB account then stands alone and
 * the password is changeable in /admin. Alternative operator route:
 * `node --env-file=.env scripts/create-admin.mjs`.
 */

function envEquals(a: string, b: string): boolean {
  const ba = Buffer.from(a)
  const bb = Buffer.from(b)
  return ba.length === bb.length && timingSafeEqual(ba, bb)
}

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
    identities: session.identities ?? [],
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

    let user = await db.adminUser.findUnique({ where: { username } })

    // Env-gated operator bootstrap/reset (see header). Only active while
    // both env vars are set; exact-match credentials only.
    const bootUser = process.env.ADMIN_BOOTSTRAP_USERNAME
    const bootPass = process.env.ADMIN_BOOTSTRAP_PASSWORD
    if (bootUser && bootPass && envEquals(username, bootUser) && envEquals(password, bootPass)) {
      user = await db.adminUser.upsert({
        where: { username },
        update: { password: hashPassword(password), role: 'admin', mustChangePassword: false },
        create: { username, password: hashPassword(password), role: 'admin', mustChangePassword: false },
      })
      await logOperation({
        action: 'admin_bootstrap',
        entityType: 'auth',
        entityId: user.id,
        details: 'Admin account created/reset via env-gated bootstrap; remove ADMIN_BOOTSTRAP_* env vars',
        actor: username,
      })
    }

    // A stored password that is not a scrypt hash is a legacy plaintext record.
    // Refuse it outright rather than silently trusting it.
    // Always run one scrypt verification — skipping it for unknown or
    // legacy-plaintext accounts made response timing reveal whether the
    // username exists, despite the identical error message.
    const stored = user && isHashed(user.password) ? user.password : DUMMY_HASH
    const verified = verifyPassword(password, stored)
    const ok = !!user && isHashed(user.password) && verified

    if (!ok || !user) {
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
