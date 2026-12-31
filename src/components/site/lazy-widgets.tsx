'use client'

/**
 * Root-layout widgets, code-split so chat/music/shortcuts JS never blocks
 * first paint (LCP). They mount on every page (chat + music everywhere)
 * but load after the page itself.
 */

import dynamic from 'next/dynamic'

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
const BackToTop = dynamic(
  () => import('@/components/site/back-to-top').then(m => m.BackToTop),
  { ssr: false },
)

export function LazyWidgets() {
  return (
    <>
      <ChatBotWrapper />
      <MusicPlayer />
      <KeyboardShortcutsOverlay />
      <BackToTop />
      <Pwa />
      <VisitorSettings />
      <SiteSettingsApplier />
    </>
  )
}
