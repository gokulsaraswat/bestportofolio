import { ImageResponse } from 'next/og'

export const alt = 'Gokul Saraswat — Backend SDE, Java / Spring Boot'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

/** Social card: dark-main, soft-green accent, one idea (Ft standard). */
export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '72px',
          backgroundColor: '#101613',
          color: '#f2f5f3',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div
            style={{
              width: '16px',
              height: '16px',
              borderRadius: '999px',
              backgroundColor: '#7fd6a4',
            }}
          />
          <div style={{ fontSize: '30px', color: '#a7b5ad' }}>
            Java · Spring Boot · Distributed systems
          </div>
        </div>
        <div style={{ marginTop: '36px', fontSize: '92px', fontWeight: 700 }}>
          Gokul Saraswat
        </div>
        <div style={{ marginTop: '18px', fontSize: '46px', color: '#7fd6a4' }}>
          Backend SDE — Java / Spring Boot
        </div>
        <div style={{ marginTop: '28px', fontSize: '32px', color: '#c9d4cd' }}>
          APIs and services that stay up when traffic doesn&apos;t stay down.
        </div>
      </div>
    ),
    size,
  )
}
