import { getSiteSettings } from '@/lib/site-settings'

/**
 * Uploaded resume PDF (admin Settings > Profile > Upload PDF).
 * Stored as a capped data: URL in the non-public resumeData setting
 * so the public settings payload stays light; served here as a real
 * PDF. resumeUrl points at /api/resume after an upload; a Drive /
 * hosted link in resumeUrl works exactly as before.
 */
export async function GET() {
  const settings = await getSiteSettings()
  const data = typeof settings.resumeData === 'string' ? settings.resumeData : ''
  const match = /^data:application\/pdf;base64,([A-Za-z0-9+/=]+)$/.exec(data)
  if (!match) return Response.json({ error: 'No uploaded resume' }, { status: 404 })
  const bytes = Buffer.from(match[1], 'base64')
  if (bytes.length === 0 || bytes.length > 700_000) {
    return Response.json({ error: 'Uploaded resume is invalid' }, { status: 404 })
  }
  return new Response(bytes, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'inline; filename="Gokul_Saraswat_Resume.pdf"',
      'Cache-Control': 'public, max-age=3600',
    },
  })
}
