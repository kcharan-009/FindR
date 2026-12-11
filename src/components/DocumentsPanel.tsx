'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useRef, useState, type DragEvent } from 'react';
import { api, ApiClientError, upload } from '@/lib/api';
import { INGESTION_ERRORS, type DocumentSummary } from '@/shared/api';

function Status({ doc }: { doc: DocumentSummary }) {
  const pending = doc.pendingVersion;
  if (pending && (pending.status === 'queued' || pending.status === 'processing'))
    return (
      <span className="flex items-center gap-2 text-sm text-highlight">
        <span className="size-2 animate-pulse rounded-full bg-highlight" />
        {doc.currentVersion ? `Version ${pending.versionNumber} is processing…` : 'Reading the document…'}
      </span>
    );
  if (pending?.status === 'failed')
    return (
      <span className="text-sm text-coral">
        {doc.currentVersion ? `Version ${pending.versionNumber} failed: ` : 'Failed: '}
        {INGESTION_ERRORS[pending.errorCode ?? ''] ?? INGESTION_ERRORS.PROCESSING_ERROR}
      </span>
    );
  if (doc.currentVersion)
    return (
      <span className="text-sm text-teal">
        Ready · version {doc.currentVersion.versionNumber} · {doc.currentVersion.pageCount} pages
      </span>
    );
  return null;
}

export function DocumentsPanel({ docs, loading, onChange }: { docs: DocumentSummary[]; loading: boolean; onChange: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const replaceInput = useRef<HTMLInputElement>(null);
  const replaceTarget = useRef<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null);

  async function run(work: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : 'Something went wrong');
    } finally {
      setBusy(false);
      onChange();
    }
  }

  const uploadFiles = (files: FileList | File[]) =>
    run(async () => { for (const file of Array.from(files)) await upload('/documents', file); });

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    if (event.dataTransfer.files.length) void uploadFiles(event.dataTransfer.files);
  }

  return (
    <section className="flex h-full flex-col gap-4" aria-label="Documents">
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`rounded-2xl border-2 border-dashed p-6 text-center transition ${dragging ? 'border-highlight bg-highlight/10' : 'border-paper/20'}`}
      >
        <p className="font-display text-lg">Drop PDFs here</p>
        <p className="mt-1 text-sm text-paper/60">up to 20 MB each</p>
        <button disabled={busy} onClick={() => input.current?.click()}
          className="mt-4 rounded-lg bg-highlight px-4 py-2 text-sm font-medium text-ink transition hover:brightness-110 disabled:opacity-60">
          {busy ? 'Uploading…' : 'Choose files'}
        </button>
        <input ref={input} type="file" accept="application/pdf" multiple hidden
          onChange={(e) => { if (e.target.files?.length) void uploadFiles(e.target.files); e.target.value = ''; }} />
        <input ref={replaceInput} type="file" accept="application/pdf" hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            const id = replaceTarget.current;
            e.target.value = '';
            if (file && id) void run(() => upload(`/documents/${id}/versions`, file));
          }} />
      </div>
      {error && <p role="alert" className="rounded-lg border border-coral/40 bg-coral/10 p-3 text-sm text-coral">{error}</p>}

      <ul className="flex flex-col gap-3 overflow-auto">
        <AnimatePresence initial={false}>
          {docs.map((doc) => (
            <motion.li key={doc.id} layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, height: 0 }} className="rounded-xl border border-paper/10 bg-ink-soft p-4">
              <h3 className="truncate font-medium" title={doc.title}>{doc.title}</h3>
              <div className="mt-1"><Status doc={doc} /></div>
              <div className="mt-3 flex gap-2 text-sm">
                <button disabled={busy || Boolean(doc.pendingVersion && doc.pendingVersion.status !== 'failed')}
                  onClick={() => { replaceTarget.current = doc.id; replaceInput.current?.click(); }}
                  className="rounded-md border border-paper/20 px-3 py-1 hover:border-highlight disabled:opacity-40">
                  {doc.pendingVersion?.status === 'failed' && !doc.currentVersion ? 'Upload again' : 'Replace with new version'}
                </button>
                {confirming === doc.id ? (
                  <>
                    <button onClick={() => { setConfirming(null); void run(() => api(`/documents/${doc.id}`, { method: 'DELETE' })); }}
                      className="rounded-md bg-coral px-3 py-1 font-medium text-ink">Delete forever</button>
                    <button onClick={() => setConfirming(null)} className="rounded-md px-3 py-1 text-paper/70">Cancel</button>
                  </>
                ) : (
                  <button onClick={() => setConfirming(doc.id)} className="rounded-md px-3 py-1 text-paper/60 hover:text-coral">Delete</button>
                )}
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      {!loading && docs.length === 0 && <p className="text-center text-sm text-paper/50">No documents yet. Your files stay private to you.</p>}
    </section>
  );
}
