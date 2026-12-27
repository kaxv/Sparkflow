'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Zap } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [allowSignups, setAllowSignups] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    let unsub: (() => void) | undefined;

    fetch('/api/auth/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { allow_public_signups?: boolean } | null) => {
        if (active && d && typeof d.allow_public_signups === 'boolean') {
          setAllowSignups(d.allow_public_signups);
        }
      })
      .catch(() => {});

    // Silently restore session cookie if Firebase persisted user exists
    void (async () => {
      try {
        const { getFirebaseAuth } = await import('@/lib/firebase/client');
        if (!active) return;
        const auth = getFirebaseAuth();
        unsub = auth.onAuthStateChanged(async (user) => {
          if (!user || !active) return;
          try {
            const idToken = await user.getIdToken(true);
            const res = await fetch('/api/auth/session', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ idToken }),
            });
            if (res.ok && active) {
              router.replace('/dashboard');
              router.refresh();
            }
          } catch {
            // ignore
          }
        });
      } catch {
        // ignore client init error during hydration
      }
    })();

    return () => {
      active = false;
      unsub?.();
    };
  }, [router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const [
        {
          createUserWithEmailAndPassword,
          deleteUser,
          signInWithEmailAndPassword,
          signOut,
          updateProfile,
        },
        { getFirebaseAuth },
      ] = await Promise.all([
        import('firebase/auth'),
        import('@/lib/firebase/client'),
      ]);
      const auth = getFirebaseAuth();

      if (mode === 'login') {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        const idToken = await cred.user.getIdToken(true);
        const res = await fetch('/api/auth/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          await signOut(auth).catch(() => {});
          throw new Error(data.error || 'Could not establish session.');
        }
      } else {
        if (!allowSignups) {
          throw new Error('Public signups are currently disabled by the administrator.');
        }
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (fullName.trim()) {
          await updateProfile(cred.user, { displayName: fullName.trim() }).catch(() => {});
        }
        const idToken = await cred.user.getIdToken(true);
        const res = await fetch('/api/auth/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken, fullName: fullName.trim() }),
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          if (res.status === 403) {
            await deleteUser(cred.user).catch(() => {});
          }
          await signOut(auth).catch(() => {});
          throw new Error(data.error || 'Signup blocked by server.');
        }
      }

      router.push('/dashboard');
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication failed.';
      setError(msg.replace('Firebase: ', ''));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-6 flex items-center gap-2 font-bold text-xl">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <Zap className="h-5 w-5" />
          </span>
          Sparkflow
        </div>

        <h1 className="text-xl font-semibold">
          {mode === 'login' ? 'Sign in to your workspace' : 'Create your account'}
        </h1>

        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          {mode === 'signup' && (
            <input
              required
              placeholder="Full Name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-lg border px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          )}
          <input
            required
            type="email"
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <input
            required
            type="password"
            minLength={6}
            placeholder="Password (min 6 chars)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-lg border px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          {error && <p className="rounded bg-rose-500/10 p-2.5 text-xs text-rose-500">{error}</p>}
          <button
            disabled={loading}
            className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {loading ? 'Please wait…' : mode === 'login' ? 'Sign In' : 'Sign Up'}
          </button>
        </form>

        {(allowSignups || mode === 'signup') && (
          <button
            onClick={() => {
              setError(null);
              setMode(mode === 'login' ? 'signup' : 'login');
            }}
            className="mt-4 w-full text-center text-xs text-indigo-600 hover:underline dark:text-indigo-400"
          >
            {mode === 'login' ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
          </button>
        )}
      </div>
    </div>
  );
}
