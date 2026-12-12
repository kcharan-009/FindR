import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque, Newsreader } from 'next/font/google';
import type { ReactNode } from 'react';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AuthProvider } from '@/lib/auth';
import { author, siteDescription, siteName, siteUrl, tagline } from '@/lib/site';
import './globals.css';

// Bricolage Grotesque carries the interface and headlines; Newsreader is for reading: answers and quotes.
const bricolage = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-bricolage', axes: ['opsz', 'wdth'], display: 'swap' });
const newsreader = Newsreader({ subsets: ['latin'], variable: '--font-newsreader', style: ['normal', 'italic'], display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: `${siteName}: ${tagline}`, template: `%s · ${siteName}` },
  description: siteDescription,
  applicationName: siteName,
  keywords: ['chat with PDF', 'document Q&A', 'PDF search', 'cited answers', 'retrieval augmented generation', 'private document assistant'],
  authors: [{ name: author.name }],
  creator: author.name,
  alternates: { canonical: '/' },
  openGraph: { title: `${siteName}: ${tagline}`, description: siteDescription, siteName, type: 'website', url: '/', locale: 'en_US' },
  twitter: { card: 'summary_large_image', title: `${siteName}: ${tagline}`, description: siteDescription },
  robots: { index: true, follow: true },
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = { themeColor: '#0a0e17', colorScheme: 'dark' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${bricolage.variable} ${newsreader.variable}`}>
      <body>
        <AuthProvider>
          <TooltipProvider>{children}</TooltipProvider>
        </AuthProvider>
        <Toaster />
      </body>
    </html>
  );
}
