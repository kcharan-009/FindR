import { cn } from '@/lib/utils';

export type LogoTone = 'dark' | 'light' | 'mono';

const COLORS: Record<LogoTone, { letter: string; lens: string }> = {
  // For dark backgrounds
  dark: { letter: '#ece9e1', lens: '#e8b64a' },
  // For light backgrounds: the brass is deepened to keep its contrast
  light: { letter: '#121826', lens: '#b98a1f' },
  // One colour, for stamps and single-colour print
  mono: { letter: 'currentColor', lens: 'currentColor' },
};

/**
 * The FINDR mark: the letter F whose middle arm ends in a lens.
 * Reads as "the part of the page that was found".
 */
export function LogoMark({ size = 28, tone = 'dark', className }: { size?: number; tone?: LogoTone; className?: string }) {
  const { letter, lens } = COLORS[tone];
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden className={className}>
      <path
        d="M7.6 4h16.8a1.6 1.6 0 0 1 1.6 1.6v2.8a1.6 1.6 0 0 1-1.6 1.6H13.2v16.4a1.6 1.6 0 0 1-1.6 1.6H7.6A1.6 1.6 0 0 1 6 26.4V5.6A1.6 1.6 0 0 1 7.6 4Z"
        fill={letter}
      />
      <rect x="12" y="17.7" width="4" height="2.7" fill={lens} />
      <circle cx="20.2" cy="19" r="4.7" stroke={lens} strokeWidth="2.7" />
      <path d="M23.7 22.6 27.3 26.2" stroke={lens} strokeWidth="2.9" strokeLinecap="round" />
    </svg>
  );
}

/** Square app icon, used for the favicon and anywhere a contained mark is needed. */
export function LogoBadge({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <span
      className={cn('inline-grid place-items-center rounded-[28%] bg-void ring-1 ring-line-strong', className)}
      style={{ width: size, height: size }}
    >
      <LogoMark size={size * 0.68} tone="dark" />
    </span>
  );
}

export function Wordmark({ tone = 'dark', className }: { tone?: LogoTone; className?: string }) {
  return (
    <span
      className={cn(
        'font-display text-[1.05em] font-bold tracking-[0.1em]',
        tone === 'dark' && 'text-bone',
        tone === 'light' && 'text-graphite',
        className,
      )}
    >
      FINDR
    </span>
  );
}

/** Mark and wordmark together. */
export function Logo({ tone = 'dark', size = 26, className }: { tone?: LogoTone; size?: number; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5 text-[1.15rem] leading-none', className)}>
      <LogoMark size={size} tone={tone} />
      <Wordmark tone={tone} />
      <span className="sr-only"> home</span>
    </span>
  );
}
