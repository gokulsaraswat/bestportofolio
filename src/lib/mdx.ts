/**
 * Restricted MDX for DB-stored content (blog / course / project bodies).
 *
 * Ft decision (2026-12-31): MDX component system, not Markdoc/directives.
 * Full MDX (`@mdx-js/mdx`, next-mdx-remote) compiles content to JavaScript
 * and executes it — with bodies stored as strings in the database that is
 * arbitrary code execution from a DB row, so it is deliberately NOT used.
 * No MDX package exists in the lockfile either, and adding one without a
 * verified install would risk the Vercel build.
 *
 * What authors write is MDX syntax for the supported subset:
 *
 *   <Callout type="tip" title="Note">Markdown **inside** works.</Callout>
 *   <Chart type="bar" title="Latency" data="p50:42,p95:120" />
 *   <Quiz question="2+2?" options="3|4" answer="4" />
 *
 * Props are data only: strings, numbers, booleans and JSON literals in
 * braces. Expressions, imports/exports and unknown components never
 * execute — unknown tags render their children as plain markdown.
 * Everything outside component tags is ordinary markdown, so existing
 * .md content keeps working unchanged and .mdx files using this subset
 * are portable to Markdown Studio later (see docs/MDX.md).
 */

export type MdxPropValue =
  | string
  | number
  | boolean
  | null
  | MdxPropValue[]
  | { [key: string]: MdxPropValue }

export type MdxProps = Record<string, MdxPropValue>

export type MdxSegment =
  | { kind: 'markdown'; text: string }
  | { kind: 'component'; name: string; props: MdxProps; children: string }

/**
 * Unified with the platform registry (@gokulsaraswat/mdx, 18 names):
 * every registry name renders here, with BOTH prop shapes accepted —
 * registry string props (data="Java:80", options="a|b", answer="a",
 * line children) and this site's original JSON props. Code/Video/DataTable
 * are kept as legacy aliases (Code ~ fenced block, Video ~ YouTube/Spotify/
 * Tweet by URL, DataTable ~ Table) so existing DB content never breaks.
 * Adding the published package as a dependency still needs NODE_AUTH_TOKEN
 * for the lockfile; until then this list mirrors the registry exactly.
 */
export const MDX_COMPONENT_NAMES = [
  // Platform registry (17)
  'Callout',
  'YouTube',
  'Spotify',
  'Tweet',
  'CodePen',
  'Mermaid',
  'Image',
  'Table',
  'Calendar',
  'Chart',
  'Quiz',
  'Calculator',
  'Accordion',
  'Steps',
  'Badge',
  'Progress',
  'Timeline',
  'Tabs',
  // Legacy aliases (existing DB content)
  'Code',
  'Video',
  'DataTable',
] as const

export type MdxComponentName = (typeof MDX_COMPONENT_NAMES)[number]

const COMPONENT_SET = new Set<string>(MDX_COMPONENT_NAMES)

/** Components whose children are raw text, not markdown. */
export const RAW_CHILDREN_COMPONENTS = new Set<string>(['Code', 'Mermaid'])

/** Insert snippets shown in the admin editor (single source of truth).
 * Registry components teach the platform registry string shapes so the
 * same content previews in InkForge; legacy JSON props (Chart data
 * array/unit, Quiz options array/index/explanation, Timeline items,
 * Calendar year/month/events) are still accepted on read only. */
