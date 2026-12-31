'use client'

/**
 * MDX component registry + renderer for DB-stored markdown (blog, courses,
 * projects). Syntax and safety model: src/lib/mdx.ts and docs/MDX.md.
 * Markdown segments render through react-markdown (raw HTML is not
 * rendered, so stored content cannot inject markup); component segments
 * render only the registered components below with data-only props.
 * Video reuses the existing embed-renderer instead of duplicating it.
 */

import { useState, type ReactNode } from 'react'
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
    line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim())
  const isSep = (line: string) => /^\|?[\s:|-]+\|?$/.test(line.trim()) && line.includes('-')
  let buf: string[] = []
  let inFence = false
  const flush = () => { if (buf.length) parts.push({ kind: 'md', text: buf.join('\n') }); buf = [] }
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trimStart().startsWith('```')) inFence = !inFence
    if (!inFence && lines[i].includes('|') && i + 1 < lines.length && isSep(lines[i + 1])) {
      flush()
      const head = cells(lines[i])
      const rows: string[][] = []
      i += 2
      while (i < lines.length && lines[i].includes('|') && lines[i].trim()) {
        rows.push(cells(lines[i])); i++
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
                      <th key={i} scope="col" className="px-4 py-2.5 font-medium">{cell}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {part.rows.map((row, r) => (
                    <tr key={r} className="border-b last:border-0">
                      {row.map((cell, c) => (
                        <td key={c} className="px-4 py-2.5 text-muted-foreground">{cell}</td>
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
        code({ className, children, ...props }) {
          const match = /language-(\w+)/.exec(className || '')
          return match ? (
            <ThemedCodeBlock language={match[1]}>{String(children)}</ThemedCodeBlock>
          ) : (
            <code className={className} {...props}>
              {children}
            </code>
          )
        },
        a({ href, children, ...props }) {
          const external = typeof href === 'string' && /^https?:\/\//.test(href)
          return (
            <a
              href={href}
              {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}
              {...props}
            >
              {children}
            </a>
          )
        },
      }}
    >
      {text}
    </ReactMarkdown>
  )
}

const CALLOUT_STYLES: Record<string, { icon: typeof Info; classes: string }> = {
  info: { icon: Info, classes: 'border-primary/40 bg-primary/5' },
  tip: { icon: Lightbulb, classes: 'border-primary/40 bg-primary/5' },
  success: { icon: CheckCircle2, classes: 'border-primary/40 bg-primary/5' },
  warning: { icon: AlertTriangle, classes: 'border-amber-500/40 bg-amber-500/5' },
}

function Callout({ props, children }: { props: MdxProps; children: ReactNode }) {
  const style = CALLOUT_STYLES[str(props, 'type', 'info')] ?? CALLOUT_STYLES.info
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
  const points: ChartPoint[] = arr(props, 'data')
    .map((item) => {
      const row = record(item)
      return {
        label: typeof row.label === 'string' ? row.label : '',
        value: typeof row.value === 'number' ? row.value : Number(row.value) || 0,
      }
    })
    .filter((point) => point.label)
  const title = str(props, 'title')
  const unit = str(props, 'unit')
  const isLine = str(props, 'type', 'bar') === 'line'
  if (points.length === 0) return null

  const max = Math.max(...points.map((p) => p.value), 1)
  const width = 640
  const height = 240
  const pad = 36
  const innerW = width - pad * 2
  const innerH = height - pad * 2
  const x = (index: number) =>
    pad + (points.length === 1 ? innerW / 2 : (index / (points.length - 1)) * innerW)
  const y = (value: number) => pad + innerH - (value / max) * innerH
  const barW = Math.min(64, innerW / Math.max(points.length, 1) - 12)

  return (
    <figure className="not-prose my-5 rounded-xl border bg-card p-4 sm:p-5">
      {title && <figcaption className="mb-3 text-sm font-semibold">{title}</figcaption>}
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full"
        role="img"
        aria-label={`${title || 'Chart'}: ${points.map((p) => `${p.label} ${p.value}${unit}`).join(', ')}`}
      >
        <line x1={pad} y1={pad + innerH} x2={width - pad} y2={pad + innerH} className="stroke-border" />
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
              <circle key={p.label} cx={x(i)} cy={y(p.value)} r="4" className="fill-primary" />
            ))}
          </>
        ) : (
          points.map((p, i) => {
            const slot = innerW / points.length
            const cx = pad + slot * i + slot / 2
            return (
              <rect
                key={p.label}
                x={cx - barW / 2}
                y={y(p.value)}
                width={barW}
                height={pad + innerH - y(p.value)}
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
            <g key={`${p.label}-label`} className="fill-muted-foreground text-[11px]">
              <text x={cx} y={y(p.value) - 8} textAnchor="middle" className="fill-foreground font-medium">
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
          {points.map((p) => (
            <tr key={p.label}>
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
  const columns = arr(props, 'columns').map(String)
  const rows = arr(props, 'rows').map((row) => (Array.isArray(row) ? row.map(String) : [String(row)]))
  const title = str(props, 'title')
  if (columns.length === 0 && rows.length === 0) return null
  return (
    <figure className="not-prose my-5 overflow-x-auto rounded-xl border bg-card">
      {title && <figcaption className="px-4 pt-4 text-sm font-semibold">{title}</figcaption>}
      <table className="w-full min-w-[320px] text-left text-sm">
        {columns.length > 0 && (
          <thead>
            <tr className="border-b bg-muted/40">
              {columns.map((column) => (
                <th key={column} scope="col" className="px-4 py-2.5 font-medium">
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
  const options = arr(props, 'options').map(String)
  const answer = num(props, 'answer', -1)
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
              key={option}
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
          {picked === answer ? 'Correct. ' : 'Not quite. '}
          {explanation}
        </p>
      )}
    </section>
  )
}

function Timeline({ props, children }: { props: MdxProps; children: ReactNode }) {
  const items = arr(props, 'items').map((item) => {
    const row = record(item)
    return {
      date: typeof row.date === 'string' ? row.date : '',
      title: typeof row.title === 'string' ? row.title : '',
      text: typeof row.text === 'string' ? row.text : '',
    }
  })
  if (items.length === 0) return <div className="my-5">{children}</div>
  return (
    <ol className="not-prose my-5 space-y-0 border-l border-border pl-0">
      {items.map((item, index) => (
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
  )
}

function Calendar({ props }: { props: MdxProps }) {
  const now = new Date()
  const year = num(props, 'year', now.getFullYear())
  const month = Math.min(12, Math.max(1, num(props, 'month', now.getMonth() + 1)))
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
              {dayEvents?.map((label) => (
                <span key={label} className="mt-0.5 block truncate text-[10px] text-primary" title={label}>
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
              labels.map((label) => (
                <li key={`${day}-${label}`}>
                  <span className="font-mono">{day}</span> — {label}
                </li>
              )),
            )}
        </ul>
      )}
    </figure>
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
  Timeline: ({ props, children }) => <Timeline props={props} children={children} />,
  Calendar: ({ props }) => <Calendar props={props} />,
}

export function ContentRenderer({ content }: { content: string }) {
  if (!content) return null
  return (
    <>
      {parseMdxSegments(content).map((segment, index) => {
        if (segment.kind === 'markdown') {
          return <Markdown key={index} text={segment.text} />
        }
        const Component = MDX_COMPONENTS[segment.name]
        if (!Component) return <Markdown key={index} text={segment.children} />
        return (
          <span key={index} className="contents">
            {Component({
              props: segment.props,
              rawChildren: segment.children,
              children: segment.children ? (
                <ContentRenderer content={segment.children} />
              ) : null,
            })}
          </span>
        )
      })}
    </>
  )
}

