/** Prisma unique-constraint violation (P2002), e.g. a duplicate slug. Duck-typed so callers need no Prisma import just to map it to HTTP 409 instead of a generic 500. */
export function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === 'P2002'
  )
}

export function generateSlug(text: string): string {
  // Unicode letters/numbers, not \w: a Hindi-only title used to slugify
  // to '' (unreachable detail page, then a unique-collision on the next).
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{M}\p{N}\s_-]/gu, '') // \p{M}: Devanagari vowel signs
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    // Code points, not UTF-16 units: slice(0, 200) could split an
    // astral letter and store a lone surrogate as the slug.
    .slice(0, 200)
    .replace(/[\uD800-\uDBFF]$/, '')
    .replace(/-+$/, '')
}

/** An author-supplied slug must be one URL path segment, not a path. */
export function isValidSlug(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 200 &&
    value !== '.' &&
    value !== '..' &&
    !/[\s/?#\\\u0000-\u001f\u007f]/.test(value)
  )
}