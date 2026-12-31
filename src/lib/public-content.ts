/**
 * Known test/sample rows in the live DB that must not show publicly
 * (WORKLOG: "Live content is mostly old sample seed + test rows").
 * Rows are preserved — admin views still see them and can delete them;
 * once deleted in admin, drop the slug here. Verified live 2026-12-31:
 * project `asdfasf` ("adsf"), blog `vite-is-too-fast` ("Hii"/"DDD"),
 * snippet `test-ing-snipped` (pasted Gemini 503 stack + localhost link).
 */
export const HIDDEN_PUBLIC_SLUGS = {
  projects: ['asdfasf'],
  blogs: ['vite-is-too-fast'],
  snippets: ['test-ing-snipped'],
} as const

export function isHiddenPublicSlug(
  kind: keyof typeof HIDDEN_PUBLIC_SLUGS,
  slug: string,
): boolean {
  return (HIDDEN_PUBLIC_SLUGS[kind] as readonly string[]).includes(slug)
}
