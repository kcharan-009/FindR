'use client';

import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, CheckCircle2, FileText, FilePlus2, Layers, MessageSquareText, MoreHorizontal, RefreshCw, Trash2, UploadCloud } from 'lucide-react';
import { useMemo, useRef, useState, type DragEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent } from '@/components/ui/dialog';
import { DropdownContent, DropdownItem, DropdownMenu, DropdownSeparator, DropdownTrigger } from '@/components/ui/dropdown';
import { Badge, EmptyState, Progress, Skeleton } from '@/components/ui/feedback';
import { SearchField } from '@/components/ui/input';
import { api, ApiClientError, upload } from '@/lib/api';
import { formatDate, formatSize } from '@/lib/format';
import { cn } from '@/lib/utils';
import { INGESTION_ERRORS, type DocumentSummary } from '@/shared/api';

const MAX_MB = 20;
type Filter = 'all' | 'ready' | 'working' | 'failed';

function stateOf(doc: DocumentSummary): 'working' | 'failed' | 'ready' {
  const p = doc.pendingVersion;
  if (p && (p.status === 'queued' || p.status === 'processing')) return 'working';
  if (p?.status === 'failed' && !doc.currentVersion) return 'failed';
  return 'ready';
}

function StatusBadge({ doc, deleting }: { doc: DocumentSummary; deleting: boolean }) {
  if (deleting) return <Badge tone="rose" pulse>Deleting</Badge>;
  const p = doc.pendingVersion;
  if (p && (p.status === 'queued' || p.status === 'processing'))
    return <Badge tone="brass" pulse>{doc.currentVersion ? `Version ${p.versionNumber} processing` : 'Reading document'}</Badge>;
  if (p?.status === 'failed') return <Badge tone="rose"><AlertCircle className="size-3" />{doc.currentVersion ? `Version ${p.versionNumber} failed` : 'Failed'}</Badge>;
  return <Badge tone="mint"><CheckCircle2 className="size-3" />Indexed</Badge>;
}

