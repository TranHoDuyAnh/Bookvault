import type { MetadataRoute } from 'next';
import { APP_NAME } from '@/config/brand';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_NAME,
    short_name: APP_NAME,
    description: 'Trung tâm cuộc sống cá nhân: việc đến hạn, thói quen, sách đang đọc và ngày quan trọng.',
    start_url: '/app/today',
    scope: '/',
    display: 'standalone',
    background_color: '#f4f6fa',
    theme_color: '#f4f6fa',
    icons: [
      {
        src: '/icon.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/brand/homebase-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/brand/homebase-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/apple-icon.png',
        sizes: '180x180',
        type: 'image/png',
      },
    ],
  };
}
