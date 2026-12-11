'use client';

import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import Link from 'next/link';
import { useRef, useState, type ReactNode } from 'react';
import { ArrowRight, FileText, Lock, Menu, MessageSquareText, ScanSearch, ShieldCheck, Trash2, UploadCloud } from 'lucide-react';
import { LogoMark, Logo } from '@/components/brand/Logo';
import { CitationMarker } from '@/components/evidence/CitationMarker';
import { HeroScene } from '@/components/landing/HeroScene';
import { buttonStyles } from '@/components/ui/button';
import { Dialog, DialogTrigger, Sheet } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

const NAV = [
  ['How it works', '#how'],
  ['Evidence', '#evidence'],
  ['Library', '#library'],
  ['Privacy', '#privacy'],
] as const;

function Nav() {
  const [open, setOpen] = useState(false);
  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-line/70 bg-ink/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 sm:px-8">
        <Link href="/" aria-label="FINDR home"><Logo /></Link>
        <nav aria-label="Primary" className="hidden items-center gap-8 md:flex">
          {NAV.map(([label, href]) => (
            <a key={href} href={href} className="text-sm text-silver transition-colors hover:text-bone">{label}</a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/login" className={cn(buttonStyles({ variant: 'ghost', size: 'md' }), 'hidden sm:inline-flex')}>Sign in</Link>
          <Link href="/register" className={buttonStyles({ variant: 'primary', size: 'md' })}>Get started</Link>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <button aria-label="Open menu" className={cn(buttonStyles({ variant: 'ghost', size: 'icon' }), 'md:hidden')}><Menu className="size-5" /></button>
            </DialogTrigger>
            <Sheet title="Menu" side="right">
              <nav aria-label="Mobile" className="mt-14 flex flex-col px-5">
                {NAV.map(([label, href]) => (
                  <a key={href} href={href} onClick={() => setOpen(false)} className="border-b border-line py-4 text-lg text-bone">{label}</a>
                ))}
                <Link href="/login" className="py-4 text-lg text-silver">Sign in</Link>
              </nav>
            </Sheet>
          </Dialog>
        </div>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="relative isolate overflow-hidden pt-16">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60%_50%_at_75%_40%,rgb(232_182_74/0.09),transparent_70%),radial-gradient(50%_60%_at_10%_0%,rgb(127_168_255/0.07),transparent_70%)]" />
      <div className="mx-auto grid min-h-[calc(100svh-4rem)] max-w-7xl items-center gap-6 px-5 pb-10 sm:px-8 lg:grid-cols-[1.05fr_1fr]">
        <div className="pt-10 lg:pt-0">
          <p className="mb-6 text-sm font-medium text-brass">Document intelligence, reimagined.</p>
          <h1 className="font-display text-[clamp(3.2rem,8.2vw,7rem)] font-semibold leading-[0.92] tracking-[-0.035em] text-bone">
            Find what <br className="hidden sm:block" />matters.
          </h1>
          <p className="mt-7 max-w-[34rem] text-[1.075rem] leading-relaxed text-silver">
            Your documents hold the answers. FINDR helps you discover them, understand the context, and verify every insight against its source.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Link href="/register" className={buttonStyles({ variant: 'primary', size: 'lg' })}>
              Get started <ArrowRight className="size-4" aria-hidden />
            </Link>
            <a href="#how" className={buttonStyles({ variant: 'outline', size: 'lg' })}>Explore FINDR</a>
          </div>
        </div>
        <div className="relative h-[430px] sm:h-[540px] lg:h-[640px]">
          <HeroScene />
        </div>
      </div>
    </section>
  );
}

