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
