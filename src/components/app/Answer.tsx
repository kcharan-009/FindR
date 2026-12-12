'use client';

import { Fragment, type ReactNode } from 'react';
import { AlertTriangle, SearchX } from 'lucide-react';
import { CitationMarker } from '@/components/evidence/CitationMarker';
import { Receipt } from '@/components/app/Receipt';
import { claimFor } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Message, Source } from '@/shared/api';

type Block = { kind: 'p' | 'ul' | 'ol'; lines: string[] };

/** Splits text into paragraphs and simple lists. Nothing else is interpreted. */
function toBlocks(text: string): Block[] {
  return text.split(/\n{2,}/).map((chunk): Block => {
    const lines = chunk.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length && lines.every((l) => /^[-*•]\s+/.test(l))) return { kind: 'ul', lines: lines.map((l) => l.replace(/^[-*•]\s+/, '')) };
    if (lines.length && lines.every((l) => /^\d+[.)]\s+/.test(l))) return { kind: 'ol', lines: lines.map((l) => l.replace(/^\d+[.)]\s+/, '')) };
    return { kind: 'p', lines: [lines.join(' ')] };
  });
}

export function Answer({ message, activeMarker, onOpen, onHover }: {
  message: Message;
  activeMarker: number | null;
  onOpen: (source: Source, claim: string | null) => void;
  onHover: (marker: number | null) => void;
}) {
  if (message.status === 'redacted')
    return <p className="rounded-xl border border-line px-5 py-4 text-[15px] italic text-stone">{message.content}</p>;

  if (message.status === 'insufficient')
    return (
      <div className="rounded-xl border border-dashed border-line-strong bg-surface/50 px-5 py-4">
        <p className="flex items-center gap-2 text-[13px] font-medium text-amber"><SearchX className="size-4" aria-hidden />Not found in your documents</p>
        <p className="mt-2 font-serif text-[17px] leading-relaxed text-bone">{message.content}</p>
        {message.receipt && <Receipt receipt={message.receipt} />}
      </div>
    );

  if (message.status === 'failed')
    return (
      <div role="alert" className="flex gap-3 rounded-xl border border-rose/30 bg-rose/8 px-5 py-4">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-rose" aria-hidden />
        <p className="text-[15px] text-bone">{message.content}</p>
      </div>
    );

  const byMarker = new Map(message.citations.map((c) => [c.marker, c]));
  const inline = (text: string): ReactNode[] =>
    text.split(/(\[\d+\])/).map((part, i) => {
      const m = /^\[(\d+)\]$/.exec(part);
      const source = m ? byMarker.get(Number(m[1])) : undefined;
      if (!source) return <Fragment key={i}>{part}</Fragment>;
      return (
        <CitationMarker
          key={i}
          n={source.marker}
          active={activeMarker === source.marker}
          label={`Open source ${source.marker}: ${source.documentTitle}, page ${source.pageNumber}`}
          onClick={() => onOpen(source, claimFor(message.content, source.marker))}
          onHover={(h) => onHover(h ? source.marker : null)}
        />
      );
    });

  return (
    <div>
      <div className="space-y-4 font-serif text-[1.075rem] leading-[1.7] text-bone">
        {toBlocks(message.content).map((b, i) =>
          b.kind === 'p' ? <p key={i}>{inline(b.lines[0]!)}</p>
          : b.kind === 'ul' ? <ul key={i} className="list-disc space-y-1.5 pl-6 marker:text-stone">{b.lines.map((l, j) => <li key={j}>{inline(l)}</li>)}</ul>
          : <ol key={i} className="list-decimal space-y-1.5 pl-6 marker:text-stone">{b.lines.map((l, j) => <li key={j}>{inline(l)}</li>)}</ol>,
        )}
      </div>

      {message.citations.length > 0 && (
        <ul className="mt-5 grid gap-2 sm:grid-cols-2" aria-label="Sources">
          {message.citations.map((c) => (
            <li key={c.marker}>
              <button
                onClick={() => onOpen(c, claimFor(message.content, c.marker))}
                onMouseEnter={() => onHover(c.marker)}
                onMouseLeave={() => onHover(null)}
                className={cn(
                  'group flex h-full w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors duration-150',
                  activeMarker === c.marker ? 'border-brass/60 bg-brass/8' : 'border-line bg-surface hover:border-line-strong hover:bg-raised',
                )}
              >
                <span className="mt-px grid size-5 shrink-0 place-items-center rounded bg-brass/18 font-sans text-[11px] font-semibold text-brass-hi ring-1 ring-inset ring-brass/35">{c.marker}</span>
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-medium text-bone">{c.documentTitle}</span>
                  <span className="block text-xs text-stone">Page {c.pageNumber} · Version {c.versionNumber}</span>
                  <span className="mt-1.5 line-clamp-2 font-serif text-[13px] leading-snug text-silver">“{c.quote}”</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {message.droppedClaims > 0 && (
        <p className="mt-4 text-[13px] leading-relaxed text-stone">
          {message.droppedClaims} {message.droppedClaims > 1 ? 'statements' : 'statement'} could not be matched to the document and {message.droppedClaims > 1 ? 'were' : 'was'} left out.
        </p>
      )}
      {message.receipt && <Receipt receipt={message.receipt} />}
    </div>
  );
}