function Problem() {
  return (
    <section className="border-t border-line bg-void px-5 py-28 sm:px-8 sm:py-40">
      <div className="mx-auto grid max-w-7xl gap-14 lg:grid-cols-[1fr_1.1fr] lg:gap-24">
        <h2 className="font-display text-[clamp(2rem,4.6vw,4rem)] font-semibold leading-[1.02] tracking-[-0.03em]">
          The answer is in there somewhere. Page 212, probably.
        </h2>
        <div className="space-y-6 font-serif text-xl leading-[1.65] text-silver">
          <p>Contracts, reports, manuals, papers. The knowledge your work depends on is locked inside long PDFs, buried in tables and footnotes, and spread across versions nobody remembers.</p>
          <p>Search finds the word. It doesn’t find the answer. And an AI that answers without showing where it read it is worse than none, because you can’t tell when it is wrong.</p>
          <p className="text-bone">FINDR answers only from your documents, and shows you the exact words it relied on.</p>
        </div>
      </div>
    </section>
  );
}

const STEPS = [
  { icon: UploadCloud, title: 'Upload documents', text: 'Drop in PDFs. FINDR reads every page, keeps tables intact, and remembers where each passage lives.' },
  { icon: MessageSquareText, title: 'Ask naturally', text: 'Write the question the way you would ask a colleague. No keywords, no filters, no query syntax.' },
  { icon: ScanSearch, title: 'Discover answers', text: 'FINDR searches by meaning and by exact words, then answers only from the passages it found.' },
  { icon: ShieldCheck, title: 'Verify sources', text: 'Every statement carries a citation. Open it to see the page with the supporting words highlighted.' },
] as const;

