'use client';

import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from 'motion/react';
import Link from 'next/link';
import { useRef } from 'react';
import { Logo } from './Logo';

/** A sheet of paper with lines of "text", used as scenery. */
function Sheet({ y, rotate, className, lines = 9, marked }: { y: MotionValue<number>; rotate: number; className: string; lines?: number; marked?: number }) {
  return (
    <motion.div style={{ y, rotate }} aria-hidden className={`absolute rounded-md bg-paper p-6 shadow-2xl ${className}`}>
      <div className="mb-5 h-3 w-1/3 rounded bg-ink/70" />
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className="relative mb-3 h-2 rounded bg-ink/15" style={{ width: `${70 + ((i * 13) % 30)}%` }}>
          {i === marked && <div className="absolute inset-y-[-3px] left-0 w-3/4 rounded-sm bg-highlight/70" />}
        </div>
      ))}
    </motion.div>
  );
}

function Hero() {
  const reduce = useReducedMotion();
  const { scrollY } = useScroll();
  const far = useTransform(scrollY, [0, 800], [0, reduce ? 0 : -120]);
  const mid = useTransform(scrollY, [0, 800], [0, reduce ? 0 : -260]);
  const near = useTransform(scrollY, [0, 800], [0, reduce ? 0 : -460]);
  const text = useTransform(scrollY, [0, 500], [0, reduce ? 0 : 90]);
  const fade = useTransform(scrollY, [0, 500], [1, reduce ? 1 : 0.2]);

  return (
    <section className="relative flex min-h-screen items-center overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(60%_50%_at_70%_30%,rgba(31,167,154,0.18),transparent),radial-gradient(40%_40%_at_20%_80%,rgba(255,182,39,0.10),transparent)]" />
      <Sheet y={far} rotate={-8} marked={3} className="right-[6%] top-[14%] hidden h-80 w-60 opacity-40 lg:block" />
      <Sheet y={mid} rotate={5} marked={5} className="right-[18%] top-[30%] hidden h-96 w-72 opacity-80 lg:block" lines={11} />
      <Sheet y={near} rotate={-3} marked={2} className="right-[2%] top-[52%] hidden h-72 w-56 lg:block" lines={7} />
      <motion.div style={{ y: text, opacity: fade }} className="relative z-10 mx-auto w-full max-w-6xl px-6 lg:[&>*]:max-w-[50%]">
        <motion.h1 initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="max-w-3xl font-display text-5xl leading-[1.05] sm:text-6xl xl:text-7xl">
          Ask your documents.{' '}
          <span className="relative inline-block">
            <motion.span initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.7, duration: 0.7, ease: 'easeOut' }}
              style={{ originX: 0 }} className="absolute inset-0 -z-10 bg-highlight" />
            <span className="px-2 text-ink">See the page</span>
          </span>{' '}
          that answers.
        </motion.h1>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5, duration: 0.8 }} className="mt-8 max-w-xl text-lg text-paper/70">
          Upload contracts, policies and manuals. Get answers with the exact words and page they come from. If the answer isn’t there, we say so.
        </motion.p>
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9 }} className="mt-10 flex flex-wrap gap-4">
          <Link href="/register" className="rounded-xl bg-highlight px-7 py-3.5 font-medium text-ink transition hover:-translate-y-0.5 hover:brightness-110">Get started free</Link>
          <a href="#how" className="rounded-xl border border-paper/25 px-7 py-3.5 transition hover:border-paper/60">See how it works</a>
        </motion.div>
      </motion.div>
    </section>
  );
}

const STEPS = [
  { title: 'Upload', body: 'Drop in long PDFs, tables and all. Each page is read and kept in order.' },
  { title: 'Ask', body: 'Use plain language. We search by meaning and by exact words, so numbers and names are found too.' },
  { title: 'Verify', body: 'Every statement carries a quote. We check it is really on the page before showing it to you.' },
];

