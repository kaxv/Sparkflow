'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { GoogleAuthProvider, onAuthStateChanged, signInWithEmailAndPassword, signInWithPopup } from 'firebase/auth';
import { getFirebaseAuth, missingFirebaseConfig } from '@/lib/firebase/client';
import { LoginSkeleton } from '@/components/Skeleton';

const field = 'h-11 w-full rounded-lg border border-slate-300 bg-white px-3 dark:border-slate-700 dark:bg-slate-900';

export default function LoginClient() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const missing = missingFirebaseConfig();
    if (missing.length) {
      setError(`Firebase setup is incomplete. Add in Cloudflare: ${missing.join(', ')}`);
      setReady(true);
      return undefined;
    }
    return onAuthStateChanged(getFirebaseAuth(), (user) => {
      if (user) router.replace('/scenarios');
      else setReady(true);
    });
  }, [router]);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Sign in failed');
    } finally {
      setBusy(false);
    }
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(() => signInWithEmailAndPassword(getFirebaseAuth(), email, password));
  };

  if (!ready) return <LoginSkeleton />;

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-4">
        <h1 className="text-2xl font-semibold">Sign in to Sparkflow</h1>
        {error && <p role="alert" className="break-words text-sm text-rose-600">{error}</p>}
        <form onSubmit={submit} className="space-y-3">
          <input className={field} type="email" required aria-label="Email" placeholder="Email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <input className={field} type="password" required aria-label="Password" placeholder="Password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <button className="h-11 w-full rounded-lg bg-indigo-600 font-medium text-white disabled:opacity-60" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        <button className={field} disabled={busy} onClick={() => void run(() => signInWithPopup(getFirebaseAuth(), new GoogleAuthProvider()))}>
          Continue with Google
        </button>
      </div>
    </main>
  );
}
