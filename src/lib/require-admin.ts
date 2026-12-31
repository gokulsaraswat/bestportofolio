/**
 * Server-side admin guard for route handlers.
 *
 * Before this existed, admin auth was a `loggedIn: true` flag in localStorage
 * and the middleware waved through any same-origin request — so every write
 * endpoint was reachable with a bare curl. Every mutating route must now call
 * requireAdmin() as its first statement.
 *
 * Usage:
 *   const denied = await requireAdmin(request)
 *   if (denied) return denied
 */
import { NextRequest, NextResponse } from 'next/server'
import { SESSION_COOKIE, verifySessionToken, type SessionPayload } from '@/lib/session'
import { hasPermission, parsePermissionGrants, type AdminSection } from '@/lib/permissions'
import { db } from '@/lib/db'

/**
 * Verified session, rechecked against the DB on every call.
 *
 * The signed token alone is not trusted for role/mustChangePassword: a user
 * deleted, demoted, or password-reset after sign-in would otherwise keep the
 * token's role for up to SESSION_MAX_AGE (8 h). The token now only proves
 * identity (`sub`); username/role/mustChangePassword come from the current
 * AdminUser row, and a missing row means no session. If the DB read fails we
 * fail closed (null) rather than fall back to the stale token claims. An
 * empty stored role keeps the token's role, matching login's legacy
 * empty-role fallback so a pre-roles admin account is not locked out; any
 * non-empty stored role (incl. a demotion) always wins over the token.
 *
 * Note the edge proxy (src/proxy.ts) cannot do this lookup; it stays a
 * coarse outer gate and these route-handler checks are the real authority.
 */
export async function getAdminSession(request: NextRequest): Promise<SessionPayload | null> {
  const token = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value)
  if (!token) return null
  try {
    const user = await db.adminUser.findUnique({
      where: { id: token.sub },
      select: { username: true, role: true, mustChangePassword: true, permissions: true },
    })
    if (!user) return null
    return {
      ...token,
      username: user.username,
      role: user.role || token.role,
      mustChangePassword: user.mustChangePassword,
      permissions: user.permissions,
    }
  } catch (error) {
    console.error('Admin session DB recheck error:', error)
    return null
  }
}

/**
 * Returns a 401/403 response when the caller is not a usable admin session,
 * otherwise null.
 *
 * An account still flagged mustChangePassword is authenticated but not yet
 * trusted: it is signed in with a known-compromised credential and may only
 * call /api/auth/password. Blocking it here means the UI's change-password
 * screen cannot be skipped by calling the API directly.
 */
export async function requireAdmin(request: NextRequest): Promise<NextResponse | null> {
  const session = await getAdminSession(request)
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized. Admin sign-in required.' }, { status: 401 })
  }
  if (session.mustChangePassword) {
    return NextResponse.json(
      { error: 'Password change required before performing this action.' },
      { status: 403 }
    )
  }
  return null
}

/**
 * Section-level guard: a usable session (requireAdmin rules) whose role may
 * use `section` per ROLE_PERMISSIONS in `@/lib/permissions` (the same map the
 * admin nav uses). Returns 401 without a session, 403 for mustChangePassword
 * or a role that lacks the section (unknown roles have no sections), else null.
 *
 * Use it on every write and every sensitive read (inbox, comment moderation,
 * todos, blog ideas). `viewer` only has `dashboard`, so it never passes a write.
 *
 * Usage:
 *   const denied = await requirePermission(request, 'blogs')
 *   if (denied) return denied
 *
 * Sign-in methods (password today, OAuth later) only need to put the AdminUser
 * `role` into the session payload; this check reads nothing else.
 */
export async function requirePermission(
  request: NextRequest,
  section: AdminSection
): Promise<NextResponse | null> {
  // One DB-rechecked session fetch, not two: requireAdmin + a second
  // getAdminSession doubled the AdminUser query on every gated call.
  const session = await getAdminSession(request)
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized. Admin sign-in required.' }, { status: 401 })
  }
  if (session.mustChangePassword) {
    return NextResponse.json(
      { error: 'Password change required before performing this action.' },
      { status: 403 }
    )
  }
  if (!hasPermission(session.role, section, parsePermissionGrants(session.permissions))) {
    return NextResponse.json(
      { error: `Forbidden. Your role cannot access ${section}.` },
      { status: 403 }
    )
  }
  return null
}

/** Same as requireAdmin, but also requires the exact role (used with 'admin' for admin-only routes). */
export async function requireRole(request: NextRequest, role: string): Promise<NextResponse | null> {
  const session = await getAdminSession(request)
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized. Admin sign-in required.' }, { status: 401 })
  }
  if (session.mustChangePassword) {
    return NextResponse.json(
      { error: 'Password change required before performing this action.' },
      { status: 403 }
    )
  }
  if (session.role !== role) {
    return NextResponse.json({ error: `Forbidden. Requires ${role} role.` }, { status: 403 })
  }
  return null
}

/**
 * Public section gate: when the admin switched a section off
 * (Settings > Features), its public API stops serving content too —
 * hiding the nav link alone left every post/project/course/snippet
 * readable by direct API call. Callers who may use the admin section
 * still get through, so the admin managers keep working while the
 * section is hidden from visitors.
 */
export async function sectionGate(
  request: NextRequest,
  section: AdminSection,
  settingKey: 'enableBlog' | 'enableProjects' | 'enableCourses' | 'enableSnippets'
): Promise<NextResponse | null> {
  const { isSettingEnabled } = await import('@/lib/site-settings')
  if (await isSettingEnabled(settingKey)) return null
  if (!(await requirePermission(request, section))) return null
  return NextResponse.json({ error: 'Not found' }, { status: 404 })
}

/** Passes when the caller may use ANY of the given sections. */
export async function requireAnyPermission(
  request: NextRequest,
  sections: readonly AdminSection[]
): Promise<NextResponse | null> {
  // Single session fetch for the whole any-of check (was one DB
  // recheck per section tried).
  const session = await getAdminSession(request)
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized. Admin sign-in required.' }, { status: 401 })
  }
  if (session.mustChangePassword) {
    return NextResponse.json(
      { error: 'Password change required before performing this action.' },
      { status: 403 }
    )
  }
  const grants = parsePermissionGrants(session.permissions)
  if (sections.some((section) => hasPermission(session.role, section, grants))) return null
  return NextResponse.json(
    { error: `Forbidden. Your role cannot access ${sections.join(' or ')}.` },
    { status: 403 }
  )
}
