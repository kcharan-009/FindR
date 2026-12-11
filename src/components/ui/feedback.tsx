import { AlertTriangle } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function Skeleton({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn('relative overflow-hidden rounded-md bg-raised', className)}>
      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/[0.05] to-transparent" style={{ animation: 'fx-shimmer 1.6s ease-in-out infinite' }} />
    </div>
  );
}

/** Determinate when `value` is given (0 to 100), otherwise a sliding indeterminate bar. */
export function Progress({ value, label, className }: { value?: number; label: string; className?: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value === undefined ? undefined : Math.round(value)}
      className={cn('h-1 w-full overflow-hidden rounded-full bg-line', className)}
    >
      {value === undefined ? (
        <div className="h-full w-2/5 rounded-full bg-brass" style={{ animation: 'fx-indeterminate 1.3s var(--ease-in-out) infinite' }} />
      ) : (
        <div className="h-full rounded-full bg-brass transition-[width] duration-200 ease-out" style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
      )}
    </div>
  );
}

export type Tone = 'mint' | 'brass' | 'rose' | 'silver' | 'sky';
const TONES: Record<Tone, string> = {
  mint: 'bg-mint/12 text-mint ring-mint/25',
  brass: 'bg-brass/12 text-brass-hi ring-brass/30',
  rose: 'bg-rose/12 text-rose ring-rose/30',
  silver: 'bg-white/5 text-silver ring-white/10',
  sky: 'bg-sky/12 text-sky ring-sky/25',
};

export function Badge({ tone = 'silver', pulse, children, className }: { tone?: Tone; pulse?: boolean; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset', TONES[tone], className)}>
      {pulse && <span className="size-1.5 rounded-full bg-current" style={{ animation: 'fx-pulse-dot 1.4s ease-in-out infinite' }} />}
      {children}
    </span>
  );
}

export function EmptyState({ icon, title, children, action }: { icon: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center px-4 py-14 text-center">
      <div className="grid size-12 place-items-center rounded-xl border border-line-strong bg-raised text-brass [&_svg]:size-5">{icon}</div>
      <h2 className="mt-5 text-lg font-semibold tracking-tight">{title}</h2>
      {children && <p className="mt-2 text-[15px] leading-relaxed text-silver">{children}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function ErrorState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div role="alert" className="flex items-start gap-3 rounded-lg border border-rose/30 bg-rose/8 p-4">
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-rose" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-bone">{title}</p>
        {children && <p className="mt-1 text-sm text-silver">{children}</p>}
        {action && <div className="mt-3">{action}</div>}
      </div>
    </div>
  );
}
