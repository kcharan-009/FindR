'use client';

import { AnimatePresence, motion } from 'motion/react';
import { ArrowUp, Check, ChevronDown, FileText, Layers, Loader2, MoreHorizontal, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { toast } from 'sonner';
import { Answer } from '@/components/app/Answer';
import { Button } from '@/components/ui/button';
import { DropdownCheckItem, DropdownContent, DropdownItem, DropdownMenu, DropdownSeparator, DropdownTrigger } from '@/components/ui/dropdown';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/feedback';
import { api, ApiClientError, ask, type Stage } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { Conversation, ConversationDetail, DocumentSummary, Message, Source } from '@/shared/api';

const STAGES: { id: Stage; label: string }[] = [
  { id: 'searching', label: 'Searching your documents' },
  { id: 'writing', label: 'Reading the best passages' },
  { id: 'checking', label: 'Checking every quote against the page' },
];

function Progress({ stage }: { stage: Stage }) {
  const at = STAGES.findIndex((s) => s.id === stage);
  return (
    <div role="status" aria-live="polite" className="rounded-xl border border-line bg-surface px-5 py-4">
      <ul className="space-y-2.5">
        {STAGES.map((s, i) => (
          <li key={s.id} className={cn('flex items-center gap-3 text-[14px] transition-colors duration-300', i <= at ? 'text-bone' : 'text-stone')}>
            <span className="grid size-4 place-items-center">
              {i < at ? <Check className="size-3.5 text-mint" /> : i === at ? <Loader2 className="size-3.5 animate-spin text-brass" /> : <span className="size-1.5 rounded-full bg-line-strong" />}
            </span>
            {s.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

interface Props {
  docs: DocumentSummary[];
  docsLoading: boolean;
  activeId: string | null;
  activeMarker: number | null;
  onActiveChange: (id: string | null) => void;
  onConversationsChanged: () => void;
  onOpenSource: (source: Source, claim: string | null) => void;
  onGoLibrary: () => void;
  /** Documents the question is limited to. Null means all documents. */
  scope: string[] | null;
  onScopeChange: (scope: string[] | null) => void;
}

export function Research({ docs, docsLoading, activeId, activeMarker, onActiveChange, onConversationsChanged, onOpenSource, onGoLibrary, scope, onScopeChange }: Props) {
  const [detail, setDetail] = useState<ConversationDetail | null>(null);
  const [loadingChat, setLoadingChat] = useState(false);
  const [question, setQuestion] = useState('');
  const [stage, setStage] = useState<Stage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hoverMarker, setHoverMarker] = useState<number | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const readyDocs = docs.filter((d) => d.currentVersion);
  const ready = readyDocs.length > 0;

  // Load a conversation when the selection changes. A chat created here is already in memory.
  useEffect(() => {
    if (!activeId) { setDetail(null); return; }
    if (detail?.id === activeId) return;
    let cancelled = false;
    setLoadingChat(true);
    setError(null);
    api<ConversationDetail>(`/conversations/${activeId}`)
      .then((d) => { if (!cancelled) setDetail(d); })
      .catch(() => { if (!cancelled) setError('This conversation could not be loaded.'); })
      .finally(() => { if (!cancelled) setLoadingChat(false); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId]);

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [detail?.messages.length, stage]);

  const resize = useCallback(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, []);
  useEffect(resize, [question, resize]);

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    const text = question.trim();
    if (!text || stage || !ready) return;
    setError(null);
    setQuestion('');
    setStage('searching');
    try {
      let conversation = detail;
      if (!conversation) {
        const created = await api<Conversation>('/conversations', { method: 'POST', body: { title: text.slice(0, 60) } });
        conversation = { ...created, messages: [] };
        onActiveChange(created.id);
      }
      const asked: Message = { id: `pending-${Date.now()}`, role: 'user', content: text, status: 'complete', droppedClaims: 0, citations: [], receipt: null, createdAt: new Date().toISOString() };
      setDetail({ ...conversation, messages: [...conversation.messages, asked] });
      const answer = await ask(conversation.id, text, setStage, scope);
      setDetail((cur) => cur && { ...cur, messages: [...cur.messages, answer] });
      onConversationsChanged();
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : 'Something went wrong. Try asking again.');
    } finally {
      setStage(null);
      field.current?.focus();
    }
  }

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void submit(); }
  };

  async function deleteChat() {
    if (!detail) return;
    try {
      await api(`/conversations/${detail.id}`, { method: 'DELETE' });
      toast.success('Conversation deleted');
      setDetail(null);
      onActiveChange(null);
      onConversationsChanged();
    } catch {
      toast.error('Could not delete the conversation');
    }
  }

  const toggle = (id: string) => {
    const next = new Set(scope ?? []);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onScopeChange(next.size === 0 || next.size === readyDocs.length ? null : [...next]);
  };
  const scopeLabel = !scope
    ? `All documents (${readyDocs.length})`
    : scope.length === 1
      ? (readyDocs.find((d) => d.id === scope[0])?.title ?? '1 document')
      : `${scope.length} documents`;

  const empty = !detail || detail.messages.length === 0;

  return (
    <section aria-label="Research" className="flex h-full min-h-0 flex-col">
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line px-5 sm:px-8">
        <div className="min-w-0">
          <h1 className="truncate text-[15px] font-medium text-bone">{detail?.title ?? 'New research'}</h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onGoLibrary}
            className="flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-[13px] text-silver transition-colors hover:border-line-strong hover:text-bone"
            title="Open the library"
          >
            <FileText className="size-3.5" aria-hidden />
            {docsLoading ? 'Loading' : `${readyDocs.length} ${readyDocs.length === 1 ? 'document' : 'documents'} searched`}
          </button>
          {detail && (
            <DropdownMenu>
              <DropdownTrigger asChild><Button variant="ghost" size="icon-sm" aria-label="Conversation actions"><MoreHorizontal className="size-4" /></Button></DropdownTrigger>
              <DropdownContent><DropdownItem icon={<Trash2 />} danger onSelect={() => void deleteChat()}>Delete conversation</DropdownItem></DropdownContent>
            </DropdownMenu>
          )}
        </div>
      </header>

      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex min-h-full max-w-3xl flex-col px-5 py-8 sm:px-8">
          {loadingChat ? (
            <div className="space-y-4"><Skeleton className="ml-auto h-11 w-2/5" /><Skeleton className="h-32 w-full" /></div>
          ) : empty && !stage ? (
            <div className="my-auto">
              {docsLoading ? null : ready ? (
                <EmptyState icon={<FileText />} title="Ask anything about your documents">
                  Answers come with the page and the exact words they rely on. If the answer isn’t in your documents, FINDR says so.
                </EmptyState>
              ) : docs.length > 0 ? (
                <EmptyState icon={<Loader2 className="animate-spin" />} title="Reading your documents">You can ask questions as soon as the first document is indexed.</EmptyState>
              ) : (
                <EmptyState icon={<FileText />} title="Add a document to begin" action={<Button variant="primary" onClick={onGoLibrary}>Go to library</Button>}>
                  Upload a PDF, then ask questions about it here.
                </EmptyState>
              )}
            </div>
          ) : (
            <div className="space-y-9">
              <AnimatePresence initial={false}>
                {detail?.messages.map((m) => (
                  <motion.div key={m.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}>
                    {m.role === 'user' ? (
                      <p className="ml-auto w-fit max-w-[88%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-raised px-4 py-3 text-[15px] leading-relaxed text-bone">{m.content}</p>
                    ) : (
                      <Answer message={m} activeMarker={hoverMarker ?? activeMarker} onOpen={onOpenSource} onHover={setHoverMarker} />
                    )}
                  </motion.div>
                ))}
              </AnimatePresence>
              {stage && <Progress stage={stage} />}
            </div>
          )}
          {error && <div className="mt-6"><ErrorState title="That did not work">{error}</ErrorState></div>}
        </div>
      </div>

      <div className="shrink-0 px-4 pb-4 pt-2 sm:px-8 sm:pb-6">
        <form onSubmit={submit} className="mx-auto max-w-3xl">
          {readyDocs.length > 1 && (
            <div className="mb-2 flex">
              <DropdownMenu>
                <DropdownTrigger asChild>
                  <button
                    type="button"
                    aria-label={`Searching ${scopeLabel}. Change which documents are searched`}
                    className={cn('flex max-w-full items-center gap-2 rounded-full border px-3 py-1.5 text-[13px] transition-colors', scope ? 'border-brass/50 bg-brass/10 text-brass-hi' : 'border-line bg-surface text-silver hover:border-line-strong hover:text-bone')}
                  >
                    <Layers className="size-3.5 shrink-0" aria-hidden />
                    <span className="truncate">{scopeLabel}</span>
                    <ChevronDown className="size-3.5 shrink-0" aria-hidden />
                  </button>
                </DropdownTrigger>
                <DropdownContent side="top" align="start" className="max-h-72 w-72 overflow-y-auto">
                  <DropdownItem onSelect={() => onScopeChange(null)} icon={!scope ? <Check /> : undefined}>All documents</DropdownItem>
                  <DropdownSeparator />
                  {readyDocs.map((d) => (
                    <DropdownCheckItem key={d.id} checked={scope?.includes(d.id) ?? false} onCheckedChange={() => toggle(d.id)}>{d.title}</DropdownCheckItem>
                  ))}
                </DropdownContent>
              </DropdownMenu>
            </div>
          )}
          <div className={cn('flex items-end gap-2 rounded-2xl border bg-surface p-2 shadow-2 transition-[border-color,box-shadow] duration-150 focus-within:border-brass/70 focus-within:shadow-glow', ready ? 'border-line-strong' : 'border-line opacity-70')}>
            <label htmlFor="question" className="sr-only">Your question</label>
            <textarea
              id="question"
              ref={field}
              rows={1}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={onKey}
              disabled={!ready || Boolean(stage)}
              maxLength={2000}
              placeholder={ready ? 'Ask about your documents' : 'Waiting for a document to finish'}
              className="max-h-[180px] min-h-11 flex-1 resize-none bg-transparent px-3 py-2.5 text-[15px] leading-relaxed text-bone placeholder:text-stone focus:outline-none disabled:cursor-not-allowed"
            />
            <Button type="submit" variant="primary" size="icon" aria-label="Send question" disabled={!ready || Boolean(stage) || !question.trim()} className="size-11 rounded-xl"><ArrowUp className="size-5" /></Button>
          </div>
          <p className="mt-2 text-center text-xs leading-relaxed text-stone">To write each answer, FINDR sends your question and the few matching passages to a language model. Never whole documents, file names or your email.</p>
        </form>
      </div>
    </section>
  );
}
