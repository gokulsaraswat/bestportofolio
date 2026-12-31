import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { logOperation } from '@/lib/log-operation'
import { SESSION_COOKIE, createSessionToken, sessionCookieOptions } from '@/lib/session'

/**
 * Anyone-can-sign-in (Ft): GitHub / Google / email magic link via
 * Supabase Auth (providers enabled in the Supabase dashboard; no
 * secrets in code or browser — the service key stays server-side).
 *
 *   POST {action:'start', provider:'github'|'google'} -> {url}
 *   POST {action:'email', email}                      -> magic link sent
 *   POST {action:'complete', accessToken}             -> session cookie
 *
 * Role by email: OWNER_EMAILS env (comma list) wins; otherwise the
 * Profile email is the owner. Owner = every section + can make
 * employees and grant permissions. An existing row (employee made
 * by the owner) keeps its role/grants. Everyone else = customer
 * (read-only). Password sign-in stays as the fallback.
 */

function config() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, '')
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  return url && key ? { url, key } : null
}

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/

async function ownerEmails(): Promise<Set<string>> {
  const fromEnv = (process.env.OWNER_EMAILS || '')
    .split(',').map((e) => e.trim().toLowerCase()).filter(Boolean)
  if (fromEnv.length) return new Set(fromEnv)
  try {
    const profile = await db.profile.findFirst({ select: { email: true } })
    if (profile?.email) return new Set([profile.email.trim().toLowerCase()])
  } catch { /* DB down: nobody is owner by fallback */ }
  return new Set()
}

export async function POST(request: NextRequest) {
  const cfg = config()
  if (!cfg) {
    return NextResponse.json(
      { error: 'Social/email sign-in is not configured yet (Supabase Auth). Use password sign-in.' },
      { status: 503 },
    )
  }
  const body = await request.json().catch(() => null)
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }
  const origin = new URL(request.url).origin
  const redirectTo = `${origin}/admin`

  if (body.action === 'start') {
    if (body.provider !== 'github' && body.provider !== 'google') {
      return NextResponse.json({ error: 'Unknown provider' }, { status: 400 })
    }
    const url = `${cfg.url}/auth/v1/authorize?provider=${body.provider}&redirect_to=${encodeURIComponent(redirectTo)}`
    return NextResponse.json({ url })
  }

  if (body.action === 'email') {
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
    if (!EMAIL.test(email)) return NextResponse.json({ error: 'Enter a valid email' }, { status: 400 })
    const res = await fetch(`${cfg.url}/auth/v1/otp?redirect_to=${encodeURIComponent(redirectTo)}`, {
      method: 'POST',
      headers: { apikey: cfg.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, create_user: true }),
    }).catch(() => null)
    if (!res || !res.ok) {
      return NextResponse.json({ error: 'Could not send the sign-in link. Try GitHub/Google or password.' }, { status: 502 })
    }
    // Generic success either way: no account enumeration.
    return NextResponse.json({ success: true })
  }

  if (body.action === 'complete') {
    const token = typeof body.accessToken === 'string' ? body.accessToken : ''
    if (!token || token.length > 4096) return NextResponse.json({ error: 'Missing sign-in token' }, { status: 400 })
    const res = await fetch(`${cfg.url}/auth/v1/user`, {
      headers: { apikey: cfg.key, Authorization: `Bearer ${token}` },
    }).catch(() => null)
    if (!res || !res.ok) return NextResponse.json({ error: 'Sign-in could not be verified' }, { status: 401 })
    const user = await res.json().catch(() => null)
    const email = typeof user?.email === 'string' ? user.email.trim().toLowerCase() : ''
    if (!EMAIL.test(email)) return NextResponse.json({ error: 'No verified email on that account' }, { status: 401 })

    const owners = await ownerEmails()
    const isOwner = owners.has(email)
    let row = await db.adminUser.findUnique({ where: { username: email } })
    if (!row) {
      row = await db.adminUser.create({
        data: {
          username: email,
          // Not a scrypt hash: password sign-in refuses it, OAuth only.
          password: 'oauth-only',
          role: isOwner ? 'owner' : 'customer',
          mustChangePassword: false,
        },
      })
    } else if (isOwner && row.role !== 'owner') {
      row = await db.adminUser.update({ where: { id: row.id }, data: { role: 'owner' } })
    }
    await db.adminUser.update({ where: { id: row.id }, data: { lastLoginAt: new Date() } }).catch(() => {})
    await logOperation({
      action: 'login_success', entityType: 'auth', entityId: row.id,
      details: `${email} signed in via ${String(user?.app_metadata?.provider || 'email')} as ${row.role}`,
      actor: email,
    })
    const providerList: string[] = Array.isArray(user?.identities)
      ? user.identities.map((i: { provider?: string }): string => String(i?.provider || '')).filter((s: string) => s.length > 0)
      : [String(user?.app_metadata?.provider || 'email')]
    const identities: string[] = [...new Set<string>(providerList)].slice(0, 8)
    const session = await createSessionToken({
      sub: row.id, username: row.username, role: row.role || 'customer', mustChangePassword: false, identities,
    })
    const response = NextResponse.json({ success: true, username: row.username, role: row.role, identities })
    response.cookies.set(SESSION_COOKIE, session, sessionCookieOptions())
    return response
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
}
