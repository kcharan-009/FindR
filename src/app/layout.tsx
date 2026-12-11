import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque, Newsreader } from 'next/font/google';
import type { ReactNode } from 'react';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AuthProvider } from '@/lib/auth';
import './globals.css';

// Bricolage Grotesque carries the interface and headlines; Newsreader is for reading: answers and quotes.
const bricolage = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-bricolage', axes: ['opsz', 'wdth'], display: 'swap' });
const newsreader = Newsreader({ subsets: ['latin'], variable: '--font-newsreader', style: ['normal', 'italic'], display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'FINDR: Find what matters', template: '%s · FINDR' },
  description: 'Your documents. Searchable, understandable, verifiable. Ask questions in plain language and verify every answer against its source.',
  applicationName: 'FINDR',
  openGraph: { title: 'FINDR: Find what matters', description: 'Your documents. Searchable, understandable, verifiable.', siteName: 'FINDR', type: 'website' },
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
