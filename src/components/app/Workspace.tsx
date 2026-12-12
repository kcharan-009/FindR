'use client';

import { AnimatePresence, motion } from 'motion/react';
import { Menu } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Library } from '@/components/app/Library';
import { Research } from '@/components/app/Research';
import { Sidebar, type View } from '@/components/app/Sidebar';
import { SourceInspector } from '@/components/app/SourceInspector';
import { LogoMark } from '@/components/brand/Logo';
import { Button } from '@/components/ui/button';
import { Dialog, DialogTrigger, Sheet } from '@/components/ui/dialog';
import { api } from '@/lib/api';
import { useMedia } from '@/lib/use-media';
import type { Conversation, DocumentSummary, Source } from '@/shared/api';

interface Opened { source: Source; claim: string | null }

export function Workspace({ email, onSignOut, onDeleteAccount, authed }: { email: string; onSignOut: () => void; onDeleteAccount: () => Promise<void>; authed: boolean }) {
  const wide = useMedia('(min-width: 1280px)');
  const desktop = useMedia('(min-width: 1024px)');
  const [docs, setDocs] = useState<DocumentSummary[]>([]);
  const [docsLoading, setDocsLoading] = useState(true);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [view, setView] = useState<View>('research');
  const [opened, setOpened] = useState<Opened | null>(null);
  const [menu, setMenu] = useState(false);
  const [scope, setScope] = useState<string[] | null>(null);


  const refreshDocs = useCallback(async () => {
    try { setDocs((await api<{ items: DocumentSummary[] }>('/documents')).items); } finally { setDocsLoading(false); }
  }, []);
  const refreshChats = useCallback(async () => {
    setConversations((await api<{ items: Conversation[] }>('/conversations')).items);
  }, []);

  useEffect(() => {
    if (!authed) return;
    void refreshDocs().catch(() => {});
    void refreshChats().catch(() => {});
  }, [authed, refreshDocs, refreshChats]);

  const working = docs.some((d) => d.pendingVersion && (d.pendingVersion.status === 'queued' || d.pendingVersion.status === 'processing'));
  useEffect(() => {
    if (!working) return;
    const t = setInterval(() => void refreshDocs().catch(() => {}), 2000);
    return () => clearInterval(t);
  }, [working, refreshDocs]);

  // Drop documents from the scope when they are deleted or no longer ready.
  useEffect(() => {
    if (!scope || docsLoading) return;
    const usable = scope.filter((id) => docs.some((d) => d.id === id && d.currentVersion));
    if (usable.length !== scope.length) setScope(usable.length > 0 ? usable : null);
  }, [docs, docsLoading, scope]);

  // A deleted document must never stay open in the inspector.
  useEffect(() => {
    if (opened && !docsLoading && !docs.some((d) => d.id === opened.source.documentId)) setOpened(null);
  }, [docs, docsLoading, opened]);

  const go = (v: View) => { setView(v); setMenu(false); };
  const sidebar = (
    <Sidebar
      view={view}
      email={email}
      conversations={conversations}
      activeId={activeId}
      docCount={docs.length}
      onView={go}
      onNewChat={() => { setActiveId(null); setOpened(null); go('research'); }}
      onOpenChat={(id) => { setActiveId(id); setOpened(null); go('research'); }}
      onSignOut={onSignOut}
      onDeleteAccount={onDeleteAccount}
    />
  );

  return (
    <div className="flex h-svh bg-ink">
      {desktop && <aside className="w-64 shrink-0 border-r border-line">{sidebar}</aside>}

      <div className="flex min-w-0 flex-1 flex-col">
        {!desktop && (
          <div className="flex h-14 shrink-0 items-center gap-3 border-b border-line px-3">
            <Dialog open={menu} onOpenChange={setMenu}>
              <DialogTrigger asChild><Button variant="ghost" size="icon" aria-label="Open navigation"><Menu className="size-5" /></Button></DialogTrigger>
              <Sheet title="Navigation" side="left" hideTitle className="w-[min(85vw,18rem)]">{sidebar}</Sheet>
            </Dialog>
            <LogoMark size={22} />
            <span className="text-sm font-medium text-silver">{view === 'research' ? 'Research' : 'Library'}</span>
          </div>
        )}

        <div className="flex min-h-0 flex-1">
          <main className="min-w-0 flex-1">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={view} className="h-full" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}>
                {view === 'research' ? (
                  <Research
                    docs={docs}
                    docsLoading={docsLoading}
                    activeId={activeId}
                    activeMarker={opened?.source.marker ?? null}
                    onActiveChange={setActiveId}
                    onConversationsChanged={() => void refreshChats().catch(() => {})}
                    onOpenSource={(source, claim) => setOpened({ source, claim })}
                    onGoLibrary={() => go('library')}
                    scope={scope}
                    onScopeChange={setScope}
                  />
                ) : (
                  <Library
                    docs={docs}
                    loading={docsLoading}
                    onChange={() => void refreshDocs().catch(() => {})}
                    onAsk={(id) => { setScope([id]); setActiveId(null); setOpened(null); go('research'); }}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </main>

          {wide && view === 'research' && (
            <AnimatePresence initial={false}>
              {opened && (
                <motion.aside key="inspector" initial={{ width: 0, opacity: 0 }} animate={{ width: 460, opacity: 1 }} exit={{ width: 0, opacity: 0 }} transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }} className="shrink-0 overflow-hidden border-l border-line bg-surface">
                  <div className="h-full w-[460px]"><SourceInspector source={opened.source} claim={opened.claim} onClose={() => setOpened(null)} /></div>
                </motion.aside>
              )}
            </AnimatePresence>
          )}
        </div>
      </div>

      {!wide && (
        <Dialog open={opened !== null && view === 'research'} onOpenChange={(o) => !o && setOpened(null)}>
          {opened && <Sheet title={`Source ${opened.source.marker}`} side="right" hideTitle className="w-[min(100vw,30rem)]"><SourceInspector source={opened.source} claim={opened.claim} onClose={() => setOpened(null)} /></Sheet>}
        </Dialog>
      )}
    </div>
  );
}
