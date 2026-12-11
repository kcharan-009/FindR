'use client';

import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { FileText, MessageSquareText, ScanSearch, ShieldCheck, UploadCloud, Check } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { CitationMarker } from '@/components/evidence/CitationMarker';
import { cn } from '@/lib/utils';

const STEPS = [
  { icon: UploadCloud, title: 'Upload documents', text: 'Drop in PDFs. FINDR reads every page, keeps tables intact, and remembers where each passage lives.' },
  { icon: MessageSquareText, title: 'Ask naturally', text: 'Write the question the way you would ask a colleague. No keywords, no filters, no query syntax.' },
  { icon: ScanSearch, title: 'Discover answers', text: 'FINDR searches by meaning and by exact words, then answers only from the passages it found.' },
  { icon: ShieldCheck, title: 'Verify sources', text: 'Every statement carries a citation. Open it to see the page with the supporting words highlighted.' },
] as const;

const lineWidths = [92, 100, 84, 96, 70, 100, 88, 60];

function Lines({ hits = [], className }: { hits?: number[]; className?: string }) {
  return (
    <div className={cn('space-y-2.5', className)} aria-hidden>
      {lineWidths.map((w, i) => (
        <div key={i} className={cn('h-1.5 rounded-full transition-colors duration-500', hits.includes(i) ? 'bg-brass shadow-[0_0_12px_rgb(232_182_74/0.5)]' : 'bg-white/15')} style={{ width: `${w}%` }} />
      ))}
    </div>
  );
}

/** Four small scenes, one per step. They are illustrations of the product, not data. */
function Scene({ step }: { step: number }) {
  const sheet = 'rounded-lg border border-white/12 bg-gradient-to-br from-white/[0.1] to-white/[0.03] p-4 shadow-2';
  if (step === 0)
    return (
      <div className="relative grid h-full place-items-center">
        <div className="absolute inset-x-8 bottom-10 top-[46%] rounded-xl border border-dashed border-brass/50 bg-brass/[0.05]" />
        {[0, 1, 2].map((i) => (
          <motion.div key={i} initial={{ y: -50 - i * 14, opacity: 0, rotate: -6 + i * 6 }} animate={{ y: i * 8 - 30, opacity: 1, rotate: -4 + i * 4 }} transition={{ delay: i * 0.12, duration: 0.7, ease: [0.16, 1, 0.3, 1] }} className={cn(sheet, 'absolute h-40 w-32')} style={{ left: `calc(50% - 64px + ${(i - 1) * 34}px)`, top: '14%' }}>
            <div className="mb-3 h-2 w-1/2 rounded bg-white/35" />
            <Lines className="[&>*:nth-child(n+6)]:hidden" />
          </motion.div>
        ))}
        <div className="absolute inset-x-12 bottom-14">
          <p className="mb-2 flex items-center gap-2 text-[13px] text-silver"><FileText className="size-3.5" />Contract.pdf</p>
          <div className="h-1 overflow-hidden rounded-full bg-line"><motion.div initial={{ width: 0 }} animate={{ width: '100%' }} transition={{ duration: 1.4, delay: 0.5, ease: 'easeInOut' }} className="h-full rounded-full bg-brass" /></div>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.8 }} className="mt-2.5 flex items-center gap-1.5 text-[13px] text-mint"><Check className="size-3.5" />Indexed, 212 pages</motion.p>
        </div>
      </div>
    );
  if (step === 1)
    return (
      <div className="flex h-full flex-col justify-end gap-4 p-7">
        <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="ml-auto max-w-[80%] rounded-2xl rounded-br-sm bg-raised px-4 py-3 text-[15px]">What notice period applies if we end the contract early?</motion.p>
        <div className="rounded-2xl border border-brass/50 bg-surface p-2 shadow-glow">
          <div className="flex items-center gap-3 px-3 py-2.5">
            <span className="flex-1 text-[15px] text-bone">Ask about your documents<motion.span animate={{ opacity: [1, 0] }} transition={{ repeat: Infinity, duration: 0.9 }} className="ml-0.5 inline-block h-4 w-px translate-y-0.5 bg-brass" /></span>
            <span className="grid size-9 place-items-center rounded-lg bg-brass text-brass-ink">↑</span>
          </div>
        </div>
      </div>
    );
  if (step === 2)
    return (
      <div className="relative grid h-full place-items-center p-8">
        <div className={cn(sheet, 'w-[78%] max-w-sm')}>
          <div className="mb-4 h-2 w-2/5 rounded bg-white/35" />
          <Lines hits={[2, 5]} />
          <motion.div initial={{ top: '8%', opacity: 0 }} animate={{ top: ['8%', '78%'], opacity: [0, 1, 1, 0] }} transition={{ duration: 2.4, ease: 'easeInOut', repeat: Infinity, repeatDelay: 1 }} className="pointer-events-none absolute inset-x-6 h-12 border-y border-brass/70 bg-gradient-to-b from-transparent via-brass/15 to-transparent" />
        </div>
        <div className="absolute bottom-8 left-8 flex gap-2 text-xs text-silver"><span className="rounded-full border border-line-strong px-2.5 py-1">By meaning</span><span className="rounded-full border border-line-strong px-2.5 py-1">By exact words</span></div>
      </div>
    );
  return (
    <div className="flex h-full flex-col justify-center gap-5 p-7">
      <p className="font-serif text-[1.15rem] leading-relaxed text-bone">Either party may end the contract with 60 days written notice<CitationMarker n={1} active /></p>
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.6, ease: [0.16, 1, 0.3, 1] }} className="rounded-lg bg-frost p-5 font-serif text-[14px] leading-[1.7] text-graphite shadow-3">
        <p className="mb-1.5 font-sans text-[11px] font-semibold text-graphite-soft">Contract.pdf · page 38</p>
        Termination. Either party may end this agreement <span className="mark-brass">with 60 days written notice</span> to the other party.
      </motion.div>
      <p className="flex items-center gap-2 text-[13px] text-silver"><span className="size-1.5 rounded-full bg-mint" />Quote found on the page</p>
    </div>
  );
}

