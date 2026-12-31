/**
 * Keeps only a model's writable scalar columns from a request body, so a
 * PUT cannot set id/timestamps or smuggle in nested relation writes.
 *
 * Usage:
 *   const data = pickFields(body, Prisma.BlogPostScalarFieldEnum)
 */
const READ_ONLY = new Set(['id', 'createdAt', 'updatedAt'])

export function pickFields(
  body: Record<string, unknown> | null | undefined,
  fields: Record<string, string>
): Record<string, unknown> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return {}
  // hasOwn, not `in`: 'constructor'/'__proto__' are `in` every object and
  // would reach Prisma as unknown fields (500) from a crafted body.
  return Object.fromEntries(
    Object.entries(body).filter(([key]) => Object.hasOwn(fields, key) && !READ_ONLY.has(key))
  )
}
