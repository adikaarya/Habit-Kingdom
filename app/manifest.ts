import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Kerajaan Habit',
    short_name: 'Kerajaan Habit',
    description:
      'Pelacak kebiasaan pixel art bernuansa kerajaan Nusantara dengan Dewan Kerajaan berbasis AI.',
    start_url: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#F6EFE2',
    theme_color: '#5C3A21',
    lang: 'id',
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
