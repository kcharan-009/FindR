'use client';

import { AnimatePresence, motion } from 'motion/react';
import { Fragment, useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { api, ApiClientError, ask, type Stage } from '@/lib/api';
import type { Conversation, ConversationDetail, DocumentSummary, Message, Source } from '@/shared/api';

const STAGES: Record<Stage, string> = {
  searching: 'Searching your documents…',
  writing: 'Reading the best passages…',
  checking: 'Checking every quote against the page…',
};

function Answer({ message, onOpen }: { message: Message; onOpen: (source: Source) => void }) {
  const byMarker = new Map(message.citations.map((c) => [c.marker, c]));
  if (message.status === 'redacted')
    return <p className="rounded-2xl border border-paper/10 px-5 py-4 italic text-paper/50">{message.content}</p>;
  const none = message.status === 'insufficient';
  return (
    <div className={`rounded-2xl px-5 py-4 ${none ? 'border border-dashed border-teal/50 text-paper/90' : 'bg-paper text-ink'}`}>
      {none && <p className="mb-1 text-xs uppercase tracking-widest text-teal">No answer in your documents</p>}
      <div className={`whitespace-pre-wrap text-[17px] leading-relaxed ${none ? '' : 'font-display'}`}>
        {message.content.split(/(\[\d+\])/).map((part, i) => {
          const match = /^\[(\d+)\]$/.exec(part);
          const source = match ? byMarker.get(Number(match[1])) : undefined;
          return source ? (
            <button key={i} onClick={() => onOpen(source)} title={`${source.documentTitle}, page ${source.pageNumber}`}
              className="mx-0.5 inline-flex size-6 -translate-y-0.5 items-center justify-center rounded-full bg-highlight text-xs font-semibold text-ink transition hover:scale-110">
              {source.marker}
            </button>
          ) : <Fragment key={i}>{part}</Fragment>;
        })}
      </div>
      {message.citations.length > 0 && (
        <ul className="mt-4 flex flex-col gap-2 border-t border-ink/15 pt-3">
          {message.citations.map((c) => (
            <li key={c.marker}>
              <button onClick={() => onOpen(c)} className="group w-full text-left text-sm">
                <span className="font-semibold">[{c.marker}] {c.documentTitle}</span>
                <span className="text-ink/60"> · version {c.versionNumber} · page {c.pageNumber}</span>
                <span className="mt-1 block border-l-4 border-highlight pl-3 text-ink/80 group-hover:bg-highlight/20">“{c.quote}”</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {message.droppedClaims > 0 && (
        <p className="mt-3 text-sm text-ink/60">
          {message.droppedClaims} statement{message.droppedClaims > 1 ? 's' : ''} could not be matched to the document and {message.droppedClaims > 1 ? 'were' : 'was'} left out.
        </p>
      )}
    </div>
  );
}

export function ChatPanel({ docs, onOpenSource }: { docs: DocumentSummary[]; onOpenSource: (source: Source) => void }) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [active, setActive] = useState<ConversationDetail | null>(null);
  const [question, setQuestion] = useState('');
  const [stage, setStage] = useState<Stage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const ready = docs.some((d) => d.currentVersion);

  const refreshList = useCallback(async () => {
    setConversations((await api<{ items: Conversation[] }>('/conversations')).items);
  }, []);
  useEffect(() => { void refreshList().catch(() => {}); }, [refreshList]);
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [active?.messages.length, stage]);

  async function open(id: string) {
    setError(null);
    setActive(await api<ConversationDetail>(`/conversations/${id}`));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const text = question.trim();
    if (!text || stage) return;
    setError(null);
    setQuestion('');
    setStage('searching');
    try {
      let conversation = active;
      if (!conversation) {
        const created = await api<Conversation>('/conversations', { method: 'POST', body: { title: text.slice(0, 60) } });
        conversation = { ...created, messages: [] };
      }
      const asked: Message = { id: `pending-${Date.now()}`, role: 'user', content: text, status: 'complete', droppedClaims: 0, citations: [], createdAt: new Date().toISOString() };
      setActive({ ...conversation, messages: [...conversation.messages, asked] });
      const answer = await ask(conversation.id, text, setStage);
      setActive((current) => current && { ...current, messages: [...current.messages, answer] });
      void refreshList();
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : 'Something went wrong');
    } finally {
      setStage(null);
    }
  }

  return (
    <section className="flex h-full min-h-0 flex-col" aria-label="Chat">
      <div className="mb-4 flex items-center gap-3">
        <select aria-label="Conversation" value={active?.id ?? ''} onChange={(e) => (e.target.value ? void open(e.target.value) : setActive(null))}
          className="min-w-0 flex-1 truncate rounded-lg border border-paper/20 bg-ink-soft px-3 py-2 text-sm">
          <option value="">New conversation</option>
          {conversations.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
        <button onClick={() => { setActive(null); setError(null); }} className="rounded-lg border border-paper/20 px-3 py-2 text-sm hover:border-highlight">New</button>
        {active && (
          <button onClick={async () => { await api(`/conversations/${active.id}`, { method: 'DELETE' }); setActive(null); void refreshList(); }}
            className="rounded-lg px-3 py-2 text-sm text-paper/60 hover:text-coral">Delete chat</button>
        )}
      </div>

      <div className="flex-1 space-y-5 overflow-auto pr-1">
        {!active?.messages.length && (
          <div className="mx-auto mt-16 max-w-md text-center">
            <p className="font-display text-3xl">{ready ? 'Ask anything about your documents.' : 'Upload a PDF to begin.'}</p>
            <p className="mt-3 text-paper/60">
              {ready ? 'Every answer comes with the page and the exact words it relies on.' : 'Once it finishes reading, you can ask questions here.'}
            </p>
          </div>
        )}
        <AnimatePresence initial={false}>
          {active?.messages.map((m) => (
            <motion.div key={m.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className={m.role === 'user' ? 'flex justify-end' : ''}>
              {m.role === 'user'
                ? <p className="max-w-[85%] rounded-2xl bg-ink-soft px-4 py-3 text-paper">{m.content}</p>
                : <Answer message={m} onOpen={onOpenSource} />}
            </motion.div>
          ))}
        </AnimatePresence>
        {stage && (
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-2 text-sm text-highlight" role="status">
            <span className="size-2 animate-pulse rounded-full bg-highlight" />{STAGES[stage]}
          </motion.p>
        )}
        {error && <p role="alert" className="rounded-lg border border-coral/40 bg-coral/10 p-3 text-sm text-coral">{error}</p>}
        <div ref={bottom} />
      </div>

      <form onSubmit={submit} className="mt-4 flex gap-3">
        <input value={question} onChange={(e) => setQuestion(e.target.value)} disabled={!ready || Boolean(stage)} maxLength={2000}
          placeholder={ready ? 'Ask a question…' : 'Waiting for a document to finish'}
          className="min-w-0 flex-1 rounded-xl border border-paper/20 bg-ink-soft px-4 py-3 outline-none focus:border-highlight disabled:opacity-50" />
        <button disabled={!ready || Boolean(stage) || !question.trim()}
          className="rounded-xl bg-highlight px-5 py-3 font-medium text-ink transition hover:brightness-110 disabled:opacity-40">Ask</button>
      </form>
    </section>
  );
}
