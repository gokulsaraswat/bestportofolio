import type { Metadata } from 'next'
import { FullScreenState } from '@/components/site/full-screen-state'

export const metadata: Metadata = {
  title: 'Offline',
  robots: { index: false, follow: false },
}

/** Served by the service worker when a navigation fails with no cache. */
export default function OfflinePage() {
  return (
    <FullScreenState
      kind="offline"
      heading="You're offline"
      message="This page isn't saved on your device yet. Pages you've already opened still work — reconnect and try again for everything else."
    />
  )
}
