import type { ReactNode } from 'react';

export function Prose({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <article className="text-silver">
      <h1 className="text-4xl font-semibold tracking-tight text-bone">{title}</h1>
      <p className="mt-2 text-sm text-stone">Last updated {updated}</p>
      <div className="mt-10 space-y-10 leading-relaxed [&_h2]:mb-3 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-bone [&_li]:mt-2 [&_p+p]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">{children}</div>
    </article>
  );
}
