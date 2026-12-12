import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/site';

// Only public pages. The signed-in app is never listed.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${siteUrl}/`, changeFrequency: 'monthly', priority: 1 },
    { url: `${siteUrl}/register`, changeFrequency: 'yearly', priority: 0.6 },
    { url: `${siteUrl}/login`, changeFrequency: 'yearly', priority: 0.4 },
    { url: `${siteUrl}/privacy`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${siteUrl}/terms`, changeFrequency: 'yearly', priority: 0.3 },
  ];
}
