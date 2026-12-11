'use client';

import * as Menu from '@radix-ui/react-dropdown-menu';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export const DropdownMenu = Menu.Root;
export const DropdownTrigger = Menu.Trigger;

export function DropdownContent({ className, children, ...props }: ComponentProps<typeof Menu.Content>) {
  return (
    <Menu.Portal>
      <Menu.Content
        sideOffset={6}
        align="end"
        className={cn(
          'fx-menu z-50 min-w-48 rounded-lg border border-line-strong bg-raised p-1 shadow-3 outline-none',
          className,
        )}
        {...props}
      >
        {children}
      </Menu.Content>
    </Menu.Portal>
  );
}

export function DropdownItem({
  icon,
  children,
  danger,
  className,
  ...props
}: ComponentProps<typeof Menu.Item> & { icon?: ReactNode; danger?: boolean }) {
  return (
    <Menu.Item
      className={cn(
        'flex cursor-pointer select-none items-center gap-2.5 rounded-md px-2.5 py-2 text-sm outline-none transition-colors data-[disabled]:pointer-events-none data-[disabled]:opacity-40',
        danger ? 'text-rose data-[highlighted]:bg-rose/10' : 'text-bone data-[highlighted]:bg-hover',
        className,
      )}
      {...props}
    >
      {icon && <span className="grid size-4 place-items-center text-silver [&_svg]:size-4">{icon}</span>}
      {children}
    </Menu.Item>
  );
}

export const DropdownSeparator = ({ className }: { className?: string }) => (
  <Menu.Separator className={cn('my-1 h-px bg-line', className)} />
);
export const DropdownLabel = ({ children }: { children: ReactNode }) => (
  <Menu.Label className="px-2.5 py-1.5 text-xs text-stone">{children}</Menu.Label>
);
