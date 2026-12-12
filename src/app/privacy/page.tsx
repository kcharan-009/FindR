import type { Metadata } from 'next';
import { PageShell } from '@/components/site/PageShell';
import { Prose } from '@/components/site/Prose';

export const metadata: Metadata = {
  title: 'Privacy',
  description: 'What FINDR stores, who can see it, what is sent to the language model, and how to delete everything.',
  alternates: { canonical: '/privacy' },
};

export default function PrivacyPage() {
  return (
    <PageShell narrow>
      <Prose title="Privacy" updated="12 December 2026">
        <section>
          <h2>What FINDR stores</h2>
          <ul>
            <li>Your email address and a hashed password, held by the sign-in provider (Supabase).</li>
            <li>The PDFs you upload, in a private file store, and the text extracted from them with its page numbers.</li>
            <li>Numeric fingerprints (embeddings) of that text, used to find relevant passages.</li>
            <li>Your questions and the answers, with their sources.</li>
          </ul>
        </section>
        <section>
          <h2>Who can see it</h2>
          <p>Only you. Every request is checked against your account, and each stored item is tied to its owner. A file can be opened only through a link that lasts one minute and is issued after that check. The operator of this service can technically reach the database, as with any hosted service, and does not read user documents.</p>
        </section>
        <section>
          <h2>What is sent to the language model</h2>
          <p>To write an answer, FINDR sends your question, the previous question in the conversation, and up to six short matching passages from your documents to a language model provider. It does not send whole documents, file names, document titles, your email address or your user ID. The provider receives that text and keeps it under its own terms. Some free plans may use prompts to improve their products, so do not upload documents you are not willing to share on those terms.</p>
          <p>Embeddings are computed on the FINDR server and are not sent to anyone.</p>
        </section>
        <section>
          <h2>Cookies and tracking</h2>
          <p>FINDR sets no advertising or analytics cookies and loads no third-party trackers. Your sign-in session is kept in your browser&apos;s local storage so you stay signed in.</p>
        </section>
        <section>
          <h2>Deleting your data</h2>
          <p>You can delete one document, one conversation, or your whole account from inside the app. Account deletion removes your files, extracted text, embeddings, conversations and sign-in account. Backups held by the hosting providers, and logs held by the language model provider, are outside FINDR&apos;s control.</p>
        </section>
        <section>
          <h2>Logs</h2>
          <p>Server logs record the kind of an error and a short message. They never contain your questions, document text or file contents.</p>
        </section>
        <section>
          <h2>This is a demonstration</h2>
          <p>FINDR was built as a portfolio project. It is provided as is, without a service guarantee, and should not be used for confidential or regulated documents.</p>
        </section>
      </Prose>
    </PageShell>
  );
}
