'use client'

import { useAppSettings } from '@/hooks/use-app-settings'

import Link from 'next/link'
import { ChevronRight, Home } from 'lucide-react'

interface BreadcrumbItem {
  label: string
  href?: string
}

/**
 * Breadcrumbs — navigation breadcrumb for detail pages.
 * Shows the path: Home > Section > Current item
 */
function BreadcrumbsInner({ items }: { items: BreadcrumbItem[] }) {
  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-muted-foreground mb-4">
      <Link
        href="/"
        className="flex min-h-11 min-w-11 items-center justify-center hover:text-foreground transition-colors"
        aria-label="Home"
      >
        <Home className="h-3.5 w-3.5" />
      </Link>
      {items.map((item, idx) => (
        <span key={idx} className="flex min-w-0 items-center gap-1.5">
          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/50" />
          {item.href && idx < items.length - 1 ? (
            <Link
              href={item.href}
              className="flex min-h-11 items-center hover:text-foreground transition-colors"
            >
              {item.label}
            </Link>
          ) : (
            <span aria-current="page" title={item.label} className="text-foreground font-medium truncate max-w-[45vw] sm:max-w-[200px]">
              {item.label}
            </span>
          )}
        </span>
      ))}
    </nav>
  )
}

/** Admin toggle: Settings > Content (showBreadcrumbs). */
export function Breadcrumbs(props: Parameters<typeof BreadcrumbsInner>[0]) {
  const settings = useAppSettings()
  if (settings.showBreadcrumbs === false) return null
  return <BreadcrumbsInner {...props} />
}
