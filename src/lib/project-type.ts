/**
 * Personal vs Office project type (Ft). No DB column: the admin Role
 * field carries it — write "Office" / "Personal" anywhere in Role
 * (e.g. "Office · Backend lead") and every surface badges + filters
 * by it. Unmarked projects read as Personal.
 */
export type ProjectType = 'personal' | 'office'
export function projectType(role: unknown): ProjectType {
  return typeof role === 'string' && /\boffice\b|\bwork\b|\bcompany\b/i.test(role) ? 'office' : 'personal'
}
export const projectTypeLabel = (t: ProjectType) => (t === 'office' ? 'Office' : 'Personal')

/** Admin-reorderable project order (projectOrder setting). */
export function sortProjects<T extends { role?: string; featured?: boolean; createdAt?: string }>(list: T[], order: unknown): T[] {
  const rank = (p: T) => (projectType(p.role) === 'office' ? 0 : 1)
  const byDate = (a: T, b: T) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || '')
  const out = [...list]
  switch (order) {
    case 'personal-first': return out.sort((a, b) => rank(b) - rank(a) || byDate(a, b))
    case 'featured': return out.sort((a, b) => Number(b.featured ?? false) - Number(a.featured ?? false) || rank(a) - rank(b))
    case 'newest': return out.sort(byDate)
    default: return out.sort((a, b) => rank(a) - rank(b) || byDate(a, b)) // office-first
  }
}
