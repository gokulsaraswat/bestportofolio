'use client'

/**
 * MDX component registry + renderer for DB-stored markdown (blog, courses,
 * projects). Syntax and safety model: src/lib/mdx.ts and docs/MDX.md.
 * Markdown segments render through react-markdown (raw HTML is not
 * rendered, so stored content cannot inject markup); component segments
 * render only the registered components below with data-only props.
 * Video reuses the existing embed-renderer instead of duplicating it.
 */

import { useAppSettings } from '@/hooks/use-app-settings'
import { useState, type ComponentType, type ReactNode } from 'react'
import ReactMarkdown from 'react-markdown'
import {
  Info,
  Lightbulb,
  AlertTriangle,
  CheckCircle2,
  CalendarDays,
  HelpCircle,
} from 'lucide-react'
import { parseMdxSegments, type MdxProps, type MdxPropValue } from '@/lib/mdx'
import { ThemedCodeBlock } from '@/components/site/themed-code-block'
import { EmbedRenderer } from '@/components/embed-renderer'
import { safeEmbedUrl, safeHref, safeMediaSrc } from '@/lib/safe-url'

function str(props: MdxProps, key: string, fallback = ''): string {
  const value = props[key]
  return typeof value === 'string' ? value : fallback
}

function num(props: MdxProps, key: string, fallback = 0): number {
  const value = props[key]
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function arr(props: MdxProps, key: string): MdxPropValue[] {
  const value = props[key]
  return Array.isArray(value) ? value : []
}

function record(value: MdxPropValue): Record<string, MdxPropValue> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

/**
 * GFM tables: react-markdown ships without remark-gfm here, so a pipe
 * table would render as one literal paragraph. Split table blocks out
 * and render them as real tables; everything else stays react-markdown.
 */
function splitGfmTables(text: string): ({ kind: 'md'; text: string } | { kind: 'table'; head: string[]; rows: string[][] })[] {
  const lines = text.split('\n')
  const parts: ({ kind: 'md'; text: string } | { kind: 'table'; head: string[]; rows: string[][] })[] = []
  const cells = (line: string) =>
    // `\|` inside a cell is a literal pipe, not a column break.
    line.trim().replace(/^\||(?<!\\)\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'))
  const isSep = (line: string) => /^\|?[\s:|-]+\|?$/.test(line.trim()) && line.includes('-')
  let buf: string[] = []
  let fence: { char: string; length: number } | null = null
  const flush = () => { if (buf.length) parts.push({ kind: 'md', text: buf.join('\n') }); buf = [] }
  for (let i = 0; i < lines.length; i++) {
    const fenceMatch = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(lines[i])
    if (fenceMatch) {
      const run = fenceMatch[1]
      if (!fence) {
        if (run[0] === '~' || !fenceMatch[2].includes('`')) fence = { char: run[0], length: run.length }
      } else if (run[0] === fence.char && run.length >= fence.length && !fenceMatch[2].trim()) {
        fence = null
      }
    }
    const inFence = fence !== null
    // Separator must have the same column count as the header: a lone
    // `---` under a sentence containing a pipe is a rule/setext heading,
    // not a one-column table swallowing the text.
    if (!inFence && lines[i].includes('|') && i + 1 < lines.length && isSep(lines[i + 1]) && cells(lines[i + 1]).length === cells(lines[i]).length) {
      flush()
      const head = cells(lines[i])
      const rows: string[][] = []
      i += 2
      while (i < lines.length && lines[i].includes('|') && lines[i].trim()) {
        // Pad/truncate ragged rows so columns never misalign.
        const row = cells(lines[i]).slice(0, head.length)
        while (row.length < head.length) row.push('')
        rows.push(row); i++
      }
      i--
      parts.push({ kind: 'table', head, rows })
    } else {
      buf.push(lines[i])
    }
  }
  flush()
  return parts
}

/** Inline markdown for table cells (bold/code/links were rendered literal). */
function InlineMarkdown({ text }: { text: string }) {
  return (
    <ReactMarkdown
      components={{
        p: ({ children }) => <>{children}</>,
        code: ({ children }) => <code>{children}</code>,
        a({ href, children, title }) {
          const safe = safeHref(href)
          if (!safe) return <span>{children}</span>
          const external = /^https?:\/\//.test(safe)
          return (
            <a href={safe} title={title} {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}>
              {children}
            </a>
          )
        },
        img: () => null,
      }}
    >
      {text}
    </ReactMarkdown>
  )
}

function Markdown({ text }: { text: string }) {
  if (!text.trim()) return null
  const parts = splitGfmTables(text)
  if (parts.some((part) => part.kind === 'table')) {
    return (
      <>
        {parts.map((part, index) =>
          part.kind === 'table' ? (
            <div key={index} className="not-prose my-5 overflow-x-auto rounded-xl border bg-card">
              <table className="w-full min-w-[320px] text-left text-sm">
                <thead>
                  <tr className="border-b bg-muted/40">
                    {part.head.map((cell, i) => (
                      <th key={i} scope="col" className="px-4 py-2.5 font-medium"><InlineMarkdown text={cell} /></th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {part.rows.map((row, r) => (
                    <tr key={r} className="border-b last:border-0">
                      {row.map((cell, c) => (
                        <td key={c} className="px-4 py-2.5 text-muted-foreground"><InlineMarkdown text={cell} /></td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Markdown key={index} text={part.text} />
          ),
        )}
      </>
    )
  }
  return (
    <ReactMarkdown
      components={{
        code({ className, children }) {
          const match = /language-(\w+)/.exec(className || '')
          return match ? (
            <ThemedCodeBlock language={match[1]}>{String(children)}</ThemedCodeBlock>
          ) : (
            <code className={className}>{children}</code>
          )
        },
        a({ href, children, title }) {
          // Protocol-relative `//evil.example` links navigated off-origin
          // in the same tab; unsafe hrefs render as plain text.
          const safe = safeHref(href)
          if (!safe) return <span>{children}</span>
          const external = /^https?:\/\//.test(safe)
          // Never spread react-markdown's props: it carries the AST
          // `node`, which React would warn about / render on the DOM.
          return (
            <a
              href={safe}
              title={title}
              {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}
            >
              {children}
            </a>
          )
        },
        img({ src, alt, title }) {
          // safeMediaSrc, not any data:image/*: data:image/svg+xml can
          // carry script and mailto/tel/# are not image sources.
          const safe = safeMediaSrc(src)
          if (!safe) return null
          // eslint-disable-next-line @next/next/no-img-element -- author URL, unknown dimensions
          return <img src={safe} alt={alt ?? ''} title={title} loading="lazy" decoding="async" />
        },
      }}
    >
      {text}
    </ReactMarkdown>
  )
}

const CALLOUT_STYLES: Record<string, { icon: typeof Info; classes: string }> = {
  info: { icon: Info, classes: 'border-primary/40 bg-primary/5' },
  note: { icon: Info, classes: 'border-primary/40 bg-primary/5' },
  tip: { icon: Lightbulb, classes: 'border-primary/40 bg-primary/5' },
  success: { icon: CheckCircle2, classes: 'border-primary/40 bg-primary/5' },
  important: { icon: AlertTriangle, classes: 'border-amber-500/40 bg-amber-500/5' },
  warning: { icon: AlertTriangle, classes: 'border-amber-500/40 bg-amber-500/5' },
  caution: { icon: AlertTriangle, classes: 'border-destructive/40 bg-destructive/5' },
}

function Callout({ props, children }: { props: MdxProps; children: ReactNode }) {
  const calloutType = str(props, 'type', 'info')
  const style = (Object.hasOwn(CALLOUT_STYLES, calloutType) ? CALLOUT_STYLES[calloutType] : undefined) ?? CALLOUT_STYLES.info
  const Icon = style.icon
  const title = str(props, 'title')
  return (
    <aside className={`not-prose my-5 rounded-xl border p-4 sm:p-5 ${style.classes}`}>
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
        <div className="min-w-0 flex-1 text-sm leading-relaxed [&_p]:my-1">
          {title && <p className="mb-1 font-semibold text-foreground">{title}</p>}
          <div className="text-muted-foreground">{children}</div>
        </div>
      </div>
    </aside>
  )
}

interface ChartPoint {
  label: string
  value: number
}

/** Dependency-free SVG chart: no bundle cost, works at every width. */
function Chart({ props }: { props: MdxProps }) {
  // Registry shape: data="Java:80,Spring:90". Legacy: JSON array.
  const stringData = str(props, 'data')
  const points: ChartPoint[] = stringData
    ? stringData
        .split(',')
        .map((pair) => {
          const idx = pair.lastIndexOf(':')
          return idx > 0
            ? { label: pair.slice(0, idx).trim(), value: Number(pair.slice(idx + 1).trim()) }
            : { label: '', value: NaN }
        })
        .filter((point) => point.label && Number.isFinite(point.value))
        .slice(0, 100)
    : arr(props, 'data')
    .map((item) => {
      const row = record(item)
      return {
        label: typeof row.label === 'string' ? row.label : '',
        value:
          typeof row.value === 'number'
            ? row.value
            : typeof row.value === 'string' && row.value.trim()
              ? Number(row.value)
              : NaN,
      }
    })
    .filter((point) => point.label && Number.isFinite(point.value))
    .slice(0, 100)
  const title = str(props, 'title')
  const unit = str(props, 'unit')
  const isLine = str(props, 'type', 'bar') === 'line'
  if (points.length === 0) return null

  // Domain always includes zero: with all-positive values above zero
  // the zero line fell below the viewBox and bars clipped into the
  // labels; all-negative pushed it above the chart.
  const max = Math.max(0, ...points.map((p) => p.value))
  const min = Math.min(0, ...points.map((p) => p.value))
  const range = max - min || 1
  const width = 640
  const height = 240
  const pad = 36
  const innerW = width - pad * 2
  const innerH = height - pad * 2
  const x = (index: number) =>
    pad + (points.length === 1 ? innerW / 2 : (index / (points.length - 1)) * innerW)
  const y = (value: number) => pad + innerH - ((value - min) / range) * innerH
  const zeroY = y(0)
  // slot - 12 went negative past ~15 points: negative SVG width
  // renders nothing, so dense charts lost every bar.
  const barW = Math.max(2, Math.min(64, (innerW / Math.max(points.length, 1)) * 0.7))

  return (
    <figure className="not-prose my-5 rounded-xl border bg-card p-4 sm:p-5">
      {title && <figcaption className="mb-3 text-sm font-semibold">{title}</figcaption>}
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full"
        role="img"
        aria-label={`${title || 'Chart'}: ${points.map((p) => `${p.label} ${p.value}${unit}`).join(', ')}`}
      >
        <line x1={pad} y1={zeroY} x2={width - pad} y2={zeroY} className="stroke-border" />
        {isLine ? (
          <>
            <polyline
              points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')}
              fill="none"
              className="stroke-primary"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            {points.map((p, i) => (
              <circle key={`${p.label}-${i}`} cx={x(i)} cy={y(p.value)} r="4" className="fill-primary" />
            ))}
          </>
        ) : (
          points.map((p, i) => {
            const slot = innerW / points.length
            const cx = pad + slot * i + slot / 2
            return (
              <rect
                key={`${p.label}-${i}`}
                x={cx - barW / 2}
                y={Math.min(y(p.value), zeroY)}
                width={barW}
                height={Math.abs(zeroY - y(p.value))}
                rx="4"
                className="fill-primary/80"
              />
            )
          })
        )}
        {points.map((p, i) => {
          const slot = innerW / points.length
          const cx = isLine ? x(i) : pad + slot * i + slot / 2
          return (
            <g key={`${p.label}-${i}-label`} className="fill-muted-foreground text-[11px]">
              <text x={cx} y={p.value < 0 ? y(p.value) + 16 : y(p.value) - 8} textAnchor="middle" className="fill-foreground font-medium">
                {p.value}
                {unit}
              </text>
              <text x={cx} y={height - 10} textAnchor="middle">
                {p.label}
              </text>
            </g>
          )
        })}
      </svg>
      <table className="sr-only">
        <caption>{title || 'Chart data'}</caption>
        <tbody>
          {points.map((p, i) => (
            <tr key={`${p.label}-${i}`}>
              <th scope="row">{p.label}</th>
              <td>
                {p.value}
                {unit}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}

function Code({ props, rawChildren }: { props: MdxProps; rawChildren: string }) {
  const title = str(props, 'title')
  return (
    <figure className="not-prose my-5">
      {title && (
        <figcaption className="mb-1.5 font-mono text-xs text-muted-foreground">{title}</figcaption>
      )}
      <div className="overflow-x-auto">
        <ThemedCodeBlock language={str(props, 'language', 'text')}>{rawChildren}</ThemedCodeBlock>
      </div>
    </figure>
  )
}

function Video({ props }: { props: MdxProps }) {
  const url = str(props, 'url')
  if (!/^https:\/\//.test(url)) return null
  return (
    <div className="not-prose my-5">
      <EmbedRenderer url={url} title={str(props, 'title') || undefined} />
    </div>
  )
}

function DataTable({ props }: { props: MdxProps }) {
  const cellText = (v: MdxPropValue): string =>
    v === null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v)
  const columns = arr(props, 'columns').slice(0, 20).map(cellText)
  const rows = arr(props, 'rows').slice(0, 200).map((row) => {
    const cells = (Array.isArray(row) ? row.slice(0, 20) : [row]).map(cellText)
    // Pad ragged rows to the header width so columns never misalign.
    while (cells.length < columns.length) cells.push('')
    return cells
  })
  const title = str(props, 'title')
  if (columns.length === 0 && rows.length === 0) return null
  return (
    <figure className="not-prose my-5 overflow-x-auto rounded-xl border bg-card">
      {title && <figcaption className="px-4 pt-4 text-sm font-semibold">{title}</figcaption>}
      <table className="w-full min-w-[320px] text-left text-sm">
        {columns.length > 0 && (
          <thead>
            <tr className="border-b bg-muted/40">
              {columns.map((column, columnIndex) => (
                <th key={`${column}-${columnIndex}`} scope="col" className="px-4 py-2.5 font-medium">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex} className="border-b last:border-0">
              {row.map((cell, cellIndex) => (
                <td key={cellIndex} className="px-4 py-2.5 text-muted-foreground">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}

function Quiz({ props }: { props: MdxProps }) {
  const question = str(props, 'question')
  // Registry shape: options="a|b|c" answer="b". Legacy: JSON + index.
  const optionsString = str(props, 'options')
  const options = (optionsString
    ? optionsString.split('|').map((o) => o.trim()).filter(Boolean)
    : arr(props, 'options').map(String).map((o) => o.trim()).filter(Boolean)
  ).slice(0, 20)
  const answerText = str(props, 'answer').trim()
  const legacyAnswer = num(props, 'answer', -1)
  const answer = answerText
    ? options.indexOf(answerText)
    : Number.isInteger(legacyAnswer)
      ? legacyAnswer
      : -1
  const explanation = str(props, 'explanation')
  const [picked, setPicked] = useState<number | null>(null)
  if (!question || options.length === 0) return null
  return (
    <section className="not-prose my-5 rounded-xl border bg-card p-4 sm:p-5" aria-label="Quiz">
      <p className="flex items-start gap-2 text-sm font-semibold">
        <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        {question}
      </p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {options.map((option, index) => {
          const isPicked = picked === index
          const isAnswer = index === answer
          const state =
            picked === null
              ? 'border-border hover:border-primary/50'
              : isAnswer
                ? 'border-primary bg-primary/10 text-foreground'
                : isPicked
                  ? 'border-destructive/60 bg-destructive/5'
                  : 'border-border opacity-70'
          return (
            <button
              key={`${option}-${index}`}
              type="button"
              onClick={() => setPicked(index)}
              aria-pressed={isPicked}
              className={`min-h-11 rounded-lg border px-3 py-2 text-left text-sm transition-colors ${state}`}
            >
              {option}
            </button>
          )
        })}
      </div>
      {picked !== null && (
        <p className="mt-3 text-sm text-muted-foreground" role="status">
          {answer < 0 || answer >= options.length
            ? 'Answer not set for this quiz. '
            : picked === answer ? 'Correct. ' : 'Not quite. '}
          {explanation}
        </p>
      )}
    </section>
  )
}

function Timeline({ props, children, rawChildren }: { props: MdxProps; children: ReactNode; rawChildren: string }) {
  const items = arr(props, 'items').slice(0, 100).map((item) => {
    const row = record(item)
    return {
      date: typeof row.date === 'string' ? row.date : '',
      title: typeof row.title === 'string' ? row.title : '',
      text: typeof row.text === 'string' ? row.text : '',
    }
  })
  // Registry shape: one milestone per line, e.g. "2024 — Started".
  const lineItems =
    items.length === 0
      ? rawChildren
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean)
          .map((line) => {
            const match = /^(.+?)\s+[—-]\s+(.+)$/.exec(line)
            return match
              ? { date: match[1], title: match[2], text: '' }
              : { date: '', title: line, text: '' }
          })
      : items
  const title = str(props, 'title')
  if (lineItems.length === 0) {
    return (
      <div className="my-5">
        {title && <p className="mb-2 text-sm font-semibold">{title}</p>}
        {children}
      </div>
    )
  }
  return (
    <section className="not-prose my-5" aria-label={title || 'Timeline'}>
      {title && <p className="mb-3 text-sm font-semibold">{title}</p>}
      <ol className="space-y-0 border-l border-border pl-0">
        {lineItems.map((item, index) => (
          <li key={`${item.date}-${index}`} className="relative pb-5 pl-6 last:pb-0">
            <span
              className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full bg-primary"
              aria-hidden="true"
            />
            {item.date && (
              <p className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
                {item.date}
              </p>
            )}
            {item.title && <p className="text-sm font-semibold">{item.title}</p>}
            {item.text && <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{item.text}</p>}
          </li>
        ))}
      </ol>
    </section>
  )
}

function Calendar({ props, children }: { props: MdxProps; children?: ReactNode }) {
  // Registry shape: <Calendar date="2027-01-15" title description /> event card.
  const singleDate = str(props, 'date')
  if (singleDate && !arr(props, 'events').length) {
    const parsed = /^(\d{4})-(\d{2})-(\d{2})$/.exec(singleDate)
    const asDate = parsed
      ? new Date(Number(parsed[1]), Number(parsed[2]) - 1, Number(parsed[3]))
      : null
    const valid =
      asDate !== null &&
      asDate.getFullYear() === Number(parsed![1]) &&
      asDate.getMonth() === Number(parsed![2]) - 1 &&
      asDate.getDate() === Number(parsed![3])
    const label = valid
      ? asDate.toLocaleDateString('en', {
          weekday: 'short', day: 'numeric', month: 'long', year: 'numeric',
        })
      : singleDate
    return (
      <aside className="not-prose my-5 flex items-start gap-3 rounded-xl border bg-card p-4 sm:p-5">
        <CalendarDays className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
        <div className="min-w-0 text-sm">
          <p className="font-mono text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
          {str(props, 'title') && <p className="font-semibold">{str(props, 'title')}</p>}
          {str(props, 'description') && (
            <p className="mt-0.5 text-muted-foreground">{str(props, 'description')}</p>
          )}
          {children}
        </div>
      </aside>
    )
  }
  const now = new Date()
  const rawYear = Math.round(num(props, 'year', now.getFullYear()))
  const year = rawYear >= 1900 && rawYear <= 2200 ? rawYear : now.getFullYear()
  const month = Math.min(12, Math.max(1, Math.round(num(props, 'month', now.getMonth() + 1))))
  const title =
    str(props, 'title') ||
    new Date(year, month - 1, 1).toLocaleDateString('en', { month: 'long', year: 'numeric' })
  const events = new Map<number, string[]>()
  for (const item of arr(props, 'events')) {
    const row = record(item)
    const date = typeof row.date === 'string' ? row.date : ''
    const label = typeof row.label === 'string' ? row.label : ''
    const parsed = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
    if (parsed && Number(parsed[1]) === year && Number(parsed[2]) === month && label) {
      const day = Number(parsed[3])
      if (day < 1 || day > new Date(year, month, 0).getDate()) continue
      events.set(day, [...(events.get(day) ?? []), label])
    }
  }
  const firstWeekday = new Date(year, month - 1, 1).getDay()
  const daysInMonth = new Date(year, month, 0).getDate()
  const cells: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ]
  return (
    <figure className="not-prose my-5 rounded-xl border bg-card p-4 sm:p-5">
      <figcaption className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <CalendarDays className="h-4 w-4 text-primary" aria-hidden="true" />
        {title}
      </figcaption>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-muted-foreground" aria-hidden="true">
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((day) => (
          <span key={day} className="py-1 font-medium">
            {day}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((day, index) => {
          const dayEvents = day ? events.get(day) : undefined
          return (
            <div
              key={index}
              className={`min-h-11 rounded-lg p-1.5 text-xs sm:min-h-14 ${
                dayEvents ? 'border border-primary/40 bg-primary/5' : day ? 'bg-muted/30' : ''
              }`}
            >
              {day && <span className="font-medium">{day}</span>}
              {dayEvents?.map((label, labelIndex) => (
                <span key={`${label}-${labelIndex}`} className="mt-0.5 block truncate text-[10px] text-primary" title={label}>
                  {label}
                </span>
              ))}
            </div>
          )
        })}
      </div>
      {events.size > 0 && (
        <ul className="mt-3 space-y-1 text-xs text-muted-foreground">
          {[...events.entries()]
            .sort(([a], [b]) => a - b)
            .flatMap(([day, labels]) =>
              labels.map((label, labelIndex) => (
                <li key={`${day}-${label}-${labelIndex}`}>
                  <span className="font-mono">{day}</span> — {label}
                </li>
              )),
            )}
        </ul>
      )}
    </figure>
  )
}


/* ---- Platform-registry components (17-name unification) ---- */

function EmbedByUrl({ url, title }: { url: string; title?: string }) {
  if (!safeEmbedUrl(url)) return null
  return (
    <div className="not-prose my-5">
      <EmbedRenderer url={url} title={title || undefined} />
    </div>
  )
}

function YouTube({ props }: { props: MdxProps }) {
  const id = str(props, 'id')
  const url = str(props, 'url') || (/^[\w-]{6,}$/.test(id) ? `https://www.youtube.com/watch?v=${id}` : '')
  return <EmbedByUrl url={url} title={str(props, 'title')} />
}

function Mermaid({ props, rawChildren }: { props: MdxProps; rawChildren: string }) {
  // No mermaid dependency (bundle/CSP): render the diagram source as a
  // labelled code card instead of executing a diagram engine on DB text.
  return <Code props={{ title: str(props, 'title') || 'Mermaid diagram', language: 'text' }} rawChildren={rawChildren} />
}

function MdxImage({ props }: { props: MdxProps }) {
  // safeMediaSrc: safeEmbedUrl is https-only, so root-relative and
  // uploaded raster data: images silently vanished from MDX.
  const src = safeMediaSrc(str(props, 'src'))
  if (!src) return null
  const caption = str(props, 'caption')
  return (
    <figure className="not-prose my-5">
      {/* eslint-disable-next-line @next/next/no-img-element -- author URL, unknown dimensions */}
      <img src={src} alt={str(props, 'alt') || caption} loading="lazy" decoding="async" className="h-auto w-full rounded-xl border" />
      {caption && <figcaption className="mt-1.5 text-center text-xs text-muted-foreground">{caption}</figcaption>}
    </figure>
  )
}

function MdxTable({ props, children }: { props: MdxProps; children: ReactNode }) {
  const caption = str(props, 'caption') || str(props, 'title')
  return (
    <figure className="not-prose my-5">
      {caption && <figcaption className="mb-1.5 text-sm font-semibold">{caption}</figcaption>}
      {children}
    </figure>
  )
}

function Accordion({ props, children }: { props: MdxProps; children: ReactNode }) {
  return (
    <details className="not-prose group my-5 rounded-xl border bg-card px-4 py-3 sm:px-5">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
        {str(props, 'title') || 'More detail'}
        <span aria-hidden="true" className="text-primary transition-transform group-open:rotate-45">+</span>
      </summary>
      <div className="pb-2 text-sm leading-relaxed text-muted-foreground [&_p]:my-2">{children}</div>
    </details>
  )
}

function Steps({ props, rawChildren }: { props: MdxProps; rawChildren: string }) {
  const lines = rawChildren.split('\n').map((l) => l.replace(/^\d+[.)]\s*/, '').trim()).filter(Boolean).slice(0, 100)
  if (lines.length === 0) return null
  return (
    <section className="not-prose my-5" aria-label={str(props, 'title') || 'Steps'}>
      {str(props, 'title') && <p className="mb-2 text-sm font-semibold">{str(props, 'title')}</p>}
      <ol className="space-y-2">
        {lines.map((line, i) => (
          <li key={i} className="flex items-start gap-3 text-sm leading-relaxed">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 font-mono text-xs font-semibold text-primary">{i + 1}</span>
            <span className="pt-0.5 text-muted-foreground">{line}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}

function MdxTabs({ props, rawChildren }: { props: MdxProps; rawChildren: string }) {
  const tabs = rawChildren.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 12).map((line, i) => {
    const at = line.indexOf('::')
    return at >= 0
      ? { label: line.slice(0, at).trim() || `Tab ${i + 1}`, body: line.slice(at + 2).trim() }
      : { label: `Tab ${i + 1}`, body: line }
  })
  const [active, setActive] = useState(0)
  if (tabs.length === 0) return null
  const current = tabs[Math.min(active, tabs.length - 1)]
  return (
    <section className="not-prose my-5 overflow-hidden rounded-xl border bg-card" aria-label={str(props, 'title') || 'Tabs'}>
      {str(props, 'title') && <p className="border-b px-4 py-2.5 text-sm font-semibold">{str(props, 'title')}</p>}
      <div role="tablist" className="flex flex-wrap gap-1 border-b bg-muted/40 px-2 pt-2">
        {tabs.map((tab, i) => (
          <button key={i} type="button" role="tab" aria-selected={i === active} onClick={() => setActive(i)}
            className={`min-h-11 rounded-t-lg px-3.5 text-sm font-medium transition-colors ${i === active ? 'bg-card text-foreground shadow-[inset_0_2px_0_var(--primary)]' : 'text-muted-foreground hover:text-foreground'}`}>
            {tab.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="px-4 py-3.5 text-sm leading-relaxed text-muted-foreground">{current.body}</div>
    </section>
  )
}

function MdxBadge({ props }: { props: MdxProps }) {
  const label = str(props, 'label')
  if (!label) return null
  const tone = str(props, 'tone')
  const classes =
    tone === 'warning' || tone === 'important'
      ? 'border-amber-500/40 bg-amber-500/5 text-amber-600 dark:text-amber-400'
      : tone === 'caution'
        ? 'border-destructive/40 bg-destructive/5 text-destructive'
        : 'border-primary/40 bg-primary/5 text-primary'
  return (
    <span className={`not-prose my-2 inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium ${classes}`}>
      {label}
    </span>
  )
}

function MdxProgress({ props }: { props: MdxProps }) {
  const raw = props['value']
  const parsedValue = typeof raw === 'number' ? raw : parseFloat(str(props, 'value'))
  const value = Number.isFinite(parsedValue) ? Math.min(100, Math.max(0, parsedValue)) : 0
  const label = str(props, 'label')
  return (
    <div className="not-prose my-5">
      <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
        {label && <span className="font-medium">{label}</span>}
        <span className="font-mono text-xs text-muted-foreground">{value}%</span>
      </div>
      <div role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label={label || 'Progress'} className="h-2 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary" style={{ width: `${value}%` }} />
      </div>
    </div>
  )
}

/** Safe arithmetic: recursive descent over digits and + - * / ( ) . % only. */
function evaluateExpression(raw: string): number | null {
  const input = raw.replace(/\s+/g, '').replace(/×/g, '*').replace(/÷/g, '/')
  if (!input || input.length > 100 || /[^0-9+\-*/().%]/.test(input)) return null
  let i = 0
  const peek = () => input[i]
  function parseExpr(): number {
    let value = parseTerm()
    while (peek() === '+' || peek() === '-') {
      const op = input[i++]
      const rhs = parseTerm()
      value = op === '+' ? value + rhs : value - rhs
    }
    return value
  }
  function parseTerm(): number {
    let value = parseFactor()
    while (peek() === '*' || peek() === '/' || peek() === '%') {
      const op = input[i++]
      const rhs = parseFactor()
      value = op === '*' ? value * rhs : op === '/' ? value / rhs : value % rhs
    }
    return value
  }
  function parseFactor(): number {
    if (peek() === '(') {
      i++
      const value = parseExpr()
      if (peek() !== ')') throw new Error('paren')
      i++
      return value
    }
    if (peek() === '-') { i++; return -parseFactor() }
    if (peek() === '+') { i++; return parseFactor() }
    const match = /^\d*\.?\d+/.exec(input.slice(i))
    if (!match) throw new Error('number')
    i += match[0].length
    return Number(match[0])
  }
  try {
    const value = parseExpr()
    return i === input.length ? value : null
  } catch {
    return null
  }
}

function Calculator({ props }: { props: MdxProps }) {
  const [expr, setExpr] = useState('')
  const [result, setResult] = useState<string>('')
  const run = () => {
    const value = evaluateExpression(expr)
    setResult(value === null || !Number.isFinite(value) ? 'Invalid expression' : String(Math.round(value * 1e10) / 1e10))
  }
  return (
    <section className="not-prose my-5 rounded-xl border bg-card p-4 sm:p-5" aria-label={str(props, 'title') || 'Calculator'}>
      <p className="mb-3 text-sm font-semibold">{str(props, 'title') || 'Calculator'}</p>
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={expr}
          onChange={(e) => setExpr(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') run() }}
          inputMode="text" autoComplete="off" spellCheck={false} maxLength={100}
          aria-label="Expression, for example (1200 * 18) / 100"
          placeholder="(1200 * 18) / 100"
          className="min-h-11 min-w-0 flex-1 rounded-lg border bg-background px-3 font-mono text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <button type="button" onClick={run} className="min-h-11 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground">=</button>
      </div>
      {result && <p className="mt-2 font-mono text-sm" role="status">{result}</p>}
    </section>
  )
}

function CodePen({ props }: { props: MdxProps }) {
  const url = safeEmbedUrl(str(props, 'url'))
  // Anchored host + path: `codepen.io.evil.example/...` and credentialed
  // URLs must not pass as a CodePen demo.
  if (!url || !/^https:\/\/codepen\.io\/[\w-]+\/pen\/[\w-]+(?:[/?#]|$)/.test(url)) return null
  // Link card, not an iframe: CSP frame-src does not allow codepen.io.
  return (
    <p className="not-prose my-5">
      <a href={url} target="_blank" rel="noreferrer" className="flex min-h-11 items-center gap-2 rounded-xl border bg-card px-4 py-3 text-sm font-medium hover:border-primary/50">
        {str(props, 'title') || 'Open CodePen demo'}
        <span aria-hidden="true" className="ml-auto text-primary">↗</span>
      </a>
    </p>
  )
}

/** Shared component registry: name -> renderer. Admin preview uses this too. */
export const MDX_COMPONENTS: Record<
  string,
  (args: { props: MdxProps; children: ReactNode; rawChildren: string }) => ReactNode
> = {
  Callout: ({ props, children }) => <Callout props={props} children={children} />,
  Chart: ({ props }) => <Chart props={props} />,
  Code: ({ props, rawChildren }) => <Code props={props} rawChildren={rawChildren} />,
  Video: ({ props }) => <Video props={props} />,
  DataTable: ({ props }) => <DataTable props={props} />,
  Quiz: ({ props }) => <Quiz props={props} />,
  Timeline: ({ props, children, rawChildren }) => (
    <Timeline props={props} children={children} rawChildren={rawChildren} />
  ),
  Calendar: ({ props, children }) => <Calendar props={props} children={children} />,
  YouTube: ({ props }) => <YouTube props={props} />,
  Spotify: ({ props }) => <EmbedByUrl url={str(props, 'url')} title={str(props, 'title')} />,
  Tweet: ({ props }) => <EmbedByUrl url={str(props, 'url')} title={str(props, 'title')} />,
  CodePen: ({ props }) => <CodePen props={props} />,
  Mermaid: ({ props, rawChildren }) => <Mermaid props={props} rawChildren={rawChildren} />,
  Image: ({ props }) => <MdxImage props={props} />,
  Table: ({ props, children }) => <MdxTable props={props} children={children} />,
  Calculator: ({ props }) => <Calculator props={props} />,
  Accordion: ({ props, children }) => <Accordion props={props} children={children} />,
  Steps: ({ props, rawChildren }) => <Steps props={props} rawChildren={rawChildren} />,
  Badge: ({ props }) => <MdxBadge props={props} />,
  Progress: ({ props }) => <MdxProgress props={props} />,
  Tabs: ({ props, rawChildren }) => <MdxTabs props={props} rawChildren={rawChildren} />,
}

export function ContentRenderer({ content, depth = 0 }: { content: string; depth?: number }) {
  const settings = useAppSettings()
  if (!content) return null
  // Admin MDX toggles (Settings > MDX): disabled components render
  // their children as plain markdown, never the component itself.
  const disabledMdx = new Set(
    typeof settings.mdxDisabledComponents === 'string'
      ? settings.mdxDisabledComponents.split(',').map((n) => n.trim()).filter(Boolean)
      : []
  )
  return (
    <>
      {parseMdxSegments(content).map((segment, index) => {
        if (segment.kind === 'markdown') {
          return <Markdown key={index} text={segment.text} />
        }
        const Component = Object.hasOwn(MDX_COMPONENTS, segment.name) ? MDX_COMPONENTS[segment.name] : undefined
        // Depth cap: 1000s of nested components overflowed the render stack.
        if (!Component || disabledMdx.has(segment.name) || depth >= 24) return <Markdown key={index} text={segment.children} />
        const Renderer = Component as ComponentType<{
          props: MdxProps
          children: ReactNode
          rawChildren: string
        }>
        return (
          <span key={index} className="contents">
            <Renderer props={segment.props} rawChildren={segment.children}>
              {segment.children ? (
                <ContentRenderer content={segment.children} depth={depth + 1} />
              ) : null}
            </Renderer>
          </span>
        )
      })}
    </>
  )
}

