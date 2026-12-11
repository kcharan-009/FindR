'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { Logo } from './Logo';

export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const router = useRouter();
  const { session, ready } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const isLogin = mode === 'login';

  useEffect(() => {
    if (ready && session) router.replace('/app');
  }, [ready, session, router]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    const auth = supabase().auth;
    const { data, error } = isLogin
      ? await auth.signInWithPassword({ email, password })
      : await auth.signUp({ email, password });
    setBusy(false);
    if (error) setError(error.message);
    else if (!data.session) setNotice('Check your email to confirm your address, then sign in.');
  }

  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-paper p-12 text-ink lg:flex lg:flex-col lg:justify-between">
        <Logo onPaper />
        <div className="max-w-md">
          <p className="font-display text-4xl leading-tight">
            Every answer shows <mark className="bg-highlight px-1">the page</mark> it came from.
          </p>
          <p className="mt-6 text-ink/70">Private to you. Replaced versions never leak into answers. Deleted means gone.</p>
        </div>
        <p className="text-sm text-ink/50">A wrong answer is worse than no answer.</p>
      </section>
      <section className="flex flex-col justify-center px-6 py-12 sm:px-16">
        <div className="mb-10 lg:hidden"><Logo /></div>
        <h1 className="font-display text-3xl">{isLogin ? 'Welcome back' : 'Create your account'}</h1>
        <form onSubmit={submit} className="mt-8 flex max-w-sm flex-col gap-4">
          <label className="flex flex-col gap-1 text-sm text-paper/70">
            Email
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)}
              className="rounded-lg border border-paper/20 bg-ink-soft px-3 py-2.5 text-paper outline-none focus:border-highlight" />
          </label>
          <label className="flex flex-col gap-1 text-sm text-paper/70">
            Password
            <input type="password" required minLength={6} autoComplete={isLogin ? 'current-password' : 'new-password'}
              value={password} onChange={(e) => setPassword(e.target.value)}
              className="rounded-lg border border-paper/20 bg-ink-soft px-3 py-2.5 text-paper outline-none focus:border-highlight" />
          </label>
          {error && <p role="alert" className="text-sm text-coral">{error}</p>}
          {notice && <p role="status" className="text-sm text-teal">{notice}</p>}
          <button disabled={busy}
            className="rounded-lg bg-highlight px-4 py-2.5 font-medium text-ink transition hover:brightness-110 disabled:opacity-60">
            {busy ? 'One moment…' : isLogin ? 'Sign in' : 'Create account'}
          </button>
        </form>
        <p className="mt-6 text-sm text-paper/60">
          {isLogin ? 'New here? ' : 'Already have an account? '}
          <Link href={isLogin ? '/register' : '/login'} className="text-highlight underline-offset-4 hover:underline">
            {isLogin ? 'Create an account' : 'Sign in'}
          </Link>
        </p>
      </section>
    </main>
  );
}
