'use client';

import { motion } from 'motion/react';
import { FileText, Quote, Table2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ErrorState, Skeleton } from '@/components/ui/feedback';
import { api } from '@/lib/api';
import { findQuoteItems } from '@/lib/highlight';
import { tableFrom } from '@/lib/table';
import { cn } from '@/lib/utils';
import type { DocumentDetail, Source } from '@/shared/api';

interface Box { left: number; top: number; width: number; height: number }
type State =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'replaced'; currentVersion: number | null }
  | { kind: 'ready'; width: number; height: number; boxes: Box[] };

/** Shows the page an answer came from, with the quoted words marked, beside the statement that relies on them. */
export function SourceInspector({ source, claim, onClose }: { source: Source; claim: string | null; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<State>({ kind: 'loading' });

  useEffect(() => {
    let cancelled = false;
    setState({ kind: 'loading' });
    (async () => {
      const doc = await api<DocumentDetail>(`/documents/${source.documentId}`);
      if (doc.currentVersion?.versionNumber !== source.versionNumber) {
        if (!cancelled) setState({ kind: 'replaced', currentVersion: doc.currentVersion?.versionNumber ?? null });
        return;
      }
      const { url } = await api<{ url: string }>(`/documents/${source.documentId}/file`);
      const pdfjs = await import('pdfjs-dist');
      pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
      // Fetched here with no-store so the browser never keeps a copy of a private document on disk.
      const response = await fetch(url, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' });
      if (!response.ok) throw new Error('The document could not be loaded.');
      const pdf = await pdfjs.getDocument({ data: new Uint8Array(await response.arrayBuffer()) }).promise;
      const page = await pdf.getPage(source.pageNumber);
      const viewport = page.getViewport({ scale: 1.6 });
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
        return [{ left: t[4], top: t[5] - height, width: item.width * viewport.scale, height: height * 1.2 }];
      });
      if (!cancelled) setState({ kind: 'ready', width: viewport.width, height: viewport.height, boxes });
    })().catch((error: unknown) => {
      if (!cancelled) setState({ kind: 'error', message: error instanceof Error ? error.message : 'The page could not be loaded.' });
    });
    return () => { cancelled = true; };
  }, [source]);

  const ready = state.kind === 'ready';
  const table = tableFrom(source.snippet, source.quote);

  return (
    <div className="flex h-full min-h-0 flex-col" role="region" aria-label={`Source ${source.marker}`}>
      <header className="flex items-start gap-3 border-b border-line px-5 py-4">
        <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-md bg-brass font-sans text-sm font-semibold text-brass-ink">{source.marker}</span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[15px] font-semibold text-bone" title={source.documentTitle}>{source.documentTitle}</h2>
          <p className="mt-0.5 text-[13px] text-silver">Page {source.pageNumber} · Version {source.versionNumber}</p>
        </div>
        <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close source" className="hidden xl:inline-flex"><X className="size-4" /></Button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
        {claim && (
          <div className="mb-5">
            <p className="text-[13px] font-medium text-silver">The statement</p>
            <p className="mt-1.5 font-serif text-[16px] leading-relaxed text-bone">{claim}</p>
          </div>
        )}
        <div className="mb-5">
          <p className="flex items-center gap-1.5 text-[13px] font-medium text-silver"><Quote className="size-3.5" aria-hidden />Found in the document</p>
          <blockquote className="mt-1.5 rounded-md border-l-2 border-brass bg-brass/8 py-2.5 pl-4 pr-3 font-serif text-[16px] leading-relaxed text-bone">{source.quote}</blockquote>
        </div>

        {table && (
          <div className="mb-5">
            <p className="flex items-center gap-1.5 text-[13px] font-medium text-silver"><Table2 className="size-3.5" aria-hidden />Table as extracted</p>
            <div className="mt-1.5 overflow-x-auto rounded-md border border-line">
              <table className="w-full border-collapse text-left text-[13px]">
                <thead>
                  <tr className={cn('border-b border-line-strong bg-raised', table.headerHit && 'bg-brass/15')}>
                    {table.header.map((h, i) => <th key={i} scope="col" className="whitespace-nowrap px-3 py-2 font-semibold text-bone">{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {table.rows.map((row, r) => {
                    const hit = table.hitRows.includes(r);
                    return (
                      <tr key={r} className={cn('border-b border-line last:border-0', hit && 'bg-brass/12')}>
                        {row.map((c, i) => <td key={i} className={cn('px-3 py-2 text-silver', hit && 'font-medium text-bone', i === 0 && hit && 'border-l-2 border-brass')}>{c}</td>)}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="mt-1.5 text-xs text-stone">Rebuilt from the page text. The highlighted row holds the quoted words.</p>
          </div>
        )}

        <p className="mb-2 flex items-center gap-1.5 text-[13px] font-medium text-silver"><FileText className="size-3.5" aria-hidden />Page {source.pageNumber}</p>
        {state.kind === 'loading' && <Skeleton className="aspect-[0.77] w-full" />}
        {state.kind === 'error' && <ErrorState title="Could not load this page">{state.message}</ErrorState>}
        {state.kind === 'replaced' && (
          <ErrorState title="This version was replaced">
            This answer used version {source.versionNumber}{state.currentVersion ? `, now replaced by version ${state.currentVersion}` : ''}. The old file is deleted, so only the quote above remains. Ask again to answer from the current version.
          </ErrorState>
        )}
        <div className={ready ? 'relative overflow-hidden rounded-md bg-frost shadow-3' : 'hidden'}>
          <canvas ref={canvas} className="block h-auto w-full" />
          {state.kind === 'ready' && state.boxes.map((b, i) => (
            <motion.span
              key={i}
              initial={{ opacity: 0, scaleX: 0 }}
              animate={{ opacity: 1, scaleX: 1 }}
              transition={{ delay: 0.25 + i * 0.04, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              style={{ left: `${(b.left / state.width) * 100}%`, top: `${(b.top / state.height) * 100}%`, width: `${(b.width / state.width) * 100}%`, height: `${(b.height / state.height) * 100}%`, originX: 0 }}
              className="pointer-events-none absolute rounded-[2px] bg-brass/55 mix-blend-multiply"
            />
          ))}
        </div>
        {state.kind === 'ready' && state.boxes.length === 0 && (
          <p className="mt-3 text-[13px] text-silver">The quote is on this page, but its exact position could not be marked.</p>
        )}
      </div>
    </div>
  );
}
