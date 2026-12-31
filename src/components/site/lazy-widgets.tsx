'use client'

/**
 * Root-layout widgets, code-split so chat/music/shortcuts JS never blocks
 * first paint (LCP). They mount on every page (chat + music everywhere)
 * but load after the page itself.
 */

import dynamic from 'next/dynamic'
import { useAppSettings } from '@/hooks/use-app-settings'

const ChatBotWrapper = dynamic(
  () => import('@/components/site/chat-bot-wrapper').then(m => m.ChatBotWrapper),
  { ssr: false },
)
const MusicPlayer = dynamic(
  () => import('@/components/site/music-player').then(m => m.MusicPlayer),
  { ssr: false },
)
const KeyboardShortcutsOverlay = dynamic(
  () =>
    import('@/components/site/keyboard-shortcuts-overlay').then(
      m => m.KeyboardShortcutsOverlay,
    ),
  { ssr: false },
)
const VisitorSettings = dynamic(
  () => import('@/components/site/visitor-settings').then(m => m.VisitorSettings),
  { ssr: false },
)
const SiteSettingsApplier = dynamic(
  () => import('@/components/site/visitor-settings').then(m => m.SiteSettingsApplier),
  { ssr: false },
)
const Pwa = dynamic(
  () => import('@/components/site/pwa').then(m => m.Pwa),
  { ssr: false },
)
const Particles = dynamic(
  () => import('@/components/site/site-effects').then(m => m.Particles),
  { ssr: false },
)
const CustomCursor = dynamic(
  () => import('@/components/site/site-effects').then(m => m.CustomCursor),
  { ssr: false },
)
const ProgressSync = dynamic(
  () => import('@/components/site/progress-sync').then(m => m.ProgressSync),
  { ssr: false },
)
const BackToTop = dynamic(
  () => import('@/components/site/back-to-top').then(m => m.BackToTop),
  { ssr: false },
)

export function LazyWidgets() {
  const settings = useAppSettings()
  return (
    <>
      <ChatBotWrapper />
      <MusicPlayer />
      {settings.enableKeyboardShortcuts !== false && <KeyboardShortcutsOverlay />}
      {settings.showBackToTop !== false && <BackToTop />}
      <Pwa />
      <VisitorSettings />
      <SiteSettingsApplier />
      <Particles />
      <CustomCursor />
      <ProgressSync />
    </>
  )
}
