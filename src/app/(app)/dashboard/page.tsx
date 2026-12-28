import { redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';
import { fsCount, fsQuery } from '@/lib/firebase/firestore-rest';
import { DashboardClient } from '@/components/DashboardClient';
import { PageErrorBanner } from '@/components/PageErrorBanner';
import type { ExecutionLog, Profile, Workflow } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  let session: { userId: string; profile: Profile } | null = null;
  let loadError: string | null = null;

  try {
    session = await getSessionProfile();
  } catch (err) {
    loadError = err instanceof Error ? err.message : String(err);
  }

  if (loadError) return <PageErrorBanner title="Dashboard Session Error" message={loadError} />;
  if (!session) redirect('/login');

  const userId = session.userId;
  let workflows: Workflow[] = [];
  let totalWorkflows = 0;
  let allStats: Pick<Workflow, 'success_runs' | 'failed_runs' | 'total_bytes_transferred'>[] = [];
  let logs: ExecutionLog[] = [];

  try {
    const [wfResult, countResult, statsResult, logsResult] = await Promise.all([
      fsQuery<Workflow>('workflows', {
        where: [{ field: 'user_id', op: 'EQUAL', value: userId }],
        orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
        limit: 6,
      }),
      fsCount('workflows', [{ field: 'user_id', op: 'EQUAL', value: userId }]).catch(() => -1),
      fsQuery<Pick<Workflow, 'success_runs' | 'failed_runs' | 'total_bytes_transferred'>>('workflows', {
        where: [{ field: 'user_id', op: 'EQUAL', value: userId }],
        select: ['success_runs', 'failed_runs', 'total_bytes_transferred'],
      }),
      fsQuery<ExecutionLog>('execution_logs', {
        where: [{ field: 'user_id', op: 'EQUAL', value: userId }],
        orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
        limit: 25,
      }),
    ]);

    workflows = wfResult;
    allStats = statsResult;
    totalWorkflows = countResult >= 0 ? countResult : statsResult.length;
    logs = logsResult;
  } catch (err) {
    console.error('[dashboard] load error:', err);
    loadError = err instanceof Error ? err.message : String(err);
  }

  return (
    <div className="space-y-4">
      {loadError && <PageErrorBanner title="Dashboard data load error" message={loadError} />}
      <DashboardClient
        userId={userId}
        initialWorkflows={workflows}
        initialLogs={logs}
        totalWorkflowCount={totalWorkflows}
        initialSuccessCount={allStats.reduce((s, r) => s + Number(r.success_runs || 0), 0)}
        initialFailedCount={allStats.reduce((s, r) => s + Number(r.failed_runs || 0), 0)}
        initialBytesTotal={allStats.reduce((s, r) => s + Number(r.total_bytes_transferred || 0), 0)}
      />
    </div>
  );
}
