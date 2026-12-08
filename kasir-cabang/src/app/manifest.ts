import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/kasir',
    name: 'Kasir Kios Pomade',
    short_name: 'Kasir Pomade',
    description: 'Kasir, stok, dan laporan laba untuk cabang Aceh dan Jakarta',
    start_url: '/kasir',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    background_color: '#ffffff',
    theme_color: '#c8102e',
    lang: 'id',
    categories: ['business', 'finance', 'productivity'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Kasir', url: '/kasir', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
      { name: 'Transfer stok', url: '/transfer', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
    ],
  }
}
