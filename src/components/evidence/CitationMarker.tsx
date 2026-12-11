import { cn } from '@/lib/utils';

/** The small numbered mark that ties a statement to its source. */
export function CitationMarker({
  n,
  active,
  onClick,
  onHover,
  label,
  className,
}: {
  n: number;
  active?: boolean;
  onClick?: () => void;
  onHover?: (hovering: boolean) => void;
  label?: string;
  className?: string;
}) {
  const classes = cn(
    'mx-[3px] inline-grid size-[1.35em] min-w-[1.35em] -translate-y-[0.12em] place-items-center rounded-[0.45em] align-baseline font-sans text-[0.68em] font-semibold tabular-nums leading-none transition-[background-color,color,transform,box-shadow] duration-150',
    active ? 'bg-brass text-brass-ink shadow-glow' : 'bg-brass/18 text-brass-hi ring-1 ring-inset ring-brass/35',
    onClick && 'cursor-pointer hover:bg-brass hover:text-brass-ink active:scale-95',
    className,
  );
  if (!onClick) return <span className={classes}>{n}</span>;
  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={() => onHover?.(true)}
      onMouseLeave={() => onHover?.(false)}
      onFocus={() => onHover?.(true)}
      onBlur={() => onHover?.(false)}
      aria-label={label ?? `Open source ${n}`}
      aria-pressed={active}
      className={classes}
    >
      {n}
    </button>
  );
}
