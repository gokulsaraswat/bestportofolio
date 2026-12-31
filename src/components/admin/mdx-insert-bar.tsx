'use client'

/**
 * Insert-component bar for the blog/course markdown editors. Inserts an
 * MDX snippet (src/lib/mdx.ts MDX_SNIPPETS) at the textarea cursor, or
 * appends when the textarea is not focused. One-line scrollable row so it
 * never wraps the editor on phone/tablet.
 */

import { Plus } from 'lucide-react'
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
            className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors hover:border-primary/50 disabled:cursor-not-allowed disabled:opacity-40"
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
