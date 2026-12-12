import type { Metadata } from 'next';
import type { ReactNode } from 'react';

// Private area: never indexed, never cached by search engines.
export const metadata: Metadata = {
  title: 'Your documents',
  robots: { index: false, follow: false, nocache: true },
};

export default function AppLayout({ children }: { children: ReactNode }) {
  return children;
}
