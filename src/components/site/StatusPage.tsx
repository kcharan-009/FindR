import type { ReactNode } from 'react';

/** Shared look for error and not-found screens. */
export function StatusPage({ code, title, children, actions }: { code: string; title: string; children: ReactNode; actions: ReactNode }) {
  return (
    <section className="grid min-h-[60vh] place-items-center py-10">
      <div className="max-w-lg">
        <p className="font-serif text-7xl italic text-brass sm:text-8xl" aria-hidden>{code}</p>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
        <div className="mt-3 text-pretty leading-relaxed text-silver">{children}</div>
        <div className="mt-8 flex flex-wrap gap-3">{actions}</div>
      </div>
    </section>
  );
}
