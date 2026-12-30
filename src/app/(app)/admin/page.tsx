import { ensureSeedData, getSystemSettings } from '@/lib/firebase/bootstrap';
import { fsCount, fsQuery } from '@/lib/firebase/firestore-rest';
import { AdminDashboardClient } from '@/components/admin/AdminDashboardClient';
import { PageErrorBanner } from '@/components/PageErrorBanner';
import type { Workflow } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function AdminOverviewPage() {
  let users = 0;
  let workflows = 0;
  let activeWorkflows = 0;
  let pausedWorkflows = 0;
  let autoPausedWorkflows = 0;
  let modules = 0;
  let logs = 0;
  let maxUsers: number | null = null;
  let loadError: string | null = null;

  try {
    await ensureSeedData();
    const [u, w, m, l, sys, wfRows] = await Promise.all([
      fsCount('profiles'),
      fsCount('workflows'),
      fsCount('module_definitions'),
      fsCount('execution_logs'),
      getSystemSettings(),
      fsQuery<Pick<Workflow, 'id' | 'is_active' | 'paused_reason'>>('workflows', {
        select: ['is_active', 'paused_reason'],
        limit: 300,
      }).catch(() => [] as Pick<Workflow, 'id' | 'is_active' | 'paused_reason'>[]),
    ]);
    users = u;
    workflows = w;
    modules = m;
    logs = l;
    maxUsers = sys.max_registered_users ?? null;
    activeWorkflows = wfRows.filter((x) => x.is_active).length;
    pausedWorkflows = wfRows.filter((x) => !x.is_active).length;
    autoPausedWorkflows = wfRows.filter(
      (x) => !x.is_active && (x.paused_reason || '').toLowerCase().includes('auto-paused')
    ).length;
  } catch (err) {
    loadError = err instanceof Error ? err.message : String(err);
  }

  return (
    <div className="space-y-4">
      {loadError && <PageErrorBanner title="Could not load admin metrics" message={loadError} />}
      <AdminDashboardClient
        initial={{
          users,
          maxUsers,
          workflows,
          activeWorkflows,
          pausedWorkflows,
          autoPausedWorkflows,
          modules,
          logs,
        }}
      />
    </div>
  );
}
