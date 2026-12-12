import type { Metadata } from 'next';
import { PageShell } from '@/components/site/PageShell';
import { Prose } from '@/components/site/Prose';

export const metadata: Metadata = {
  title: 'Terms',
  description: 'The rules for using FINDR, and what to expect from its answers.',
  alternates: { canonical: '/terms' },
};

export default function TermsPage() {
  return (
    <PageShell narrow>
      <Prose title="Terms of use" updated="12 December 2026">
        <section>
          <h2>Using FINDR</h2>
          <p>FINDR lets you upload PDFs you have the right to use and ask questions about them. Do not upload anything unlawful, anything you have no right to share, or files meant to attack the service. Accounts that abuse the service may be limited or removed.</p>
        </section>
        <section>
          <h2>Answers can be wrong</h2>
          <p>FINDR shows a statement only when its quote is found word for word on a page of your document. That proves the quote exists. It does not prove the statement follows from it. Check the quote and page before you rely on an answer, especially for legal, medical or financial decisions.</p>
        </section>
        <section>
          <h2>Your documents</h2>
          <p>You keep all rights to your documents. You allow FINDR to store and process them only to provide the service to you, including sending short passages to a language model provider as described in the privacy page.</p>
        </section>
        <section>
          <h2>Limits</h2>
          <p>There are limits on file size, pages, documents per account and requests per minute. Scanned PDFs without text are not supported.</p>
        </section>
        <section>
          <h2>No warranty</h2>
          <p>This is a demonstration project, provided as is. Service can change, pause or stop without notice, and data may be lost. Keep your own copy of every document you upload.</p>
        </section>
      </Prose>
    </PageShell>
  );
}
