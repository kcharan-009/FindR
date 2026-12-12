'use client';

import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown, ShieldCheck } from 'lucide-react';
import { useId, useState } from 'react';
import { cn } from '@/lib/utils';
import type { Outcome, Receipt as ReceiptData } from '@/shared/api';

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function explain(r: ReceiptData): string {
  const outcomes: Record<Outcome, string> = {
    answered: `The model was given ${plural(r.passages.length, 'passage')} from your documents. A statement is shown only if its quote appears word for word on the cited page and every number in it is in the quote.`,
    too_far: 'Nothing in your documents was close enough to this question, so the model was not asked. The closest passages are listed below.',
    not_in_passages: 'The model read the closest passages and found no answer in them, so FINDR did not guess.',
    unverified: `The model proposed ${plural(r.dropped, 'statement')}, but none could be matched word for word to a page, so none are shown.`,
  };
  return outcomes[r.outcome];
}

const REASONS = {
  quote: 'had a quote that is not on the cited page',
  numbers: 'had a number missing from its quote',
  invalid: 'cited a passage that does not exist',
} as const;

/** What was read, what was used, and what was thrown away. Everything shown was recorded; nothing is estimated. */
export function Receipt({ receipt }: { receipt: ReceiptData }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const checked = receipt.kept + receipt.dropped;
  const summary =
    receipt.passages.length === 0
      ? 'No passages read'
      : `Read ${plural(receipt.passages.length, 'passage')}${checked > 0 ? ` · ${plural(checked, 'statement')} checked${receipt.dropped ? `, ${receipt.dropped} left out` : ''}` : ''}`;
  const reasons = (Object.keys(REASONS) as (keyof typeof REASONS)[]).filter((k) => receipt.reasons[k]);

  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={id}
        className="group flex items-center gap-2 rounded-md py-1 text-[13px] text-stone transition-colors hover:text-bone"
      >
        <ShieldCheck className="size-3.5 text-brass" aria-hidden />
        <span className="font-medium text-silver group-hover:text-bone">How this was checked</span>
        <span className="hidden sm:inline">· {summary}</span>
        <ChevronDown className={cn('size-3.5 transition-transform duration-200', open && 'rotate-180')} aria-hidden />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={id}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div className="mt-2 rounded-lg border border-line bg-surface/60 p-4 text-[13px] leading-relaxed text-silver">
              <p>{explain(receipt)}</p>

              {receipt.passages.length > 0 && (
                <ul className="mt-4 divide-y divide-line rounded-md border border-line" aria-label="Passages the model was given">
                  {receipt.passages.map((p, i) => (
                    <li key={i} className="flex items-center gap-3 px-3 py-2">
                      <span className="min-w-0 flex-1 truncate text-bone">{p.documentTitle}</span>
                      <span className="shrink-0 text-stone">page {p.pageNumber} · v{p.versionNumber}</span>
                      <span className={cn('inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs ring-1 ring-inset', p.cited ? 'bg-brass/12 text-brass-hi ring-brass/30' : 'bg-white/5 text-stone ring-white/10')}>
                        {p.cited && <Check className="size-3" aria-hidden />}
                        {p.cited ? 'Used' : 'Read, not used'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              {checked > 0 && (
                <p className="mt-4">
                  <span className="text-bone">{plural(receipt.kept, 'statement')} kept</span>
                  {receipt.dropped > 0 && (
                    <>
                      , <span className="text-bone">{receipt.dropped} left out</span>
                      {reasons.length > 0 && <> ({reasons.map((k) => `${receipt.reasons[k]} ${REASONS[k]}`).join('; ')})</>}
                    </>
                  )}
                  .
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
