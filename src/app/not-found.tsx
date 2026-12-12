import type { Metadata } from 'next';
import Link from 'next/link';
import { PageShell } from '@/components/site/PageShell';
import { StatusPage } from '@/components/site/StatusPage';
import { buttonStyles } from '@/components/ui/button';

export const metadata: Metadata = { title: 'Page not found', robots: { index: false } };

export default function NotFound() {
  return (
    <PageShell narrow>
      <StatusPage
        code="404"
        title="This page does not exist"
        actions={
          <>
            <Link href="/" className={buttonStyles({ variant: 'primary', size: 'md' })}>Go to the home page</Link>
            <Link href="/app" className={buttonStyles({ variant: 'ghost', size: 'md' })}>Open your documents</Link>
          </>
        }
      >
        <p>The address may be mistyped, or the page may have moved. Your documents are not affected.</p>
      </StatusPage>
    </PageShell>
  );
}
