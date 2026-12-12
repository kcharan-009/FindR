'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Workspace } from '@/components/app/Workspace';
import { LogoMark } from '@/components/brand/Logo';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

export default function WorkspacePage() {
  const router = useRouter();
  const { session, ready } = useAuth();

  useEffect(() => { if (ready && !session) router.replace('/login'); }, [ready, session, router]);

  if (!ready || !session) return <main className="grid min-h-svh place-items-center bg-ink"><LogoMark size={36} className="animate-pulse" /></main>;

  return <Workspace authed email={session.user.email ?? 'Account'} onSignOut={() => void supabase().auth.signOut().then(() => router.replace('/'))}
      onDeleteAccount={async () => {
        await api('/me', { method: 'DELETE' });
        await supabase().auth.signOut({ scope: 'local' }).catch(() => {});
        router.replace('/');
      }}
    />;
}
