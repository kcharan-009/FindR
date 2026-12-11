'use client';

import { motion } from 'motion/react';
import { Library, LogOut, MessageSquarePlus, ScanSearch } from 'lucide-react';
import Link from 'next/link';
import { Logo } from '@/components/brand/Logo';
import { DropdownContent, DropdownItem, DropdownLabel, DropdownMenu, DropdownSeparator, DropdownTrigger } from '@/components/ui/dropdown';
import { cn } from '@/lib/utils';
import type { Conversation } from '@/shared/api';

export type View = 'research' | 'library';

interface Props {
  view: View;
  email: string;
  conversations: Conversation[];
  activeId: string | null;
  docCount: number;
  onView: (view: View) => void;
  onNewChat: () => void;
  onOpenChat: (id: string) => void;
  onSignOut: () => void;
}

export function Sidebar({ view, email, conversations, activeId, docCount, onView, onNewChat, onOpenChat, onSignOut }: Props) {
  const items = [
    { id: 'research' as const, label: 'Research', icon: ScanSearch },
    { id: 'library' as const, label: 'Library', icon: Library, badge: docCount || undefined },
  ];
  return (
    <div className="flex h-full min-h-0 flex-col bg-ink">
      <div className="flex h-14 shrink-0 items-center px-5"><Link href="/" aria-label="FINDR home"><Logo size={24} /></Link></div>

      <div className="px-3">
        <button
          onClick={onNewChat}
          className="flex w-full items-center gap-2.5 rounded-lg border border-line-strong bg-raised px-3 py-2.5 text-sm font-medium text-bone transition-[background-color,transform] duration-150 hover:bg-hover active:scale-[0.98]"
        >
          <MessageSquarePlus className="size-4 text-brass" aria-hidden />New research
        </button>
      </div>

      <nav aria-label="Workspace" className="mt-4 space-y-0.5 px-3">
        {items.map(({ id, label, icon: Icon, badge }) => {
          const active = view === id;
          return (
            <button key={id} onClick={() => onView(id)} aria-current={active ? 'page' : undefined}
              className={cn('relative flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors duration-150', active ? 'text-bone' : 'text-silver hover:bg-surface hover:text-bone')}>
              {active && <motion.span layoutId="nav-active" className="absolute inset-0 rounded-lg bg-raised" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
              {active && <motion.span layoutId="nav-bar" className="absolute -left-3 top-2 bottom-2 w-[3px] rounded-r bg-brass" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
              <Icon className="relative size-4" aria-hidden />
              <span className="relative flex-1 text-left">{label}</span>
              {badge !== undefined && <span className="relative text-xs text-stone">{badge}</span>}
            </button>
          );
        })}
      </nav>

      <div className="mt-6 min-h-0 flex-1 overflow-y-auto px-3">
        <p className="px-3 pb-2 text-xs font-medium text-stone">Recent</p>
        {conversations.length === 0 ? (
          <p className="px-3 text-[13px] leading-relaxed text-stone">Your questions will appear here.</p>
        ) : (
          <ul className="space-y-0.5">
            {conversations.map((c) => (
              <li key={c.id}>
                <button onClick={() => onOpenChat(c.id)} title={c.title} aria-current={activeId === c.id && view === 'research' ? 'true' : undefined}
                  className={cn('block w-full truncate rounded-lg px-3 py-2 text-left text-[13px] transition-colors', activeId === c.id && view === 'research' ? 'bg-surface text-bone' : 'text-silver hover:bg-surface hover:text-bone')}>
                  {c.title}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="shrink-0 border-t border-line p-3">
        <DropdownMenu>
          <DropdownTrigger asChild>
            <button className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-surface" aria-label="Account menu">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-raised text-sm font-semibold uppercase text-brass ring-1 ring-line-strong">{email[0] ?? '?'}</span>
              <span className="min-w-0 flex-1 truncate text-[13px] text-silver">{email}</span>
            </button>
          </DropdownTrigger>
          <DropdownContent side="top" align="start" className="w-60">
            <DropdownLabel>Signed in as</DropdownLabel>
            <p className="truncate px-2.5 pb-2 text-sm text-bone">{email}</p>
            <DropdownSeparator />
            <DropdownItem icon={<LogOut />} onSelect={onSignOut}>Sign out</DropdownItem>
          </DropdownContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
