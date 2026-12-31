import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';
import { getSystemSettings } from '@/lib/firebase/bootstrap';
import { AdminShell } from '@/components/admin/AdminShell';
import { PageErrorBanner } from '@/components/PageErrorBanner';
import type { Profile } from '@/lib/types';

export const dynamic = 'force-dynamic';

function safeText(value: unknown, fallback: string): string {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : fallback;
  }
  return fallback;
}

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
    if (sys && typeof sys === 'object') {
      siteName = safeText(sys.site_name, 'Sparkflow');
      maintenanceMode = Boolean(sys.maintenance_mode);
      globalCronPaused = Boolean(sys.global_cron_paused);
    }
  } catch (err) {
    loadError = err instanceof Error ? err.message : String(err);
  }

  if (loadError) {
    return <PageErrorBanner title="Admin Auth Load Error" message={loadError} />;
  }

  if (!session || !session.profile) {
    redirect('/login');
  }

  const role = safeText(session.profile.role, 'user');
  if (role !== 'admin') {
    redirect('/dashboard');
  }

  const adminEmail = safeText(session.profile.email, 'admin@sparkflow.local');
  const adminName = safeText(session.profile.full_name, adminEmail);

  return (
    <AdminShell
      adminEmail={adminEmail}
      adminName={adminName}
      siteName={siteName}
      maintenanceMode={maintenanceMode}
      globalCronPaused={globalCronPaused}
    >
      {children}
    </AdminShell>
  );
}
