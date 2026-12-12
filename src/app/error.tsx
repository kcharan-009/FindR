'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { StatusPage } from '@/components/site/StatusPage';
import { buttonStyles } from '@/components/ui/button';

/** Shown when a page fails while it is running. The error text is never shown, only a reference code. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // Name and reference only: the message could contain document text.
    console.error('Page error', error.name, error.digest ?? '');
  }, [error]);

  return (
    <main id="main" className="mx-auto w-full max-w-3xl bg-ink px-5 py-16 text-bone sm:px-8">
      <StatusPage
        code="500"
        title="Something went wrong"
        actions={
          <>
            <button type="button" onClick={reset} className={buttonStyles({ variant: 'primary', size: 'md' })}>Try again</button>
            <Link href="/" className={buttonStyles({ variant: 'ghost', size: 'md' })}>Go to the home page</Link>
          </>
        }
      >
        <p>This page could not be shown. Your documents are safe. Try again, and if it keeps happening, reload the page.</p>
        {error.digest && <p className="mt-3 text-sm text-stone">Reference: <code className="text-silver">{error.digest}</code></p>}
      </StatusPage>
    </main>
  );
}
