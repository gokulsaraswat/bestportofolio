/**
 * Parse an optional scheduledAt-style field from a request body.
 * Returns the Date, null for empty/unset, or undefined when the value
 * is present but not a valid date — callers must 400 on undefined
 * instead of handing Prisma an Invalid Date (which 500s).
 */
export function parseOptionalDate(raw: unknown): Date | null | undefined {
  if (raw === null || raw === undefined || raw === '') return null
  if (typeof raw !== 'string' && typeof raw !== 'number') return undefined
  const d = new Date(raw)
  return Number.isNaN(d.getTime()) ? undefined : d
}
