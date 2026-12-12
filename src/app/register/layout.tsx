import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = { title: 'Create your account', description: 'Create a free account and start asking questions about your PDFs.', alternates: { canonical: '/register' } };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
