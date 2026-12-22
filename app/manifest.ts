import type { MetadataRoute } from 'next';
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'DEKA · Our little universe',
    short_name: 'DEKA',
    description: 'A diary for two, one page at a time.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#17162f',
    theme_color: '#191a37',
    icons: [192, 512].map((n) => ({
      src: '/deka-' + n + '.png',
      sizes: n + 'x' + n,
      type: 'image/png',
    })),
  };
}
