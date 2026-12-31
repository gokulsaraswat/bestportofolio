import { NextRequest, NextResponse } from 'next/server'
import { getFeatureToggles } from '@/lib/site-settings'
import { publicCacheHeaders } from '@/lib/cache-headers'

// GET /api/chat-status — whether the chat widget is visible. Uses the
// same toggle rule as POST /api/chat (chatBotEnabled on AND enableRag
// not off, fail closed) so the launcher never shows for a chat the
// API would reject with 403.
export async function GET(request: NextRequest) {
  const toggles = await getFeatureToggles()
  return NextResponse.json({ enabled: toggles?.chatEnabled === true }, { headers: publicCacheHeaders(request) })
}