export const MDX_SNIPPETS: { name: MdxComponentName; label: string; snippet: string }[] = [
  {
    name: 'Callout',
    label: 'Callout',
    snippet: '<Callout type="tip" title="Note">\nWrite the note here. Markdown works inside.\n</Callout>',
  },
  {
    name: 'Chart',
    label: 'Chart',
    snippet:
      '<Chart type="bar" title="Chart title" data="Before:120,After:45" />',
  },
  {
    name: 'Code',
    label: 'Code',
    snippet: '<Code language="java" title="Example.java">\n// code here\n</Code>',
  },
  {
    name: 'Video',
    label: 'Video',
    snippet: '<Video url="https://www.youtube.com/watch?v=VIDEO_ID" title="Video title" />',
  },
  {
    name: 'DataTable',
    label: 'Table',
    snippet:
      '<DataTable title="Comparison" columns={["Option","Cost"]} rows={[["A","Low"],["B","High"]]} />',
  },
  {
    name: 'Quiz',
    label: 'Quiz',
    snippet:
      '<Quiz question="Question?" options="Option A|Option B" answer="Option A" />',
  },
  {
    name: 'Timeline',
    label: 'Timeline',
    snippet:
      '<Timeline title="Journey">\n2026-01 — Started\n2026-06 — Shipped\n</Timeline>',
  },
  {
    name: 'Calendar',
    label: 'Calendar',
    snippet:
      '<Calendar date="2027-01-15" title="Milestone" description="What happens" />',
  },
  {
    name: 'YouTube',
    label: 'YouTube',
    snippet: '<YouTube id="VIDEO_ID" title="Video title" />',
  },
  {
    name: 'Spotify',
    label: 'Spotify',
    snippet: '<Spotify url="https://open.spotify.com/track/TRACK_ID" title="Track title" />',
  },
  {
    name: 'Tweet',
    label: 'Tweet / X',
    snippet: '<Tweet url="https://x.com/user/status/1234567890" />',
  },
  {
    name: 'CodePen',
    label: 'CodePen',
    snippet: '<CodePen url="https://codepen.io/user/pen/PEN_ID" title="Pen title" />',
  },
  {
    name: 'Mermaid',
    label: 'Mermaid',
    snippet: '<Mermaid title="Flow">\ngraph TD\n  A[Start] --> B[Done]\n</Mermaid>',
  },
  {
    name: 'Image',
    label: 'Image',
    snippet: '<Image src="https://example.com/image.png" alt="Describe the image" caption="Caption" />',
  },
  {
    name: 'Table',
    label: 'MD Table',
    snippet: '<Table caption="Results">\n\n| Column | Value |\n| --- | --- |\n| Row | 1 |\n\n</Table>',
  },
  {
    name: 'Calculator',
    label: 'Calculator',
    snippet: '<Calculator title="Calculator" />',
  },
  {
    name: 'Accordion',
    label: 'Accordion',
    snippet: '<Accordion title="More detail">\nHidden until opened. Markdown works.\n</Accordion>',
  },
  {
    name: 'Steps',
    label: 'Steps',
    snippet: '<Steps title="How to">\nFirst step\nSecond step\n</Steps>',
  },
  {
    name: 'Badge',
    label: 'Badge',
    snippet: '<Badge label="Intermediate" tone="tip" />',
  },
  {
    name: 'Tabs',
    label: 'Tabs',
    snippet: '<Tabs title="Install">\nmacOS :: brew install java\nLinux :: sudo apt install default-jdk\n</Tabs>',
  },
  {
    name: 'Progress',
    label: 'Progress',
    snippet: '<Progress label="Course progress" value="40" />',
  },
]

/** True when source[i] is escaped by an odd run of backslashes. */
function isEscaped(source: string, i: number): boolean {
  let slashes = 0
  for (let j = i - 1; j >= 0 && source[j] === '\\'; j--) slashes++
  return slashes % 2 === 1
}