function Lens() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const bar = useTransform(scrollYProgress, [0.25, 0.6], [0, 1]);
  const chip = useTransform(scrollYProgress, [0.55, 0.7], [0, 1]);
  const lift = useTransform(scrollYProgress, [0, 1], [60, reduce ? 60 : -40]);
  const step = useTransform(scrollYProgress, [0, 0.33, 0.66, 1], [0, 0, 1, 2]);

  return (
    <section id="how" ref={ref} className="relative h-[260vh]">
      <div className="sticky top-0 mx-auto grid h-screen max-w-6xl items-center gap-12 px-6 md:grid-cols-2">
        <div>
          <p className="text-sm uppercase tracking-widest text-teal">How it works</p>
          <ol className="mt-6 space-y-8">
            {STEPS.map((item, i) => <StepItem key={item.title} index={i} progress={step} {...item} />)}
          </ol>
        </div>
        <motion.div style={{ y: lift }} className="relative mx-auto w-full max-w-md rounded-md bg-paper p-8 text-ink shadow-2xl">
          <p className="text-xs uppercase tracking-widest text-ink/50">Services Agreement · page 4</p>
          <p className="mt-4 font-display text-lg leading-relaxed">
            The customer may cancel at any time.{' '}
            <span className="relative">
              <motion.span style={{ scaleX: reduce ? 1 : bar, originX: 0 }} className="absolute inset-x-0 inset-y-0 -z-0 bg-highlight/70" />
              <span className="relative">Refunds are paid within 14 days of the request.</span>
            </span>{' '}
            Annual plans cannot be refunded after 30 days.
          </p>
          <motion.div style={{ opacity: reduce ? 1 : chip, y: useTransform(chip, [0, 1], [12, 0]) }} className="mt-6 rounded-xl bg-ink p-4 text-paper">
            <p className="text-sm text-paper/60">How long do refunds take?</p>
            <p className="mt-1 font-display">
              Refunds are paid within 14 days.{' '}
              <span className="inline-flex size-5 items-center justify-center rounded-full bg-highlight text-xs font-semibold text-ink">1</span>
            </p>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}

function StepItem({ index, progress, title, body }: { index: number; progress: MotionValue<number>; title: string; body: string }) {
  const opacity = useTransform(progress, (value) => (Math.round(value) === index ? 1 : 0.35));
  return (
    <motion.li style={{ opacity }} className="flex gap-5">
      <span className="font-display text-4xl text-highlight">{index + 1}</span>
      <div>
        <h3 className="font-display text-2xl">{title}</h3>
        <p className="mt-1 max-w-sm text-paper/70">{body}</p>
      </div>
    </motion.li>
  );
}

const PROMISES = [
  { title: 'Private to you', body: 'Your documents and answers are only ever visible to your account.' },
  { title: 'New versions replace old', body: 'Upload a newer file and answers come from it alone. The old one is removed.' },
  { title: 'No guessing', body: 'If the documents don’t say, you get “not found”, not a plausible invention.' },
  { title: 'Deleted means gone', body: 'Deleting removes the file, its text, its search data and any answers built on it.' },
];

function Promises() {
  return (
    <section className="mx-auto max-w-6xl px-6 py-32">
      <h2 className="max-w-xl font-display text-4xl sm:text-5xl">Built for answers you can act on.</h2>
      <div className="mt-14 grid gap-5 sm:grid-cols-2">
        {PROMISES.map((p, i) => (
          <motion.div key={p.title} initial={{ opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-80px' }}
            transition={{ duration: 0.6, delay: (i % 2) * 0.12 }} className="rounded-2xl border border-paper/10 bg-ink-soft p-8">
            <h3 className="font-display text-2xl">{p.title}</h3>
            <p className="mt-3 text-paper/70">{p.body}</p>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

export function Landing() {
  return (
    <>
      <header className="fixed inset-x-0 top-0 z-30 flex items-center justify-between bg-gradient-to-b from-ink to-transparent px-6 py-5">
        <Logo />
        <nav className="flex items-center gap-5 text-sm">
          <Link href="/login" className="text-paper/80 hover:text-paper">Sign in</Link>
          <Link href="/register" className="rounded-lg bg-paper px-4 py-2 font-medium text-ink">Get started</Link>
        </nav>
      </header>
      <main>
        <Hero />
        <Lens />
        <Promises />
        <section className="px-6 pb-32 text-center">
          <h2 className="font-display text-4xl sm:text-5xl">Stop searching. Start asking.</h2>
          <Link href="/register" className="mt-8 inline-block rounded-xl bg-highlight px-8 py-4 font-medium text-ink transition hover:-translate-y-0.5">Create your free account</Link>
        </section>
      </main>
      <footer className="border-t border-paper/10 px-6 py-8 text-center text-sm text-paper/50">ViralLens · a take-home project</footer>
    </>
  );
}
