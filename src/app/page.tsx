import type { Metadata } from 'next';
import { Landing } from '@/components/Landing';
import { SiteFooter } from '@/components/site/SiteFooter';
import { author, siteDescription, siteName, siteUrl } from '@/lib/site';

export const metadata: Metadata = { alternates: { canonical: '/' } };

const structuredData = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: siteName,
  url: siteUrl,
  description: siteDescription,
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Any',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  author: { '@type': 'Person', name: author.name },
};

export default function HomePage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, '\\u003c') }} />
      <Landing footer={<SiteFooter />} />
    </>
  );
}
