import { isValidSlug } from '@/lib/slug'

/**
 * Write-side validation for courses/chapters. These routes used to pass
 * body fields straight to Prisma: a non-string description/content/order
 * (or a huge title) became a 500 instead of a 400, an arbitrary
 * chapterType stored a badge the UI cannot render, and a linked slug
 * with slashes could never resolve. Caps mirror the admin forms.
 */
export const CHAPTER_TYPES = ['content', 'hld', 'lld', 'api-design', 'code'] as const

function badString(body: Record<string, unknown>, key: string, max: number): string | null {
  const v = body[key]
  if (v === undefined) return null
  if (typeof v !== 'string') return `${key} must be text`
  if (v.length > max) return `${key} is too long (max ${max} characters)`
  return null
}

export function courseWriteError(body: Record<string, unknown>): string | null {
  if (body.title !== undefined && (typeof body.title !== 'string' || !body.title.trim())) {
    return 'Title is required'
  }
  return (
    badString(body, 'title', 200) ||
    badString(body, 'description', 5000) ||
    badString(body, 'banner', 4096) ||
    badString(body, 'embeds', 20000)
  )
}

export function chapterWriteError(body: Record<string, unknown>): string | null {
  if (body.title !== undefined && (typeof body.title !== 'string' || !body.title.trim())) {
    return 'Title is required'
  }
  // Chapters have no embeds column; accepting the field silently dropped
  // whatever the admin typed. Refuse loudly instead of losing it.
  if (body.embeds !== undefined && body.embeds !== '') {
    return 'Chapter embeds are not supported; put embeds in the chapter content or on the course'
  }
  const err =
    badString(body, 'title', 200) ||
    badString(body, 'content', 200000) ||
    badString(body, 'sectionName', 200) ||
    badString(body, 'titleOverride', 200) ||
    badString(body, 'linkedBlogSlug', 200) ||
    badString(body, 'linkedSnippetSlug', 200)
  if (err) return err
  if (
    body.chapterType !== undefined &&
    !(CHAPTER_TYPES as readonly unknown[]).includes(body.chapterType)
  ) {
    return `chapterType must be one of: ${CHAPTER_TYPES.join(', ')}`
  }
  if (
    body.order !== undefined &&
    (typeof body.order !== 'number' || !Number.isFinite(body.order) || Math.abs(body.order) > 100000)
  ) {
    return 'order must be a number'
  }
  if (body.parentId !== undefined && body.parentId !== null && typeof body.parentId !== 'string') {
    return 'parentId must be text or null'
  }
  for (const key of ['linkedBlogSlug', 'linkedSnippetSlug'] as const) {
    const v = body[key]
    if (typeof v === 'string' && v !== '' && !isValidSlug(v)) {
      return `${key} must be a single URL segment`
    }
  }
  return null
}
