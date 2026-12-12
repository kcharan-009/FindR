import type { MetadataRoute } from 'next';
import { siteDescription, siteName, tagline } from '@/lib/site';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${siteName}: ${tagline}`,
    short_name: siteName,
    description: siteDescription,
    start_url: '/app',
    display: 'standalone',
    background_color: '#0a0e17',
    theme_color: '#0a0e17',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  };
}
