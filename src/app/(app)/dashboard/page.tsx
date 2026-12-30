import { redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';
import { fsQuery } from '@/lib/firebase/firestore-rest';
import { computeUserMonthlyStats } from '@/lib/monthly-usage';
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
  if (loadError) return <PageErrorBanner title="Auth Error" message={loadError} />;
  if (!session) redirect('/login');

  const [workflows, logs, stats] = await Promise.all([
    fsQuery<Workflow>('workflows', {
      where: [{ field: 'user_id', op: 'EQUAL', value: session.userId }],
      orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
      limit: 100,
    }).catch(() => [] as Workflow[]),
    fsQuery<ExecutionLog>('execution_logs', {
      where: [{ field: 'user_id', op: 'EQUAL', value: session.userId }],
      orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
      limit: 50,
    }).catch(() => [] as ExecutionLog[]),
    computeUserMonthlyStats(session.userId),
  ]);

  return (
    <DashboardClient
      userId={session.userId}
      initialWorkflows={workflows}
      initialLogs={logs}
      initialStats={stats}
    />
  );
}
