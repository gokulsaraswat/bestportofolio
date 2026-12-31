/**
 * Markdown/MDX -> speakable plain text for the blog "Listen" button.
 * Pure helpers (no DOM), unit-checked with plain node. Code blocks,
 * embeds and component props are dropped: reading a code fence or a
 * YouTube URL aloud helps nobody.
 */

const MAX_SPEECH_CHARS = 60_000

export function markdownToSpeechText(markdown: string): string {
  if (!markdown) return ''
  const text = markdown
    // Fenced code (``` / ~~~) and indented code is not prose.
    .replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1\s*$/gm, '\n')
    // MDX/HTML components and tags: keep inner text of paired tags,
    // drop self-closing embeds entirely.
    .replace(/<[A-Z][A-Za-z0-9]*\b[^>]*\/>/g, ' ')
    .replace(/<\/?[A-Za-z][^>]*>/g, ' ')
    // Images: alt text is the only speakable part.
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    // Links: speak the label, never the URL.
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\[[^\]]*\]/g, '$1')
    // Bare URLs / autolinks.
    .replace(/<https?:\/\/[^>\s]+>/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    // Inline code, emphasis, headings, quotes, list markers, rules.
    .replace(/`([^`]+)`/g, '$1')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/(\*|_)(.*?)\1/g, '$2')
    .replace(/~~(.*?)~~/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/^\s*(?:[-*+]|\d+[.)])\s+/gm, '')
    .replace(/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/gm, '')
    // Table pipes read as noise; cell text stays.
    .replace(/^\|?[\s:|-]+\|[\s:|-]*$/gm, '')
    .replace(/\|/g, ', ')
    // HTML entities that survive in stored markdown.
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return text.slice(0, MAX_SPEECH_CHARS)
}

/**
 * Split into utterance-sized chunks. Chrome silently stops very long
 * utterances, so queue sentence-sized pieces (<= ~220 chars) instead.
 */
export function chunkSpeechText(text: string, maxChunk = 220): string[] {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (!clean) return []
  const sentences = clean.match(/[^.!?…]+[.!?…]+["')\]]*\s*|[^.!?…]+$/g) ?? [clean]
  const chunks: string[] = []
  let current = ''
  const push = () => {
    if (current.trim()) chunks.push(current.trim())
    current = ''
  }
  for (const sentence of sentences) {
    const piece = sentence.trim()
    if (!piece) continue
    if (piece.length > maxChunk) {
      push()
      // Over-long sentence (no punctuation): hard-split on word bounds.
      let rest = piece
      while (rest.length > maxChunk) {
        const cut = rest.lastIndexOf(' ', maxChunk)
        const at = cut > maxChunk / 2 ? cut : maxChunk
        chunks.push(rest.slice(0, at).trim())
        rest = rest.slice(at).trim()
      }
      if (rest) current = rest
      continue
    }
    if (current && current.length + 1 + piece.length > maxChunk) push()
    current = current ? `${current} ${piece}` : piece
  }
  push()
  return chunks
}
