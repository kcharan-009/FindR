import Link from 'next/link';
import type { ReactNode } from 'react';
import { Logo } from '@/components/brand/Logo';
import { buttonStyles } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { SiteFooter } from './SiteFooter';

/** Plain page frame for pages outside the app: header, content, footer. */
export function PageShell({ children, narrow = false }: { children: ReactNode; narrow?: boolean }) {
  return (
    <div className="flex min-h-screen flex-col bg-ink text-bone">
      <header className="border-b border-line px-5 py-4 sm:px-8">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <Link href="/" aria-label="FINDR home"><Logo /></Link>
          <Link href="/login" className={buttonStyles({ variant: 'ghost', size: 'md' })}>Sign in</Link>
        </div>
      </header>
      <main id="main" className={cn('mx-auto w-full flex-1 px-5 py-16 sm:px-8', narrow ? 'max-w-3xl' : 'max-w-7xl')}>{children}</main>
      <SiteFooter />
    </div>
  );
}