/** Parse one attribute value: "str" | 'str' | {JSON / number / boolean} | bare. */
function parsePropValue(raw: string): MdxPropValue {
  const value = raw.trim()
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1)
  }
  if (value.startsWith('{') && value.endsWith('}')) {
    const inner = value.slice(1, -1).trim()
    if (inner === 'true') return true
    if (inner === 'false') return false
    if (inner === 'null') return null
    if (/^-?\d+(\.\d+)?$/.test(inner)) return Number(inner)
    try {
      // JSON only — never eval. Single-quoted JSON from authors is fixed up.
      return JSON.parse(inner) as MdxPropValue
    } catch {
      try {
        return JSON.parse(inner.replace(/'/g, '"')) as MdxPropValue
      } catch {
        return inner
      }
    }
  }
  return value
}

/** Parse the attribute string of a tag, respecting quotes and {braces}. */
export function parseMdxProps(attrText: string): MdxProps {
  const props: MdxProps = {}
  let i = 0
  const n = attrText.length
  while (i < n) {
    while (i < n && /\s/.test(attrText[i])) i++
    if (i >= n) break
    const nameMatch = /^[A-Za-z][\w-]*/.exec(attrText.slice(i))
    if (!nameMatch) break
    const name = nameMatch[0]
    i += name.length
    while (i < n && /\s/.test(attrText[i])) i++
    if (attrText[i] !== '=') {
      props[name] = true
      continue
    }
    i++
    while (i < n && /\s/.test(attrText[i])) i++
    const start = i
    const ch = attrText[i]
    if (ch === '"' || ch === "'") {
      i++
      while (i < n && attrText[i] !== ch) i++
      i++
    } else if (ch === '{') {
      let depth = 0
      let inString: string | null = null
      while (i < n) {
        const c = attrText[i]
        if (inString) {
          if (c === inString && !isEscaped(attrText, i)) inString = null
        } else if (c === '"' || c === "'") {
          inString = c
        } else if (c === '{' || c === '[') {
          depth++
        } else if (c === '}' || c === ']') {
          depth--
          if (depth === 0) {
            i++
            break
          }
        }
        i++
      }
    } else {
      while (i < n && !/\s/.test(attrText[i])) i++
    }
    props[name] = parsePropValue(attrText.slice(start, i))
  }
  return props
}

interface TagMatch {
  name: string
  props: MdxProps
  selfClosing: boolean
  /** Index just past the opening tag. */
  end: number
}

/** Try to read a component opening tag at `index` (which points at '<'). */
function readOpeningTag(source: string, index: number): TagMatch | null {
  const head = /^<([A-Z][A-Za-z0-9]*)/.exec(source.slice(index, index + 64))
  if (!head) return null
  // Name must end at a boundary: <Callout-foo> / <Callout.foo> are not
  // Callout tags (they rendered as one, swallowing the suffix as props).
  const after = source[index + head[0].length]
  if (after !== undefined && !/[\s/>]/.test(after)) return null
  const name = head[1]
  if (!COMPONENT_SET.has(name)) return null
  let i = index + head[0].length
  const attrStart = i
  let inString: string | null = null
  let braceDepth = 0
  while (i < source.length) {
    const c = source[i]
    if (inString) {
      if (c === inString && !isEscaped(source, i)) inString = null
    } else if (c === '"' || c === "'") {
      inString = c
    } else if (c === '{') {
      braceDepth++
    } else if (c === '}') {
      braceDepth = Math.max(0, braceDepth - 1)
    } else if (c === '>' && braceDepth === 0) {
      const attrText = source.slice(attrStart, i)
      const selfClosing = /\/\s*$/.test(attrText)
      return {
        name,
        props: parseMdxProps(selfClosing ? attrText.replace(/\/\s*$/, '') : attrText),
        selfClosing,
        end: i + 1,
      }
    }
    i++
  }
  return null
}

/** Find the matching close tag, counting nested tags of the same name. */
function findCloseTag(
  source: string,
  name: string,
  from: number,
): { childrenEnd: number; end: number } | null {
  const pattern = new RegExp(`</?${name}(?=[\\s/>])`, 'g')
  pattern.lastIndex = from
  let depth = 1
  let match: RegExpExecArray | null
  while ((match = pattern.exec(source)) !== null) {
    const isClose = source[match.index + 1] === '/'
    if (isClose) {
      depth--
      if (depth === 0) {
        const gt = source.indexOf('>', match.index)
        if (gt === -1) return null
        return { childrenEnd: match.index, end: gt + 1 }
      }
    } else {
      const tag = readOpeningTag(source, match.index)
      if (tag && !tag.selfClosing) depth++
    }
  }
  return null
}

/**
 * Split content into markdown and component segments. Component tags
 * inside fenced code blocks (``` or ~~~, any run length, up to 3 leading
 * spaces), inline code spans, or escaped as \<Tag> are left alone —
 * they are examples, not UI. (Only bare ``` at column 0 was recognised
 * before, so a component shown inside a ~~~ fence or `code span`
 * rendered live instead of as the example the author wrote.)
 */
export function parseMdxSegments(source: string): MdxSegment[] {
  if (!source) return []
  const segments: MdxSegment[] = []
  let buffer = ''
  let i = 0
  let fence: { char: string; length: number } | null = null

  const flush = () => {
    if (buffer) segments.push({ kind: 'markdown', text: buffer })
    buffer = ''
  }

  while (i < source.length) {
    const atLineStart = i === 0 || source[i - 1] === '\n'
    if (atLineStart) {
      const lineEnd = source.indexOf('\n', i)
      const line = source.slice(i, lineEnd === -1 ? source.length : lineEnd)
      const fenceMatch = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line)
      if (fenceMatch) {
        const run = fenceMatch[1]
        const rest = fenceMatch[2]
        if (!fence) {
          // A backtick fence's info string may not contain backticks.
          if (run[0] === '~' || !rest.includes('`')) {
            fence = { char: run[0], length: run.length }
          }
        } else if (run[0] === fence.char && run.length >= fence.length && !rest.trim()) {
          fence = null
        }
        if (fence || fenceMatch) {
          buffer += line
          i += line.length
          continue
        }
      }
    }
    if (!fence && source[i] === '\\' && source[i + 1] === '<') {
      buffer += '\\<'
      i += 2
      continue
    }
    if (!fence && source[i] === '`') {
      // Inline code span: copy through the matching backtick run so a
      // component named inside `code` stays literal.
      let runEnd = i
      while (runEnd < source.length && source[runEnd] === '`') runEnd++
      const run = source.slice(i, runEnd)
      const blankLine = source.indexOf('\n\n', runEnd)
      const searchEnd = blankLine === -1 ? source.length : blankLine
      const close = source.indexOf(run, runEnd)
      if (close !== -1 && close < searchEnd) {
        buffer += source.slice(i, close + run.length)
        i = close + run.length
        continue
      }
      buffer += run
      i = runEnd
      continue
    }
    if (!fence && source[i] === '<') {
      const tag = readOpeningTag(source, i)
      if (tag) {
        if (tag.selfClosing) {
          flush()
          segments.push({ kind: 'component', name: tag.name, props: tag.props, children: '' })
          i = tag.end
          continue
        }
        const close = findCloseTag(source, tag.name, tag.end)
        if (close) {
          flush()
          segments.push({
            kind: 'component',
            name: tag.name,
            props: tag.props,
            children: source.slice(tag.end, close.childrenEnd).trim(),
          })
          i = close.end
          continue
        }
      }
    }
    buffer += source[i]
    i++
  }
  flush()
  return segments
}

function propText(value: MdxPropValue): string {
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (Array.isArray(value)) return value.map(propText).filter(Boolean).join(' ')
  if (value && typeof value === 'object') {
    return Object.values(value).map(propText).filter(Boolean).join(' ')
  }
  return ''
}

/**
 * Plain text for RAG / reading time / search: component tags are removed,
 * their human-readable prop values and children are kept, markdown syntax
 * and raw HTML are stripped. Never returns markup.
 */
export function contentToPlainText(source: string, depth = 0): string {
  if (!source) return ''
  const parts: string[] = []
  for (const segment of parseMdxSegments(source)) {
    if (segment.kind === 'markdown') {
      parts.push(segment.text)
    } else {
      const props = Object.entries(segment.props)
        .filter(([key]) => !['url', 'answer', 'id', 'src', 'value'].includes(key))
        .map(([, value]) => propText(value))
        .filter(Boolean)
        .join(' ')
      const children = RAW_CHILDREN_COMPONENTS.has(segment.name)
        ? ''
        : depth >= 24 ? segment.children : contentToPlainText(segment.children, depth + 1)
      parts.push([props, children].filter(Boolean).join(' '))
    }
  }
  return parts
    .join('\n')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[#*_>`|~-]{2,}/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}
