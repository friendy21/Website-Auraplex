import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Auraplex',
    short_name: 'Auraplex',
    description: 'Precision labelling and packaging machines, engineered in Malaysia.',
    id: '/',
    // '/' redirects to the visitor's own language.
    start_url: '/',
    display: 'standalone',
    background_color: '#181b20',
    theme_color: '#181b20',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
