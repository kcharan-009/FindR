'use client';

import { ArrowRight, CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { Logo } from '@/components/brand/Logo';
import { CitationMarker } from '@/components/evidence/CitationMarker';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const router = useRouter();
  const { session, ready } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const isLogin = mode === 'login';

  useEffect(() => { if (ready && session) router.replace('/app'); }, [ready, session, router]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    const auth = supabase().auth;
    const { data, error } = isLogin ? await auth.signInWithPassword({ email, password }) : await auth.signUp({ email, password });
    setBusy(false);
    if (error) setError(error.message);
    else if (!data.session) setNotice('Check your email to confirm your address, then sign in.');
  }

  return (
    <main className="grid min-h-svh bg-ink lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden overflow-hidden border-r border-line bg-void p-12 lg:flex lg:flex-col lg:justify-between">
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(70%_50%_at_30%_100%,rgb(232_182_74/0.12),transparent_70%)]" />
        <Link href="/" className="relative w-fit" aria-label="FINDR home"><Logo /></Link>
        <div className="relative max-w-md">
          <p className="font-serif text-[1.9rem] leading-[1.35] text-bone">
            Refunds are available within 30 days of delivery<CitationMarker n={1} active />
          </p>
          <div className="mt-6 rounded-lg border border-line bg-surface/70 p-4">
            <p className="text-xs text-silver">Source · page 4</p>
            <p className="mt-2 font-serif text-[15px] leading-relaxed text-silver">Customers may return any unused item <span className="mark-brass text-bone">within 30 days of the delivery date</span> and receive a full refund.</p>
          </div>
          <p className="mt-8 text-silver">Every answer shows the words it came from. Your documents stay private to you.</p>
        </div>
        <p className="relative text-sm text-stone">Find what matters.</p>
      </section>

      <section className="flex flex-col justify-center px-6 py-12 sm:px-16">
        <Link href="/" className="mb-12 w-fit lg:hidden" aria-label="FINDR home"><Logo /></Link>
        <div className="w-full max-w-sm">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{isLogin ? 'Welcome back' : 'Create your account'}</h1>
          <p className="mt-2 text-silver">{isLogin ? 'Sign in to continue to your documents.' : 'Start asking questions about your documents.'}</p>
          <form onSubmit={submit} className="mt-8 space-y-5" noValidate={false}>
            <div>
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" required minLength={8} autoComplete={isLogin ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} aria-describedby="pw-hint" />
              {!isLogin && <p id="pw-hint" className="mt-1.5 text-xs text-stone">At least 8 characters.</p>}
            </div>
            {error && <p role="alert" className="rounded-md border border-rose/30 bg-rose/8 px-3 py-2.5 text-sm text-rose">{error}</p>}
            {notice && <p role="status" className="flex items-start gap-2 rounded-md border border-mint/30 bg-mint/8 px-3 py-2.5 text-sm text-mint"><CheckCircle2 className="mt-0.5 size-4 shrink-0" />{notice}</p>}
            <Button type="submit" variant="primary" size="lg" loading={busy} className="w-full">
              {isLogin ? 'Sign in' : 'Create account'}{!busy && <ArrowRight className="size-4" aria-hidden />}
            </Button>
          </form>
          {!isLogin && <p className="mt-5 text-xs leading-relaxed text-stone">Your documents are private to your account. Questions and the matching passages are sent to a language model to write answers. You can delete your account and all data at any time.</p>}
          <p className="mt-7 text-sm text-silver">
            {isLogin ? 'New to FINDR? ' : 'Already have an account? '}
            <Link href={isLogin ? '/register' : '/login'} className="font-medium text-brass underline-offset-4 hover:underline">{isLogin ? 'Create an account' : 'Sign in'}</Link>
          </p>
        </div>
      </section>
    </main>
  );
}