function Frame({ children }: { children: ReactNode }) {
  return <div className="relative h-full overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-3">{children}</div>;
}

export function HowItWorks() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const [active, setActive] = useState(0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 55%', 'end 65%'] });
  useMotionValueEvent(scrollYProgress, 'change', (v) => setActive(Math.min(STEPS.length - 1, Math.max(0, Math.floor(v * STEPS.length)))));
  const glowY = useTransform(scrollYProgress, [0, 1], [-60, 60]);
  const frameY = useTransform(scrollYProgress, [0, 1], [18, -18]);

  return (
    <section id="how" className="px-5 py-28 sm:px-8 sm:py-36">
      <div className="mx-auto max-w-7xl">
        <h2 className="max-w-3xl font-display text-[clamp(2rem,4.2vw,3.6rem)] font-semibold leading-[1.03] tracking-[-0.03em]">From a pile of PDFs to an answer you can check.</h2>

        <div ref={ref} className="mt-16 grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-20">
          <div className="relative">
            <div aria-hidden className="absolute bottom-6 left-[19px] top-6 w-px bg-line">
              <motion.div className="h-full origin-top bg-brass" style={{ scaleY: reduce ? 1 : scrollYProgress }} />
            </div>
            <ol>
              {STEPS.map((s, i) => (
                <li key={s.title} className="relative pb-20 last:pb-0 lg:min-h-[58vh]">
                  <div className="flex gap-6">
                    <span className={cn('relative z-10 grid size-10 shrink-0 place-items-center rounded-full border bg-ink font-display text-sm font-semibold transition-colors duration-300', active >= i ? 'border-brass text-brass' : 'border-line-strong text-stone')}>{i + 1}</span>
                    <div className={cn('pt-1.5 transition-opacity duration-300 lg:opacity-40', active === i && 'lg:opacity-100')}>
                      <h3 className="flex items-center gap-3 font-display text-2xl font-semibold tracking-tight"><s.icon className="size-5 text-brass" aria-hidden />{s.title}</h3>
                      <p className="mt-3 max-w-md text-[1.05rem] leading-relaxed text-silver">{s.text}</p>
                      <div className="mt-6 h-72 max-w-md lg:hidden"><Frame><Scene step={i} /></Frame></div>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="relative hidden lg:block">
            <div className="sticky top-28 h-[30rem]">
              <motion.div aria-hidden style={{ y: reduce ? 0 : glowY }} className="absolute -inset-10 -z-10 bg-[radial-gradient(50%_50%_at_50%_50%,rgb(232_182_74/0.12),transparent_70%)]" />
              <motion.div style={{ y: reduce ? 0 : frameY }} className="h-full">
                <Frame>
                  <motion.div key={active} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }} className="h-full">
                    <Scene step={active} />
                  </motion.div>
                </Frame>
              </motion.div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
