'use client';

import * as RadixDialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export const Dialog = RadixDialog.Root;
export const DialogTrigger = RadixDialog.Trigger;
export const DialogClose = RadixDialog.Close;

function Overlay() {
  return <RadixDialog.Overlay className="fx-overlay fixed inset-0 z-50 bg-void/75 backdrop-blur-[2px]" />;
}

/** A centred dialog for confirmations and short forms. */
export function DialogContent({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <RadixDialog.Portal>
      <Overlay />
      <RadixDialog.Content
        className={cn(
          'fx-pop fixed left-1/2 top-1/2 z-50 w-[calc(100vw-2rem)] max-w-md rounded-xl border border-line-strong bg-surface p-6 shadow-3',
          className,
        )}
      >
        <RadixDialog.Title className="text-lg font-semibold tracking-tight text-bone">{title}</RadixDialog.Title>
        {description ? (
          <RadixDialog.Description className="mt-2 text-[15px] leading-relaxed text-silver">{description}</RadixDialog.Description>
        ) : (
          <RadixDialog.Description className="sr-only">{title}</RadixDialog.Description>
        )}
        <div className="mt-5">{children}</div>
      </RadixDialog.Content>
    </RadixDialog.Portal>
  );
}

/** A panel that slides in from an edge. Used for mobile navigation and the source inspector on small screens. */
export function Sheet({
  title,
  side = 'right',
  children,
  className,
  hideTitle,
}: {
  title: string;
  side?: 'left' | 'right';
  children: ReactNode;
  className?: string;
  hideTitle?: boolean;
}) {
  return (
    <RadixDialog.Portal>
      <Overlay />
      <RadixDialog.Content
        aria-describedby={undefined}
        className={cn(
          'fixed inset-y-0 z-50 flex w-[min(92vw,26rem)] flex-col border-line bg-surface shadow-3',
          side === 'left' ? 'fx-sheet-left left-0 border-r' : 'fx-sheet-right right-0 border-l',
          className,
        )}
      >
        <RadixDialog.Title className={hideTitle ? 'sr-only' : 'px-5 pt-5 text-lg font-semibold'}>{title}</RadixDialog.Title>
        {children}
        <RadixDialog.Close
          aria-label="Close"
          className="absolute right-3 top-3 grid size-8 place-items-center rounded-md text-silver hover:bg-raised hover:text-bone"
        >
          <X className="size-4" />
        </RadixDialog.Close>
      </RadixDialog.Content>
    </RadixDialog.Portal>
  );
}
