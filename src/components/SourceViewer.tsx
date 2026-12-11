'use client';

import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { findQuoteItems } from '@/lib/highlight';
import type { DocumentDetail, Source } from '@/shared/api';

interface Box { left: number; top: number; width: number; height: number }
type State =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'replaced'; currentVersion: number | null }
  | { kind: 'ready'; boxes: Box[]; found: boolean };

/** Shows the exact PDF page an answer came from, with the quoted words highlighted. */
export function SourceViewer({ source, onClose }: { source: Source; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const doc = await api<DocumentDetail>(`/documents/${source.documentId}`);
      if (doc.currentVersion?.versionNumber !== source.versionNumber) {
        setState({ kind: 'replaced', currentVersion: doc.currentVersion?.versionNumber ?? null });
        return;
      }
      const { url } = await api<{ url: string }>(`/documents/${source.documentId}/file`);
      const pdfjs = await import('pdfjs-dist');
      pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
      const pdf = await pdfjs.getDocument({ url }).promise;
      const page = await pdf.getPage(source.pageNumber);
      const viewport = page.getViewport({ scale: 1.5 });
      const element = canvas.current;
      if (cancelled || !element) return;
      element.width = viewport.width;
      element.height = viewport.height;
      await page.render({ canvas: element, viewport }).promise;

      const content = await page.getTextContent();
      const items = content.items.filter((item) => 'str' in item);
      const hit = new Set(findQuoteItems(items.map((item) => item.str), source.quote));
      const boxes = items.flatMap((item, index): Box[] => {
        if (!hit.has(index)) return [];
        const t = pdfjs.Util.transform(viewport.transform, item.transform);
        const height = item.height * viewport.scale;
        return [{ left: t[4], top: t[5] - height, width: item.width * viewport.scale, height: height * 1.15 }];
      });
      if (cancelled) return;
      setSize({ width: viewport.width, height: viewport.height });
      setState({ kind: 'ready', boxes, found: boxes.length > 0 });
    })().catch((error: unknown) => {
      if (!cancelled) setState({ kind: 'error', message: error instanceof Error ? error.message : 'Could not load the page' });
    });
    return () => { cancelled = true; };
  }, [source]);

  return (
    <motion.aside
      initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
      transition={{ type: 'spring', damping: 30, stiffness: 260 }}
      className="fixed inset-y-0 right-0 z-40 flex w-full max-w-2xl flex-col border-l border-paper/10 bg-ink-soft shadow-2xl"
      aria-label="Source page"
    >
      <header className="flex items-start justify-between gap-4 border-b border-paper/10 p-5">
        <div>
          <p className="text-xs uppercase tracking-widest text-teal">Source [{source.marker}]</p>
          <h2 className="font-display text-xl">{source.documentTitle}</h2>
          <p className="text-sm text-paper/60">Version {source.versionNumber} · page {source.pageNumber}</p>
        </div>
        <button onClick={onClose} className="rounded-lg border border-paper/20 px-3 py-1.5 text-sm hover:border-highlight">Close</button>
      </header>
      <div className="flex-1 overflow-auto p-5">
        <blockquote className="mb-5 border-l-4 border-highlight bg-highlight/10 px-4 py-3 font-display text-lg">“{source.quote}”</blockquote>
        {state.kind === 'loading' && <p className="animate-pulse text-paper/60">Loading the page…</p>}
        {state.kind === 'error' && <p className="text-coral">{state.message}</p>}
        {state.kind === 'replaced' && (
          <p className="rounded-lg border border-paper/15 p-4 text-paper/70">
            This answer used version {source.versionNumber}, which has since been replaced
            {state.currentVersion ? ` by version ${state.currentVersion}` : ''}. The old file is deleted, so only the quote above remains.
          </p>
        )}
        <div className={state.kind === 'ready' ? 'relative mx-auto w-fit bg-paper shadow-lg' : 'hidden'}>
          <canvas ref={canvas} className="block max-w-full" style={{ width: size.width ? undefined : 0 }} />
          {state.kind === 'ready' && state.boxes.map((box, i) => (
            <motion.span key={i} initial={{ opacity: 0, scaleX: 0 }} animate={{ opacity: 1, scaleX: 1 }}
              transition={{ delay: 0.2 + i * 0.05, duration: 0.4 }} style={{ ...box, originX: 0 }}
              className="pointer-events-none absolute rounded-sm bg-highlight/50 mix-blend-multiply" />
          ))}
        </div>
        {state.kind === 'ready' && !state.found && (
          <p className="mt-3 text-sm text-paper/60">The quote is on this page, but its exact position could not be marked.</p>
        )}
      </div>
    </motion.aside>
  );
}
