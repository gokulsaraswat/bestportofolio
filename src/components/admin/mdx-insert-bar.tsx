'use client'

/**
 * Insert-component bar for the blog/course markdown editors. Inserts an
 * MDX snippet (src/lib/mdx.ts MDX_SNIPPETS) at the textarea cursor, or
 * appends when the textarea is not focused. One-line scrollable row so it
 * never wraps the editor on phone/tablet.
 */

import { Plus, Upload, PenLine, Copy, Check } from 'lucide-react'
import { useRef, useState } from 'react'
import { MDX_SNIPPETS } from '@/lib/mdx'
import { useAppSettings } from '@/hooks/use-app-settings'

export function MdxInsertBar({
  textareaId,
  value,
  onChange,
  disabled,
}: {
  textareaId: string
  value: string
  onChange: (next: string) => void
  disabled?: boolean
}) {
  const settings = useAppSettings()
  const fileRef = useRef<HTMLInputElement>(null)
  const [copied, setCopied] = useState(false)
  const inkforgeUrl = typeof settings.markdownStudioUrl === 'string' && settings.markdownStudioUrl.trim()
    ? settings.markdownStudioUrl.trim()
    : 'https://gokulsaraswat.github.io/Markdown-studio/'
  // InkForge hand-off: create in InkForge -> download .mdx -> Import
  // here (frontmatter stripped); or copy current MDX and open InkForge
  // to edit there, then import back. Same 21 components both sides.
  const importFile = async (file: File) => {
    const raw = (await file.text()).slice(0, 200_000)
    const body = raw.replace(/^---\n[\s\S]*?\n---\n?/, '').trim()
    if (body) insert(body)
  }
  const openInInkForge = async () => {
    try { await navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 2500) } catch { /* still open */ }
    window.open(inkforgeUrl, '_blank', 'noreferrer')
  }
  const disabledMdx = new Set(
    typeof settings.mdxDisabledComponents === 'string'
      ? settings.mdxDisabledComponents.split(',').map((n) => n.trim()).filter(Boolean)
      : []
  )
  const insert = (snippet: string) => {
    const el = document.getElementById(textareaId) as HTMLTextAreaElement | null
    const start = el?.selectionStart ?? value.length
    const end = el?.selectionEnd ?? value.length
    const before = value.slice(0, start)
    const after = value.slice(end)
    const prefix = before && !before.endsWith('\n\n') ? '\n\n' : ''
    const suffix = after && !after.startsWith('\n') ? '\n\n' : '\n'
    const next = `${before}${prefix}${snippet}${suffix}${after}`
    onChange(next)
    requestAnimationFrame(() => {
      const target = document.getElementById(textareaId) as HTMLTextAreaElement | null
      if (target) {
        const cursor = before.length + prefix.length + snippet.length
        target.focus()
        target.setSelectionRange(cursor, cursor)
      }
    })
  }

  return (
    <div className="flex items-center gap-2">
      <span className="shrink-0 text-xs text-muted-foreground">Insert</span>
      <input ref={fileRef} type="file" accept=".md,.mdx,text/markdown,text/plain" className="hidden" aria-label="Import MDX file"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) void importFile(f); e.target.value = '' }} />
      <button type="button" disabled={disabled} onClick={() => fileRef.current?.click()}
        className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full bg-primary/10 px-2.5 text-[11px] font-semibold text-primary transition-transform hover:scale-105 disabled:opacity-40 sm:min-h-8"
        aria-label="Import .md or .mdx file from InkForge">
        <Upload className="h-3 w-3" aria-hidden="true" /> Import MDX
      </button>
      <button type="button" disabled={disabled} onClick={openInInkForge}
        className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full bg-amber-500/15 px-2.5 text-[11px] font-semibold text-amber-600 transition-transform hover:scale-105 disabled:opacity-40 dark:text-amber-400 sm:min-h-8"
        aria-label="Copy MDX and open InkForge">
        {copied ? <Check className="h-3 w-3" aria-hidden="true" /> : <PenLine className="h-3 w-3" aria-hidden="true" />}
        {copied ? 'Copied — paste in InkForge' : 'InkForge'}
      </button>
      <div
        className="filter-row flex gap-1.5 overflow-x-auto pb-1"
        role="group"
        aria-label="Insert MDX component"
      >
        {MDX_SNIPPETS.filter((item) => !disabledMdx.has(item.name)).map((item) => (
          <button
            key={item.name}
            type="button"
            disabled={disabled}
            onClick={() => insert(item.snippet)}
            className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full bg-muted/70 px-2.5 py-1 text-[11px] font-medium transition-transform hover:scale-105 disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-8"
            aria-label={`Insert ${item.label} component`}
          >
            <Plus className="h-3 w-3" aria-hidden="true" />
            {item.label}
          </button>
        ))}
      </div>
    </div>
  )
}
