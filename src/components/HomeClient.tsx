'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, type User } from 'firebase/auth';
import { getFirebaseAuth, missingFirebaseConfig } from '@/lib/firebase/client';
import { createScenario, subscribeScenarios } from '@/lib/scenarios/firestore';
import type { Scenario } from '@/lib/types';
import { PageSkeleton, Skeleton } from '@/components/ui/Skeleton';

const button = 'rounded-lg bg-indigo-600 px-4 py-2.5 font-medium text-white disabled:opacity-60';
const input = 'mt-1 w-full rounded-lg border border-slate-300 bg-transparent px-3 py-2.5 dark:border-slate-700';

function message(error: unknown): string {
  const code = (error as { code?: string } | null)?.code;
  if (code === 'auth/invalid-credential') return 'Wrong email or password.';
  if (code === 'auth/too-many-requests') return 'Too many attempts. Try again later.';
  return error instanceof Error ? error.message : 'Something went wrong.';
}

function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await signInWithEmailAndPassword(getFirebaseAuth(), email.trim(), password);
    } catch (e) {
      setError(message(e));
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-sm p-6 pt-24">
      <form onSubmit={submit} className="space-y-4">
        <h1 className="text-2xl font-semibold">Sign in to Sparkflow</h1>
        <label className="block text-sm">Email
          <input className={input} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="block text-sm">Password
          <input className={input} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
        <button className={`${button} w-full`} disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </main>
  );
}

function Dashboard({ user }: { user: User }) {
  const [scenarios, setScenarios] = useState<Scenario[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => subscribeScenarios(user.uid, setScenarios, (e) => {
    setError(message(e));
    setScenarios((current) => current ?? []);
  }), [user.uid]);

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Sparkflow</h1>
        <button className="text-sm underline" onClick={() => signOut(getFirebaseAuth()).catch((e) => setError(message(e)))}>Sign out</button>
      </header>
      {error && <p role="alert" className="text-rose-600">{error}</p>}
      <button className={button} onClick={() => createScenario(user.uid, 'Untitled scenario').catch((e) => setError(message(e)))}>
        Create scenario
      </button>
      {scenarios === null ? (
        <div aria-busy="true" aria-label="Loading scenarios" className="space-y-3">
          <Skeleton className="h-12" /><Skeleton className="h-12" /><Skeleton className="h-12" />
        </div>
      ) : scenarios.length === 0 ? (
        !error && <p>No scenarios yet. Create your first one.</p>
      ) : (
        <ul className="divide-y divide-slate-200 dark:divide-slate-800">
          {scenarios.map((s) => (
            <li key={s.id} className="flex justify-between py-3"><span>{s.name}</span><span>{s.status}</span></li>
          ))}
        </ul>
      )}
    </main>
  );
}

export default function HomeClient() {
  const [user, setUser] = useState<User | null | undefined>(undefined);

  const [missing] = useState(missingFirebaseConfig);
  const configured = missing.length === 0;

  useEffect(() => (configured ? onAuthStateChanged(getFirebaseAuth(), setUser) : undefined), [configured]);

  if (!configured) {
    return <p role="alert" className="p-6">Firebase config is missing: {missing.join(', ')}. Add these in the Worker under Settings, Variables and Secrets.</p>;
  }
  if (user === undefined) return <PageSkeleton />;
  return user ? <Dashboard key={user.uid} user={user} /> : <LoginForm />;
}
