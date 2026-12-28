'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Zap } from 'lucide-react';
import type { PublicAppConfig } from '@/lib/types';

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [cfg, setCfg] = useState<Partial<PublicAppConfig>>({ site_name: 'Sparkflow', allow_public_signups: true });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    let unsub: (() => void) | undefined;

    fetch('/api/auth/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: Partial<PublicAppConfig> | null) => { if (active && d) setCfg(d); })
      .catch(() => {});

    void (async () => {
      try {
        const { getFirebaseAuth } = await import('@/lib/firebase/client');
        if (!active) return;
        const auth = getFirebaseAuth();
        unsub = auth.onAuthStateChanged(async (user) => {
          if (!user || !active) return;
          try {
            const idToken = await user.getIdToken(true);
            const res = await fetch('/api/auth/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken }) });
            if (res.ok && active) { router.replace('/dashboard'); router.refresh(); }
          } catch { /* ignore */ }
        });
      } catch { /* ignore */ }
    })();

    return () => { active = false; unsub?.(); };
  }, [router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault(); setLoading(true); setError(null);
    try {
      const [{ createUserWithEmailAndPassword, deleteUser, signInWithEmailAndPassword, signOut, updateProfile }, { getFirebaseAuth }] = await Promise.all([
        import('firebase/auth'),
        import('@/lib/firebase/client'),
      ]);
      const auth = getFirebaseAuth();
      if (mode === 'login') {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        const idToken = await cred.user.getIdToken(true);
        const res = await fetch('/api/auth/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken }) });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) { await signOut(auth).catch(() => {}); throw new Error(data.error || 'Could not establish session.'); }
      } else {
        if (!cfg.allow_public_signups) throw new Error(cfg.signup_limit_reached ? 'Maximum registered users limit reached.' : 'Public signups are disabled.');
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (fullName.trim()) await updateProfile(cred.user, { displayName: fullName.trim() }).catch(() => {});
        const idToken = await cred.user.getIdToken(true);
        const res = await fetch('/api/auth/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken, fullName: fullName.trim(), inviteCode: inviteCode.trim() }) });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          if (res.status === 403) await deleteUser(cred.user).catch(() => {});
          await signOut(auth).catch(() => {});
          throw new Error(data.error || 'Signup blocked by server.');
        }
      }
      router.push('/dashboard'); router.refresh();
    } catch (err) {
      setError((err instanceof Error ? err.message : 'Authentication failed.').replace('Firebase: ', ''));
    } finally { setLoading(false); }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-5 flex items-center gap-2 font-bold text-lg">
          {cfg.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cfg.logo_url} alt={cfg.site_name || 'Sparkflow'} className="h-8 w-8 rounded-lg object-cover" />
          ) : (
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white"><Zap className="h-4 w-4" /></span>
          )}
          {cfg.site_name || 'Sparkflow'}
        </div>

        <h1 className="text-lg font-semibold">{mode === 'login' ? 'Sign in to your workspace' : 'Create your account'}</h1>
        {cfg.site_tagline && <p className="mt-0.5 text-xs text-slate-400">{cfg.site_tagline}</p>}

        {cfg.signup_limit_reached && (
          <p className="mt-3 rounded-lg bg-amber-500/10 p-2.5 text-xs text-amber-600 dark:text-amber-300">
            New registrations are closed because the admin user limit has been reached.
          </p>
        )}

        <form onSubmit={(e) => void onSubmit(e)} className="mt-5 space-y-3.5">
          {mode === 'signup' && (
            <>
              <input required placeholder="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
              {cfg.invite_code_required && (
                <input required placeholder="Invite Code" value={inviteCode} onChange={(e) => setInviteCode(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm font-mono dark:border-slate-700 dark:bg-slate-950" />
              )}
            </>
          )}
          <input required type="email" placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
          <input required type="password" minLength={6} placeholder="Password (min 6 chars)" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
          {error && <p className="rounded bg-rose-500/10 p-2.5 text-xs text-rose-500">{error}</p>}
          <button disabled={loading} className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50">
            {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Sign Up'}
          </button>
        </form>

        {(cfg.allow_public_signups || mode === 'signup') && (
          <button onClick={() => { setError(null); setMode(mode === 'login' ? 'signup' : 'login'); }} className="mt-4 w-full text-center text-xs text-indigo-600 hover:underline dark:text-indigo-400">
            {mode === 'login' ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
          </button>
        )}
      </div>
    </div>
  );
}
