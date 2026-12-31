/**
 * Role -> admin section map. Single source of truth for BOTH sides:
 *   - client: `components/admin/admin-layout.tsx` filters the admin nav with it;
 *   - server: `requirePermission(request, section)` in `lib/require-admin.ts`
 *     enforces it on every content/inbox/todo write and sensitive read.
 *
 * Plain data, no `next/server` import, so client components can import it.
 *
 * Rules:
 *   - A role may use a section only if the section is in its list.
 *   - Unknown roles get nothing (no nav section, every gated call refused).
 *   - `viewer` only has `dashboard`, which is read-only: no API write accepts it.
 *   - Draft reads follow the same map: only a role with the section (blogs /
 *     snippets) sees unpublished items; viewer and other editors get the
 *     public, published-only view.
 *
 * Granular `AdminUser.permissions` checkboxes (user-manager.tsx) are
 * additive grants on top of the role map (Ft all-permissions decision,
 * 2026-12-31): a checked box grants that section, unchecking never
 * removes a section the role already gives. Enforced identically in
 * the admin nav and in requirePermission on the server.
 */

export const ADMIN_SECTIONS = [
  'dashboard',
  'blogs',
  'blog-ideas',
  'projects',
  'courses',
  'snippets',
  'logs',
  'messages',
  'comments',
  'todos',
  'rag-bot',
  'backup',
  'settings',
  'users',
] as const

export type AdminSection = (typeof ADMIN_SECTIONS)[number]

// Ft naming: UI never says Admin/Super Admin. 'owner' = the person
// whose email owns the site (all sections, makes employees + grants
// permissions); 'employee' = trusted helper (sections via grants);
// 'customer' = anyone who signed in (read-only). Legacy editor/viewer
// roles keep working exactly as before.
export type AdminRole = 'owner' | 'admin' | 'employee' | 'blog_editor' | 'project_editor' | 'course_editor' | 'viewer' | 'customer'

export const ROLE_PERMISSIONS: Record<AdminRole, readonly AdminSection[]> = {
  owner: ADMIN_SECTIONS,
  admin: ADMIN_SECTIONS,
  employee: ['dashboard', 'todos'],
  blog_editor: ['dashboard', 'blogs', 'blog-ideas', 'todos'],
  project_editor: ['dashboard', 'projects', 'todos'],
  course_editor: ['dashboard', 'courses', 'todos'],
  viewer: ['dashboard'],
  customer: ['dashboard'],
}

/** Cute UI label for a stored role (never Admin/Super Admin). */
export function roleLabel(role: string | null | undefined): string {
  switch (role) {
    case 'owner': case 'admin': return 'Owner'
    case 'employee': return 'Employee'
    case 'blog_editor': return 'Employee · Writing'
    case 'project_editor': return 'Employee · Projects'
    case 'course_editor': return 'Employee · Courses'
    default: return 'Customer'
  }
}

/** Parse the stored AdminUser.permissions JSON into granted sections. */
export function parsePermissionGrants(raw: string | null | undefined): AdminSection[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>
    return ADMIN_SECTIONS.filter((section) => parsed[section] === true)
  } catch {
    return []
  }
}

/**
 * True when `role` may use `section`, by role map or by an additive
 * granular grant. Unknown or missing roles get nothing beyond grants.
 */
export function hasPermission(
  role: string | null | undefined,
  section: AdminSection,
  grants?: readonly AdminSection[]
): boolean {
  if (grants?.includes(section)) return true
  if (!role || !Object.prototype.hasOwnProperty.call(ROLE_PERMISSIONS, role)) return false
  return ROLE_PERMISSIONS[role as AdminRole].includes(section)
}

/** Every section a user may use: role map union granular grants. */
export function effectiveSections(
  role: string | null | undefined,
  grants?: readonly AdminSection[]
): AdminSection[] {
  return ADMIN_SECTIONS.filter((section) => hasPermission(role, section, grants))
}
