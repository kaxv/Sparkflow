import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';
import { getSystemSettings } from '@/lib/firebase/bootstrap';
import { AdminShell } from '@/components/admin/AdminShell';
import { PageErrorBanner } from '@/components/PageErrorBanner';
import type { Profile } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: ReactNode }) {
  let session: { userId: string; profile: Profile } | null = null;
  let loadError: string | null = null;
  let siteName = 'Sparkflow';
  let maintenanceMode = false;
  let globalCronPaused = false;

  try {
    const [sess, sys] = await Promise.all([
      getSessionProfile(),
      getSystemSettings().catch(() => null),
    ]);
    session = sess;
    if (sys) {
      siteName = sys.site_name || 'Sparkflow';
      maintenanceMode = Boolean(sys.maintenance_mode);
      globalCronPaused = Boolean(sys.global_cron_paused);
    }
  } catch (err) {
    loadError = err instanceof Error ? err.message : String(err);
  }

  if (loadError) return <PageErrorBanner title="Admin Auth Load Error" message={loadError} />;
  if (!session) redirect('/login');
  if (session.profile.role !== 'admin') redirect('/dashboard');

  return (
    <AdminShell
      adminEmail={session.profile.email}
      adminName={session.profile.full_name || session.profile.email}
      siteName={siteName}
      maintenanceMode={maintenanceMode}
      globalCronPaused={globalCronPaused}
    >
      {children}
    </AdminShell>
  );
}
