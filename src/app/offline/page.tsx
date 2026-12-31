import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Offline',
  robots: { index: false, follow: false },
}

/** Served by the service worker when a navigation fails with no cache. */
export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
      <span className="h-2.5 w-2.5 rounded-full bg-primary" aria-hidden="true" />
      <h1 className="mt-6 text-3xl font-bold tracking-tight">You&apos;re offline</h1>
      <p className="mt-3 text-muted-foreground">
        This page isn&apos;t saved on your device yet. Pages you&apos;ve already
        opened still work — reconnect and try again for everything else.
      </p>
      <Link
        href="/"
        className="mt-8 inline-flex min-h-11 items-center rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground"
      >
        Go to home
      </Link>
    </main>
  )
}
