import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getAdminSession, requirePermission } from '@/lib/require-admin'
import { hashPassword, validatePasswordStrength } from '@/lib/password'
import { ADMIN_SECTIONS } from '@/lib/permissions'

/** Granular grants: only known sections, boolean values, nothing else stored. */
function cleanPermissions(raw: unknown): string | null {
  if (raw === undefined) return '{}'
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const out: Record<string, boolean> = {}
  for (const [key, value] of Object.entries(raw)) {
    if (!(ADMIN_SECTIONS as readonly string[]).includes(key) || typeof value !== 'boolean') return null
    if (value) out[key] = true
  }
  return JSON.stringify(out)
}

// Must match AdminRole in src/lib/permissions.ts. An unknown or empty role
// must never be stored: login falls back to 'admin' for an empty role.
const VALID_ROLES = ['owner', 'admin', 'employee', 'blog_editor', 'project_editor', 'course_editor', 'viewer', 'customer']

export async function GET(request: NextRequest) {
  // Enumerating admin usernames is reconnaissance for a brute-force attempt.
  const denied = await requirePermission(request, 'users')
  if (denied) return denied

  try {
    const users = await db.adminUser.findMany({
      select: { id: true, username: true, role: true, permissions: true, totpEnabled: true, createdAt: true, updatedAt: true },
      orderBy: { createdAt: 'desc' },
    })
    return NextResponse.json(users)
  } catch (error) {
    console.error('Get users error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const denied = await requirePermission(request, 'users')
  if (denied) return denied

  try {
    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
    }
    if (typeof body.username !== 'string' || !body.username.trim()) {
      return NextResponse.json({ error: 'Email or username required' }, { status: 400 })
    }
    // Email people sign in with GitHub/Google/magic link — no password
    // needed. A password is only for classic username sign-in.
    const wantsPassword = typeof body.password === 'string' && body.password.length > 0
    if (!wantsPassword && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.username.trim())) {
      return NextResponse.json({ error: 'Give an email (social/magic-link sign-in) or set a password' }, { status: 400 })
    }
    // Whitespace-only previously created an empty-username account;
    // control chars / unbounded names break logs and the login form.
    const username = body.username.trim()
    if (!username || username.length > 64 || /[\u0000-\u001f\u007f]/.test(username)) {
      return NextResponse.json({ error: 'Invalid username' }, { status: 400 })
    }
    const permissions = cleanPermissions(body.permissions)
    if (permissions === null) {
      return NextResponse.json({ error: 'Invalid permissions' }, { status: 400 })
    }
    if (wantsPassword) {
      const weak = validatePasswordStrength(body.password)
      if (weak) return NextResponse.json({ error: weak }, { status: 400 })
    }
    if (body.role !== undefined && !VALID_ROLES.includes(body.role)) {
      return NextResponse.json({ error: 'Invalid role' }, { status: 400 })
    }
    const existing = await db.adminUser.findUnique({ where: { username } })
    if (existing) {
      return NextResponse.json({ error: 'Username already exists' }, { status: 409 })
    }
    const user = await db.adminUser.create({
      data: {
        username,
        password: wantsPassword ? hashPassword(body.password) : 'oauth-only',
        mustChangePassword: wantsPassword,
        role: body.role || 'customer',
        permissions,
      },
    })
    return NextResponse.json({ id: user.id, username: user.username, role: user.role, permissions: user.permissions }, { status: 201 })
  } catch (error) {
    console.error('Create user error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  const denied = await requirePermission(request, 'users')
  if (denied) return denied

  try {
    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    if (typeof body.id !== 'string' || !body.id) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 })
    }

    const existing = await db.adminUser.findUnique({ where: { id: body.id } })
    if (!existing) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    // Build update data
    const updateData: Record<string, unknown> = {}

    if (body.role !== undefined) {
      if (!VALID_ROLES.includes(body.role)) {
        return NextResponse.json({ error: 'Invalid role' }, { status: 400 })
      }
      if (['owner','admin'].includes(existing.role) && !['owner','admin'].includes(body.role)) {
        const adminCount = await db.adminUser.count({ where: { role: { in: ['owner', 'admin'] } } })
        if (adminCount <= 1) {
          return NextResponse.json({ error: 'Cannot demote the last owner' }, { status: 400 })
        }
      }
      updateData.role = body.role
    }

    if (body.permissions !== undefined) {
      const permissions = cleanPermissions(body.permissions)
      if (permissions === null) {
        return NextResponse.json({ error: 'Invalid permissions' }, { status: 400 })
      }
      updateData.permissions = permissions
    }

    if (typeof body.password === 'string' && body.password.trim()) {
      const weak = validatePasswordStrength(body.password)
      if (weak) return NextResponse.json({ error: weak }, { status: 400 })
      updateData.password = hashPassword(body.password)
      const session = await getAdminSession(request)
      if (session?.sub !== body.id) updateData.mustChangePassword = true
    }

    const user = await db.adminUser.update({
      where: { id: body.id },
      data: updateData,
      select: { id: true, username: true, role: true, permissions: true, totpEnabled: true, createdAt: true, updatedAt: true },
    })

    return NextResponse.json(user)
  } catch (error) {
    console.error('Update user error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  const denied = await requirePermission(request, 'users')
  if (denied) return denied

  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')
    if (!id) return NextResponse.json({ error: 'ID required' }, { status: 400 })
    const adminCount = await db.adminUser.count({ where: { role: { in: ['owner', 'admin'] } } })
    const user = await db.adminUser.findUnique({ where: { id } })
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 })
    const session = await getAdminSession(request)
    if (session?.sub === id) {
      return NextResponse.json({ error: 'Cannot delete your own account' }, { status: 400 })
    }
    if (['owner','admin'].includes(user.role) && adminCount <= 1) {
      return NextResponse.json({ error: 'Cannot delete the last owner' }, { status: 400 })
    }
    await db.adminUser.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Delete user error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}