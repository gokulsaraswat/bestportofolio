'use client'

import { useEffect } from 'react'
import { FullScreenState } from '@/components/site/full-screen-state'

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('Page error:', error)
  }, [error])
  return (
    <FullScreenState
      kind="error"
      heading="Something went wrong"
      message="This page hit an unexpected error. Try again, or head back home — your saved pages are safe."
      onRetry={reset}
    />
  )
}
