import Link from 'next/link';

/** Use `onPaper` where the background is light. */
export function Logo({ href = '/', onPaper = false }: { href?: string; onPaper?: boolean }) {
  return (
    <Link href={href} className={`font-display text-xl tracking-tight ${onPaper ? 'text-ink' : 'text-paper'}`}>
      Viral<span className="bg-highlight px-1 text-ink">Lens</span>
    </Link>
  );
}
