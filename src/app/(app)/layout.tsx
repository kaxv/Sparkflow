import { redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';
import { AppShell } from '@/components/AppShell';
import type { Profile } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  let session: { userId: string; profile: Profile } | null = null;
  let authError: string | null = null;

  try {
    session = await getSessionProfile();
  } catch (err) {
    console.error('[app/layout] getSessionProfile failed:', err);
    authError = err instanceof Error ? err.message : String(err);
  }

  if (authError) {
    const flags = [
      `SA_JSON=${Boolean(process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim())}`,
      `EMAIL=${Boolean(process.env.FIREBASE_CLIENT_EMAIL?.trim())}`,
      `KEY=${Boolean(process.env.FIREBASE_PRIVATE_KEY?.trim())}`,
      `ENC=${Boolean(process.env.ENCRYPTION_KEY?.trim())}`,
    ].join(', ');

    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50 dark:bg-slate-950">
        <div className="max-w-xl w-full rounded-xl border border-rose-500/40 bg-rose-500/10 p-6 text-rose-700 dark:text-rose-200 space-y-3">
          <h1 className="text-lg font-bold">Session / Firestore Load Error</h1>
          <p className="font-mono text-xs break-all">{authError.slice(0, 500)}</p>
          <p className="font-mono text-[11px] opacity-80">[{flags}]</p>
          <a
            href="/login"
            className="inline-block rounded-lg bg-rose-600 px-4 py-2 text-xs font-medium text-white hover:bg-rose-700"
          >
            Back to Login
          </a>
        </div>
      </div>
    );
  }

  if (!session) {
    redirect('/login');
  }

  return <AppShell profile={session.profile}>{children}</AppShell>;
}
