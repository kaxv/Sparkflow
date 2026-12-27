import { requireUser } from '@/lib/auth';
import { fsCount, fsQuery } from '@/lib/firebase/firestore-rest';
import { DashboardClient } from '@/components/DashboardClient';
import type { ExecutionLog, Workflow } from '@/lib/types';

export default async function DashboardPage() {
  const { userId } = await requireUser();

  const [workflows, totalWorkflows, allStats, logs] = await Promise.all([
    fsQuery<Workflow>('workflows', {
      where: [{ field: 'user_id', op: 'EQUAL', value: userId }],
      orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
      limit: 6,
    }),
    fsCount('workflows', [{ field: 'user_id', op: 'EQUAL', value: userId }]),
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

  const successCount = allStats.reduce((s, r) => s + Number(r.success_runs || 0), 0);
  const failedCount = allStats.reduce((s, r) => s + Number(r.failed_runs || 0), 0);
  const totalBytes = allStats.reduce((s, r) => s + Number(r.total_bytes_transferred || 0), 0);

  return (
    <DashboardClient
      userId={userId}
      initialWorkflows={workflows}
      initialLogs={logs}
      totalWorkflowCount={totalWorkflows}
      initialSuccessCount={successCount}
      initialFailedCount={failedCount}
      initialBytesTotal={totalBytes}
    />
  );
}
