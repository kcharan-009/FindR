import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { FileText } from 'lucide-react';
import Link from 'next/link';
import { Logo } from '@/components/brand/Logo';
import { author } from '@/lib/site';

const LINKS = [
  ['How it works', '/#how'],
  ['Privacy', '/privacy'],
  ['Terms', '/terms'],
  ['Sign in', '/login'],
] as const;

/** Server component: the resume link only appears when the file has been added to /public. */
export function SiteFooter() {
  const hasResume = existsSync(join(process.cwd(), 'public', author.resumeFile));
  return (
    <footer className="border-t border-line px-5 py-12 sm:px-8">
      <div className="mx-auto flex max-w-7xl flex-col justify-between gap-8 sm:flex-row sm:items-end">
        <div>
          <Logo size={22} />
          <p className="mt-3 text-sm text-stone">Your documents. Searchable, understandable, verifiable.</p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-7 gap-y-2 text-sm text-silver">
          {LINKS.map(([label, href]) => (
            <Link key={href} href={href} className="transition-colors hover:text-bone">{label}</Link>
          ))}
        </nav>
      </div>
      <div className="mx-auto mt-10 flex max-w-7xl flex-col gap-3 border-t border-line pt-6 text-[13px] text-stone sm:flex-row sm:items-center sm:justify-between">
        <p>© {new Date().getFullYear()} FINDR. Answers come only from the documents you upload.</p>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>Designed and built by <span className="font-medium text-silver">{author.name}</span></span>
          {hasResume && (
            <a href={`/${author.resumeFile}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 rounded-md text-brass transition-colors hover:text-brass-hi">
              <FileText className="size-3.5" aria-hidden /> View resume (PDF)
            </a>
          )}
        </p>
      </div>
    </footer>
  );
}
