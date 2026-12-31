import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Gokul Saraswat — Backend SDE',
    short_name: 'Gokul Saraswat',
    description:
      'Backend SDE — Java / Spring Boot. APIs and services that stay up when traffic doesn\'t stay down.',
    start_url: '/',
    display: 'standalone',
    background_color: '#101613',
    theme_color: '#101613',
    orientation: 'portrait-primary',
    categories: ['portfolio', 'developer', 'technology'],
    icons: [
      {
        src: '/logo.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any',
      },
    ],
  }
}
