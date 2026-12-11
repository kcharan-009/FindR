'use client';

import { AnimatePresence } from 'motion/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { ChatPanel } from '@/components/ChatPanel';
import { DocumentsPanel } from '@/components/DocumentsPanel';
import { Logo } from '@/components/Logo';
import { SourceViewer } from '@/components/SourceViewer';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import type { DocumentSummary, Source } from '@/shared/api';

export default function WorkspacePage() {
  const router = useRouter();
  const { session, ready } = useAuth();
  const [docs, setDocs] = useState<DocumentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [source, setSource] = useState<Source | null>(null);
  const [tab, setTab] = useState<'documents' | 'chat'>('documents');

  useEffect(() => {
    if (ready && !session) router.replace('/login');
  }, [ready, session, router]);

  const refresh = useCallback(async () => {
    try {
      setDocs((await api<{ items: DocumentSummary[] }>('/documents')).items);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (session) void refresh().catch(() => {}); }, [session, refresh]);

  // Keep checking while anything is still being processed.
  const working = docs.some((d) => d.pendingVersion && (d.pendingVersion.status === 'queued' || d.pendingVersion.status === 'processing'));
  useEffect(() => {
    if (!working) return;
    const timer = setInterval(() => void refresh().catch(() => {}), 2000);
    return () => clearInterval(timer);
  }, [working, refresh]);

  if (!ready || !session) return <main className="grid min-h-screen place-items-center text-paper/60">Loading…</main>;

  return (
    <div className="flex h-screen flex-col">
      <header className="flex items-center justify-between border-b border-paper/10 px-5 py-3">
        <Logo href="/app" />
        <div className="flex items-center gap-4 text-sm">
          <span className="hidden text-paper/60 sm:inline">{session.user.email}</span>
          <button onClick={() => void supabase().auth.signOut().then(() => router.replace('/'))} className="rounded-md border border-paper/20 px-3 py-1.5 hover:border-highlight">Sign out</button>
        </div>
      </header>
      <div className="flex border-b border-paper/10 lg:hidden">
        {(['documents', 'chat'] as const).map((name) => (
          <button key={name} onClick={() => setTab(name)}
            className={`flex-1 py-2.5 text-sm capitalize ${tab === name ? 'border-b-2 border-highlight text-highlight' : 'text-paper/60'}`}>{name}</button>
        ))}
      </div>
      <main className="grid min-h-0 flex-1 gap-6 p-5 lg:grid-cols-[380px_1fr]">
        <div className={`min-h-0 overflow-auto ${tab === 'documents' ? '' : 'hidden lg:block'}`}>
          <DocumentsPanel docs={docs} loading={loading} onChange={() => void refresh().catch(() => {})} />
        </div>
        <div className={`min-h-0 ${tab === 'chat' ? '' : 'hidden lg:block'}`}>
          <ChatPanel docs={docs} onOpenSource={setSource} />
        </div>
      </main>
      <AnimatePresence>{source && <SourceViewer key={`${source.documentId}-${source.marker}-${source.pageNumber}`} source={source} onClose={() => setSource(null)} />}</AnimatePresence>
    </div>
  );
}
