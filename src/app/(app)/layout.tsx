import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';
import { getSystemSettings } from '@/lib/firebase/bootstrap';
import { AppShell } from '@/components/AppShell';
import type { Profile, PublicAppConfig } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: ReactNode }) {
  let session: { userId: string; profile: Profile } | null = null;
  let branding: Partial<PublicAppConfig> = { site_name: 'Sparkflow' };
  let authError: string | null = null;

  try {
    const [sess, sys] = await Promise.all([getSessionProfile(), getSystemSettings().catch(() => null)]);
    session = sess;
    if (sys) {
      branding = {
        site_name: sys.site_name || 'Sparkflow',
        logo_url: sys.logo_url || '',
        favicon_url: sys.favicon_url || '',
        maintenance_mode: Boolean(sys.maintenance_mode),
        footer_text: sys.footer_text || '',
      };
    }
  } catch (err) {
    console.error('[app/layout] failed:', err);
    authError = err instanceof Error ? err.message : String(err);
  }

  if (authError) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50 dark:bg-slate-950">
        <div className="max-w-xl w-full rounded-xl border border-rose-500/40 bg-rose-500/10 p-6 text-rose-700 dark:text-rose-200 space-y-3">
          <h1 className="text-lg font-bold">Session / Firestore Load Error</h1>
          <p className="font-mono text-xs break-all">{authError.slice(0, 500)}</p>
          <a href="/login" className="inline-block rounded-lg bg-rose-600 px-4 py-2 text-xs font-medium text-white">Back to Login</a>
        </div>
      </div>
    );
  }

  if (!session) redirect('/login');
  return <AppShell profile={session.profile} branding={branding}>{children}</AppShell>;
}
