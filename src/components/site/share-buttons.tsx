'use client'

import { useAppSettings } from '@/hooks/use-app-settings'

import { useState, useCallback, useEffect, useRef } from 'react'
import { Twitter, Linkedin, Facebook, Link2, Check, Share2, Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'

function ShareButtonsInner({ showShare, printLabel, shareLabel = 'Share:' }: { showShare: boolean; printLabel: string | null; shareLabel?: string }) {
  const [copied, setCopied] = useState(false)
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  // navigator.share exists only on the client: reading it during render
  // made the first client render differ from the server HTML (hydration
  // mismatch + layout shift). Reveal the button after mount instead.
  const [nativeShareAvailable, setNativeShareAvailable] = useState(false)
  useEffect(() => {
    setNativeShareAvailable(typeof navigator !== 'undefined' && !!navigator.share)
    return () => {
      if (copiedTimer.current) clearTimeout(copiedTimer.current)
    }
  }, [])
  const markCopied = useCallback(() => {
    setCopied(true)
    if (copiedTimer.current) clearTimeout(copiedTimer.current)
    copiedTimer.current = setTimeout(() => setCopied(false), 2000)
  }, [])

  const getUrl = useCallback(() => {
    if (typeof window !== 'undefined') {
      return window.location.href
    }
    return ''
  }, [])

  const getTitle = useCallback(() => {
    if (typeof document !== 'undefined') {
      return document.title || ''
    }
    return ''
  }, [])

  const handleTwitter = useCallback(() => {
    const url = encodeURIComponent(getUrl())
    const text = encodeURIComponent(getTitle())
    window.open(
      `https://twitter.com/intent/tweet?url=${url}&text=${text}`,
      '_blank',
      'noopener,noreferrer,width=600,height=400'
    )
  }, [getUrl, getTitle])

  const handleLinkedIn = useCallback(() => {
    const url = encodeURIComponent(getUrl())
    window.open(
      `https://www.linkedin.com/sharing/share-offsite/?url=${url}`,
      '_blank',
      'noopener,noreferrer,width=600,height=400'
    )
  }, [getUrl])

  const handleFacebook = useCallback(() => {
    const url = encodeURIComponent(getUrl())
    window.open(
      `https://www.facebook.com/sharer/sharer.php?u=${url}`,
      '_blank',
      'noopener,noreferrer,width=600,height=400'
    )
  }, [getUrl])

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(getUrl())
      markCopied()
    } catch {
      // Legacy fallback; execCommand can throw where it is removed, and
      // the textarea must not be left in the DOM either way.
      const textarea = document.createElement('textarea')
      textarea.value = getUrl()
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      try {
        textarea.select()
        if (document.execCommand('copy')) markCopied()
      } catch {
        // Copy unavailable: the address bar still has the link.
      } finally {
        textarea.remove()
      }
    }
  }, [getUrl, markCopied])

  const handleNativeShare = useCallback(async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: getTitle(),
          url: getUrl(),
        })
      } catch {
        // User cancelled — no action needed
      }
    }
  }, [getUrl, getTitle])


  return (
    <div className="flex items-center gap-2 flex-wrap print:hidden">
      {showShare && <span className="text-sm text-muted-foreground mr-1">{shareLabel}</span>}
      <span role="status" className="sr-only">{copied ? 'Link copied' : ''}</span>
      {showShare && (<>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="outline"
            size="icon"
            className="h-11 w-11 sm:h-8 sm:w-8"
            onClick={handleTwitter}
            aria-label="Share on X (Twitter)"
          >
            <Twitter className="h-3.5 w-3.5" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Share on X</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="outline"
            size="icon"
            className="h-11 w-11 sm:h-8 sm:w-8"
            onClick={handleLinkedIn}
            aria-label="Share on LinkedIn"
          >
            <Linkedin className="h-3.5 w-3.5" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Share on LinkedIn</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="outline"
            size="icon"
            className="h-11 w-11 sm:h-8 sm:w-8"
            onClick={handleFacebook}
            aria-label="Share on Facebook"
          >
            <Facebook className="h-3.5 w-3.5" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Share on Facebook</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="outline"
            size="icon"
            className="h-11 w-11 sm:h-8 sm:w-8"
            onClick={handleCopy}
            aria-label="Copy link"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-green-500" />
            ) : (
              <Link2 className="h-3.5 w-3.5" />
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent>{copied ? 'Copied!' : 'Copy link'}</TooltipContent>
      </Tooltip>
      {nativeShareAvailable && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="default"
              size="sm"
              className="h-11 gap-1.5 sm:h-8"
              onClick={handleNativeShare}
              aria-label="Share via device"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Share</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>Share via device</TooltipContent>
        </Tooltip>
      )}
      </>)}
      {printLabel && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className="h-11 gap-1.5 sm:h-8"
              onClick={() => window.print()}
              aria-label={printLabel}
            >
              <Printer className="h-3.5 w-3.5" />
              <span>{printLabel}</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>{printLabel} — clean layout, no nav or widgets</TooltipContent>
        </Tooltip>
      )}
    </div>
  )
}

/**
 * Admin toggles: Settings > Content (showShareButtons) and
 * enablePrintView + printLabel. Each hides only itself — turning
 * share off keeps Print / PDF, and vice versa.
 */
export function ShareButtons() {
  const settings = useAppSettings()
  const showShare = settings.showShareButtons !== false
  const printLabel =
    settings.enablePrintView === false
      ? null
      : typeof settings.printLabel === 'string' && settings.printLabel.trim()
        ? settings.printLabel.trim()
        : 'Print / PDF'
  if (!showShare && !printLabel) return null
  return <ShareButtonsInner showShare={showShare} printLabel={printLabel} shareLabel={typeof settings.shareLabel === 'string' && settings.shareLabel.trim() ? settings.shareLabel : 'Share:'} />
}
