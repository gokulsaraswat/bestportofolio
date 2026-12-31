import { NextResponse } from 'next/server'
import { getFeatureToggles } from '@/lib/site-settings'

// GET /api/chat-status — whether the chat widget is visible. Uses the
// same toggle rule as POST /api/chat (chatBotEnabled on AND enableRag
// not off, fail closed) so the launcher never shows for a chat the
// API would reject with 403.
export async function GET() {
  const toggles = await getFeatureToggles()
  return NextResponse.json({ enabled: toggles?.chatEnabled === true })
}
