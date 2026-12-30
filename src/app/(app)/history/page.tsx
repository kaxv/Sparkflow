import { redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';
import { fsQuery } from '@/lib/firebase/firestore-rest';
import { HistoryClient } from '@/components/HistoryClient';
import { PageErrorBanner } from '@/components/PageErrorBanner';
import type { ExecutionLog, Profile } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function HistoryPage() {
  let session: { userId: string; profile: Profile } | null = null;
  let loadError: string | null = null;
  try {
    session = await getSessionProfile();
  } catch (err) {
    loadError = err instanceof Error ? err.message : String(err);
  }
  if (loadError) return <PageErrorBanner title="Execution History Session Error" message={loadError} />;
  if (!session) redirect('/login');

  let logs: ExecutionLog[] = [];
  try {
    logs = await fsQuery<ExecutionLog>('execution_logs', {
      where: [{ field: 'user_id', op: 'EQUAL', value: session.userId }],
      orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
      limit: 150,
    });
  } catch (err) {
    loadError = err instanceof Error ? err.message : String(err);
  }

  return (
    <div className="space-y-4">
      {loadError && <PageErrorBanner title="Could not load execution history" message={loadError} />}
      <HistoryClient initialLogs={logs} />
    </div>
  );
}