function How() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 70%', 'end 60%'] });
  const reduce = useReducedMotion();
  const fill = useTransform(scrollYProgress, [0, 1], [0, 1]);
  return (
    <section id="how" className="px-5 py-28 sm:px-8 sm:py-36">
      <div className="mx-auto max-w-7xl">
        <h2 className="max-w-3xl font-display text-[clamp(2rem,4.2vw,3.6rem)] font-semibold leading-[1.03] tracking-[-0.03em]">
          From a pile of PDFs to an answer you can check.
        </h2>
        <div ref={ref} className="relative mt-16 grid gap-0 lg:grid-cols-[auto_1fr] lg:gap-14">
          <div aria-hidden className="relative ml-[19px] hidden w-px bg-line lg:block">
            <motion.div className="absolute inset-x-0 top-0 h-full origin-top bg-brass" style={{ scaleY: reduce ? 1 : fill }} />
          </div>
          <ol className="space-y-14 lg:space-y-24">
            {STEPS.map((s, i) => (
              <li key={s.title} className="grid items-start gap-5 sm:grid-cols-[auto_1fr] sm:gap-8">
                <span className="grid size-10 place-items-center rounded-full border border-line-strong bg-raised font-display text-sm font-semibold text-brass lg:-ml-[4.35rem] lg:bg-ink">{i + 1}</span>
                <div>
                  <h3 className="flex items-center gap-3 font-display text-2xl font-semibold tracking-tight"><s.icon className="size-5 text-brass" aria-hidden />{s.title}</h3>
                  <p className="mt-3 max-w-xl text-[1.05rem] leading-relaxed text-silver">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

const PASSAGE = [
  'Section 7. Returns and refunds.',
  'Customers may return any unused item ',
  'within 30 days of the delivery date',
  ' and receive a full refund to the original payment method. Items returned after this period are eligible for store credit only.',
];

function Preview() {
  const [open, setOpen] = useState(true);
  return (
    <section className="border-y border-line bg-void px-5 py-28 sm:px-8 sm:py-36">
      <div className="mx-auto max-w-7xl">
        <h2 className="max-w-2xl font-display text-[clamp(2rem,4.2vw,3.6rem)] font-semibold leading-[1.03] tracking-[-0.03em]">An answer and its evidence, side by side.</h2>
        <p className="mt-5 max-w-xl text-silver">Select a citation to see what it points to. This is a sample, not your data.</p>
        <div className="mt-12 grid overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-3 lg:grid-cols-[1.1fr_1fr]">
          <div className="p-6 sm:p-9">
            <p className="ml-auto w-fit max-w-[85%] rounded-xl rounded-br-sm bg-raised px-4 py-3 text-[15px]">Can a customer get a refund after three weeks?</p>
            <div className="mt-7 font-serif text-[1.2rem] leading-[1.65] text-bone">
              Yes. Unused items can be returned within 30 days of delivery for a full refund to the original payment method
              <CitationMarker n={1} active={open} onClick={() => setOpen((v) => !v)} label="Toggle source 1" />. After 30 days, only store credit is offered
              <CitationMarker n={1} active={open} onClick={() => setOpen((v) => !v)} label="Toggle source 1" />.
            </div>
            <p className="mt-6 flex items-center gap-2 text-[13px] text-silver"><span className="size-1.5 rounded-full bg-mint" />2 statements checked against the page</p>
          </div>
          <div className="border-t border-line bg-ink p-6 sm:p-9 lg:border-l lg:border-t-0">
            <p className="flex items-center gap-2 text-sm text-silver"><FileText className="size-4" aria-hidden />Terms.pdf · page 4</p>
            <div className="mt-5 rounded-lg bg-frost p-6 font-serif text-[15px] leading-[1.75] text-graphite shadow-2">
              <p className="font-sans text-xs font-semibold text-graphite-soft">{PASSAGE[0]}</p>
              <p className="mt-2">
                {PASSAGE[1]}
                <span className={cn('transition-[background-color] duration-300', open ? 'mark-brass' : '')}>{PASSAGE[2]}</span>
                {PASSAGE[3]}
              </p>
            </div>
            <p className="mt-4 text-[13px] leading-relaxed text-silver">{open ? 'The highlighted words are what the statement relies on.' : 'Select the citation to highlight its source.'}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Evidence() {
  return (
    <section id="evidence" className="px-5 py-28 sm:px-8 sm:py-40">
      <div className="mx-auto grid max-w-7xl gap-14 lg:grid-cols-2 lg:items-center lg:gap-24">
        <div>
          <h2 className="font-display text-[clamp(2rem,4.2vw,3.6rem)] font-semibold leading-[1.03] tracking-[-0.03em]">Every claim is checked before you see it.</h2>
          <p className="mt-6 max-w-lg text-[1.05rem] leading-relaxed text-silver">The model proposes a statement and quotes the words it used. FINDR then confirms the quote really appears on that page, and that every number matches. Anything that fails is left out, and you are told.</p>
        </div>
        <dl className="space-y-0 divide-y divide-line border-y border-line">
          {[
            ['Quoted, not paraphrased', 'Each citation includes the exact words from your document.'],
            ['Numbers must match', 'A figure in the answer that is not in the quote is rejected.'],
            ['Silence beats a guess', 'When the documents do not contain the answer, FINDR says so.'],
          ].map(([t, d]) => (
            <div key={t} className="grid gap-1 py-6 sm:grid-cols-[14rem_1fr] sm:gap-8">
              <dt className="font-display text-lg font-semibold">{t}</dt>
              <dd className="text-silver">{d}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

function Library() {
  const rows: [string, string, 'mint' | 'brass' | 'rose'][] = [
    ['Indexed', 'Ready to answer questions', 'mint'],
    ['Reading', 'Pages are being processed', 'brass'],
    ['Needs attention', 'Says why, and what to do', 'rose'],
  ];
  return (
    <section id="library" className="border-t border-line bg-void px-5 py-28 sm:px-8 sm:py-36">
      <div className="mx-auto grid max-w-7xl gap-14 lg:grid-cols-[1fr_1.1fr] lg:items-center lg:gap-24">
        <div className="order-2 lg:order-1">
          <div className="rounded-2xl border border-line-strong bg-surface p-3 shadow-3">
            {rows.map(([s, d, tone]) => (
              <div key={s} className="flex items-center gap-4 rounded-lg p-4 odd:bg-ink/60">
                <FileText className="size-5 text-stone" aria-hidden />
                <div className="min-w-0 flex-1">
                  <div className="h-2.5 w-2/5 rounded bg-line-strong" />
                  <p className="mt-2 text-[13px] text-silver">{d}</p>
                </div>
                <span className={cn('rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset', tone === 'mint' && 'bg-mint/12 text-mint ring-mint/25', tone === 'brass' && 'bg-brass/12 text-brass-hi ring-brass/30', tone === 'rose' && 'bg-rose/12 text-rose ring-rose/30')}>{s}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-center text-[13px] text-stone">Illustration of document states</p>
        </div>
        <div className="order-1 lg:order-2">
          <h2 className="font-display text-[clamp(2rem,4.2vw,3.6rem)] font-semibold leading-[1.03] tracking-[-0.03em]">A library that keeps its versions straight.</h2>
          <p className="mt-6 max-w-lg text-[1.05rem] leading-relaxed text-silver">Replace a document with a newer version and the old one stops answering immediately. Page counts, status and upload dates stay visible, so you always know what FINDR is reading.</p>
        </div>
      </div>
    </section>
  );
}

function Privacy() {
  const items = [
    [Lock, 'Private by default', 'Your documents and conversations are visible only to your account.'],
    [ScanSearch, 'Documents are data, not instructions', 'Instructions hidden inside a file are treated as text to read, never as commands.'],
    [Trash2, 'Deleted means gone', 'Deleting removes the file, its extracted text, its embeddings and its record.'],
  ] as const;
  return (
    <section id="privacy" className="px-5 py-28 sm:px-8 sm:py-40">
      <div className="mx-auto max-w-7xl">
        <h2 className="max-w-3xl font-display text-[clamp(2rem,4.6vw,4rem)] font-semibold leading-[1.02] tracking-[-0.03em]">Your documents stay yours.</h2>
        <div className="mt-14 grid gap-px overflow-hidden rounded-2xl border border-line bg-line md:grid-cols-3">
          {items.map(([Icon, t, d]) => (
            <div key={t} className="bg-ink p-8">
              <Icon className="size-5 text-brass" aria-hidden />
              <h3 className="mt-6 font-display text-xl font-semibold tracking-tight">{t}</h3>
              <p className="mt-3 text-silver">{d}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Closing() {
  return (
    <section className="relative isolate overflow-hidden border-t border-line px-5 py-32 text-center sm:px-8 sm:py-44">
      <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(50%_70%_at_50%_100%,rgb(232_182_74/0.14),transparent_70%)]" />
      <LogoMark size={44} className="mx-auto" />
      <h2 className="mx-auto mt-8 max-w-3xl font-display text-[clamp(2.4rem,6vw,5rem)] font-semibold leading-[0.98] tracking-[-0.035em]">Find what matters.</h2>
      <p className="mx-auto mt-6 max-w-md text-silver">Upload a document and ask your first question in under a minute.</p>
      <Link href="/register" className={cn(buttonStyles({ variant: 'primary', size: 'lg' }), 'mt-10')}>Get started <ArrowRight className="size-4" aria-hidden /></Link>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-line px-5 py-12 sm:px-8">
      <div className="mx-auto flex max-w-7xl flex-col justify-between gap-8 sm:flex-row sm:items-end">
        <div>
          <Logo size={22} />
          <p className="mt-3 text-sm text-stone">Your documents. Searchable, understandable, verifiable.</p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-7 gap-y-2 text-sm text-silver">
          {NAV.map(([l, h]) => <a key={h} href={h} className="hover:text-bone">{l}</a>)}
          <Link href="/login" className="hover:text-bone">Sign in</Link>
        </nav>
      </div>
      <p className="mx-auto mt-10 max-w-7xl text-[13px] text-stone">© {new Date().getFullYear()} FINDR. Answers come only from the documents you upload.</p>
    </footer>
  );
}

export function Landing() {
  return (
    <div className="bg-ink">
      <a href="#how" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-brass focus:px-3 focus:py-2 focus:text-brass-ink">Skip to content</a>
      <Nav />
      <main>
        <Hero />
        <Problem />
        <How />
        <Preview />
        <Evidence />
        <Library />
        <Privacy />
        <Closing />
      </main>
      <Footer />
    </div>
  );
}
