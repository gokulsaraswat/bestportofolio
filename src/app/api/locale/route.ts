import { NextRequest } from 'next/server'
import { defaultLanguageForCountry } from '@/lib/i18n'

/** IP country (Vercel/Cloudflare edge headers) -> first-visit language. */
export async function GET(request: NextRequest) {
  const country =
    request.headers.get('x-vercel-ip-country') ||
    request.headers.get('cf-ipcountry') ||
    ''
  return Response.json(
    { country: country.toUpperCase() || null, language: defaultLanguageForCountry(country) },
    { headers: { 'Cache-Control': 'private, no-store' } },
  )
}