function DocRow({ doc, deleting, onAsk, onReplace, onDelete }: { doc: DocumentSummary; deleting: boolean; onAsk: () => void; onReplace: () => void; onDelete: () => void }) {
  const cur = doc.currentVersion;
  const pending = doc.pendingVersion;
  const busy = stateOf(doc) === 'working' || deleting;
  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: deleting ? 0.5 : 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      className="group relative rounded-xl border border-line bg-surface p-4 transition-colors hover:border-line-strong hover:bg-raised/60"
    >
      <div className="flex items-start gap-4">
        <div className="grid size-11 shrink-0 place-items-center rounded-lg border border-line-strong bg-ink text-silver">
          <FileText className="size-5" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <h3 className="min-w-0 max-w-full truncate text-[15px] font-medium text-bone" title={doc.title}>{doc.title}</h3>
            <StatusBadge doc={doc} deleting={deleting} />
          </div>
          <p className="mt-1.5 flex flex-wrap gap-x-3 text-[13px] text-stone">
            <span>PDF</span>
            {cur?.pageCount != null && <span>{cur.pageCount} {cur.pageCount === 1 ? 'page' : 'pages'}</span>}
            {cur && <span>{formatSize(cur.sizeBytes)}</span>}
            {cur && <span>Version {cur.versionNumber}</span>}
            <span>Added {formatDate(doc.createdAt)}</span>
          </p>
          {pending?.status === 'failed' && (
            <p className="mt-2 text-[13px] leading-relaxed text-rose">{INGESTION_ERRORS[pending.errorCode ?? ''] ?? INGESTION_ERRORS.PROCESSING_ERROR}</p>
          )}
          {busy && !deleting && <Progress label="Processing" className="mt-3 max-w-xs" />}
        </div>
        <DropdownMenu>
          <DropdownTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${doc.title}`} disabled={deleting}><MoreHorizontal className="size-4" /></Button>
          </DropdownTrigger>
          <DropdownContent>
            {cur && <DropdownItem icon={<MessageSquareText />} onSelect={onAsk}>Ask about this document</DropdownItem>}
            <DropdownItem icon={<RefreshCw />} disabled={busy} onSelect={onReplace}>
              {!cur ? 'Upload again' : 'Replace with new version'}
            </DropdownItem>
            <DropdownSeparator />
            <DropdownItem icon={<Trash2 />} danger onSelect={onDelete}>Delete document</DropdownItem>
          </DropdownContent>
        </DropdownMenu>
      </div>
    </motion.li>
  );
}

export function Library({ docs, loading, onChange, onAsk }: { docs: DocumentSummary[]; loading: boolean; onChange: () => void | Promise<unknown>; onAsk: (documentId: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const replaceInput = useRef<HTMLInputElement>(null);
  const replaceTarget = useRef<string | null>(null);
  const depth = useRef(0);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState<string[]>([]);
  const [rejected, setRejected] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [deleting, setDeleting] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState<DocumentSummary | null>(null);

  async function send(file: File, path: string, label: string) {
    setUploading((u) => [...u, file.name]);
    try {
      await upload(path, file);
      toast.success(label, { description: file.name });
    } catch (e) {
      toast.error('Upload failed', { description: `${file.name}: ${e instanceof ApiClientError ? e.message : 'Something went wrong.'}` });
    } finally {
      setUploading((u) => u.filter((n) => n !== file.name));
      onChange();
    }
  }

  async function addFiles(files: FileList | File[]) {
    setRejected(null);
    const bad: string[] = [];
    for (const file of Array.from(files)) {
      const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
      if (!isPdf) bad.push(`${file.name} is not a PDF.`);
      else if (file.size > MAX_MB * 1024 * 1024) bad.push(`${file.name} is larger than ${MAX_MB} MB.`);
      else await send(file, '/documents', 'Upload complete');
    }
    if (bad.length) setRejected(bad.join(' '));
  }

  async function remove(doc: DocumentSummary) {
    setConfirm(null);
    setDeleting((s) => new Set(s).add(doc.id));
    try {
      await api(`/documents/${doc.id}`, { method: 'DELETE' });
      toast.success('Document deleted', { description: doc.title });
    } catch (e) {
      toast.error('Could not delete', { description: e instanceof ApiClientError ? e.message : 'Something went wrong.' });
    } finally {
      // Refresh the list first, so the removed row cannot flash back while the old list is still showing.
      try { await onChange(); } finally { setDeleting((s) => { const n = new Set(s); n.delete(doc.id); return n; }); }
    }
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    depth.current = 0;
    setDragging(false);
    if (e.dataTransfer.files.length) void addFiles(e.dataTransfer.files);
  };

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return docs.filter((d) => (!q || d.title.toLowerCase().includes(q)) && (filter === 'all' || stateOf(d) === filter));
  }, [docs, query, filter]);

  const counts = useMemo(() => ({
    all: docs.length,
    ready: docs.filter((d) => stateOf(d) === 'ready').length,
    working: docs.filter((d) => stateOf(d) === 'working').length,
    failed: docs.filter((d) => stateOf(d) === 'failed').length,
  }), [docs]);

  return (
    <section
      aria-label="Library"
      className="relative h-full overflow-y-auto"
      onDragEnter={(e) => { e.preventDefault(); depth.current++; setDragging(true); }}
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={() => { depth.current = Math.max(0, depth.current - 1); if (!depth.current) setDragging(false); }}
      onDrop={onDrop}
    >
      <div className="mx-auto max-w-4xl px-5 py-8 sm:px-8 sm:py-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-semibold tracking-tight">Library</h1>
            <p className="mt-1.5 text-silver">Everything FINDR can read. Answers come only from here.</p>
          </div>
          <Button variant="primary" onClick={() => input.current?.click()}><FilePlus2 className="size-4" />Upload PDF</Button>
        </div>
        <input ref={input} type="file" accept="application/pdf" multiple hidden onChange={(e) => { if (e.target.files?.length) void addFiles(e.target.files); e.target.value = ''; }} />
        <input
          ref={replaceInput}
          type="file"
          accept="application/pdf"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            const id = replaceTarget.current;
            e.target.value = '';
            if (file && id) void send(file, `/documents/${id}/versions`, 'New version uploaded');
          }}
        />

        {rejected && (
          <div role="alert" className="mt-6 flex items-start gap-3 rounded-lg border border-rose/30 bg-rose/8 p-4 text-sm">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose" aria-hidden />
            <p className="flex-1 text-bone">{rejected} Only PDF files up to {MAX_MB} MB are supported.</p>
            <button onClick={() => setRejected(null)} className="text-silver underline-offset-2 hover:underline">Dismiss</button>
          </div>
        )}

        <AnimatePresence initial={false}>
          {uploading.map((name) => (
            <motion.div key={name} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="mt-4 overflow-hidden">
              <div className="rounded-xl border border-line bg-surface p-4" role="status">
                <p className="flex items-center gap-2 truncate text-sm text-bone"><UploadCloud className="size-4 shrink-0 text-brass" aria-hidden />Uploading {name}</p>
                <Progress label={`Uploading ${name}`} className="mt-3" />
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {loading ? (
          <div className="mt-8 space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-[84px] rounded-xl" />)}</div>
        ) : docs.length === 0 ? (
          <button
            type="button"
            onClick={() => input.current?.click()}
            className={cn('mt-8 flex w-full flex-col items-center rounded-2xl border border-dashed px-6 py-20 text-center transition-colors', dragging ? 'border-brass bg-brass/8' : 'border-line-strong hover:border-stone hover:bg-surface/60')}
          >
            <EmptyState icon={<UploadCloud />} title="Add your first document">
              Drop a PDF here or choose a file. FINDR reads every page, then you can ask it questions. PDFs up to {MAX_MB} MB.
            </EmptyState>
          </button>
        ) : (
          <>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <SearchField label="Search documents" value={query} onChange={setQuery} placeholder="Search documents" className="sm:w-72" />
              <div role="group" aria-label="Filter by status" className="flex gap-1 overflow-x-auto">
                {([['all', 'All'], ['ready', 'Indexed'], ['working', 'Processing'], ['failed', 'Failed']] as const).map(([key, label]) =>
                  key === 'all' || counts[key] > 0 ? (
                    <button
                      key={key}
                      onClick={() => setFilter(key)}
                      aria-pressed={filter === key}
                      className={cn('whitespace-nowrap rounded-md px-3 py-1.5 text-[13px] transition-colors', filter === key ? 'bg-raised text-bone ring-1 ring-line-strong' : 'text-silver hover:text-bone')}
                    >
                      {label} <span className="text-stone">{counts[key]}</span>
                    </button>
                  ) : null,
                )}
              </div>
            </div>
            <ul className="mt-5 space-y-3">
              <AnimatePresence initial={false}>
                {shown.map((doc) => (
                  <DocRow
                    key={doc.id}
                    doc={doc}
                    deleting={deleting.has(doc.id)}
                    onAsk={() => onAsk(doc.id)}
                    onReplace={() => { replaceTarget.current = doc.id; replaceInput.current?.click(); }}
                    onDelete={() => setConfirm(doc)}
                  />
                ))}
              </AnimatePresence>
            </ul>
            {shown.length === 0 && <p className="mt-10 text-center text-silver">No documents match{query ? ` “${query}”` : ' this filter'}.</p>}
            <p className="mt-8 flex items-center justify-center gap-2 text-[13px] text-stone"><Layers className="size-3.5" aria-hidden />Replacing a document keeps one current version. Older versions never answer.</p>
          </>
        )}
      </div>

      <AnimatePresence>
        {dragging && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="pointer-events-none absolute inset-3 z-20 grid place-items-center rounded-2xl border-2 border-dashed border-brass bg-ink/85">
            <div className="text-center">
              <UploadCloud className="mx-auto size-9 text-brass" aria-hidden />
              <p className="mt-3 font-display text-xl font-semibold">Drop PDFs to add them</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <Dialog open={confirm !== null} onOpenChange={(o) => !o && setConfirm(null)}>
        {confirm && (
          <DialogContent title="Delete this document?" description={`“${confirm.title}” will be removed along with its file, extracted text and search data. Past answers that used it will be cleared. This cannot be undone.`}>
            <div className="flex justify-end gap-2">
              <DialogClose asChild><Button variant="ghost">Cancel</Button></DialogClose>
              <Button variant="danger" onClick={() => void remove(confirm)}>Delete forever</Button>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </section>
  );
}
