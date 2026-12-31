import { ImageResponse } from 'next/og'

/**
 * PWA / home-screen PNG icons, generated (no binary assets in git).
 * Allowlist only: unknown names 404 instead of rendering arbitrary sizes.
 */
const ICONS: Record<string, { size: number; maskable?: boolean }> = {
  'icon-192.png': { size: 192 },
  'icon-512.png': { size: 512 },
  'maskable-512.png': { size: 512, maskable: true },
  'apple-touch-icon.png': { size: 180 },
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ name: string }> },
) {
  const { name } = await params
  // hasOwn: /icons/constructor would otherwise resolve to Object's
  // constructor function and render with size=undefined (500).
  const icon = Object.hasOwn(ICONS, name) ? ICONS[name] : undefined
  if (!icon) return new Response('Not found', { status: 404 })
  const { size, maskable } = icon
  // Maskable safe zone is the centre 80% circle: shrink the mark inside it.
  const mark = Math.round(size * (maskable ? 0.52 : 0.68))
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#101613',
        }}
      >
        <div
          style={{
            width: mark,
            height: mark,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: Math.round(mark * 0.24),
            border: `${Math.max(4, Math.round(size * 0.02))}px solid #7fd6a4`,
            color: '#f2f5f3',
            fontFamily: 'sans-serif',
            fontSize: Math.round(mark * 0.58),
            fontWeight: 800,
          }}
        >
          G
          <span style={{ color: '#7fd6a4' }}>.</span>
        </div>
      </div>
    ),
    {
      width: size,
      height: size,
      headers: { 'Cache-Control': 'public, max-age=31536000, immutable' },
    },
  )
}
