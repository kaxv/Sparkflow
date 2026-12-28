import { fsQuery } from '@/lib/firebase/firestore-rest';
import { AdminLogsClient } from '@/components/AdminLogsClient';
import { PageErrorBanner } from '@/components/PageErrorBanner';
import type { ExecutionLog } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function AdminGlobalLogsPage() {
  let logs: ExecutionLog[] = [];
  let loadError: string | null = null;
  try {
    logs = await fsQuery<ExecutionLog>('execution_logs', { orderBy: [{ field: 'created_at', direction: 'DESCENDING' }], limit: 200 });
  } catch (err) { loadError = err instanceof Error ? err.message : String(err); }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Global System Execution Logs</h1>
      {loadError && <PageErrorBanner title="Could not load logs" message={loadError} />}
      <AdminLogsClient initialLogs={logs} />
    </div>
  );
}
