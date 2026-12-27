import { fsQuery } from '@/lib/firebase/firestore-rest';
import { PageErrorBanner } from '@/components/PageErrorBanner';
import type { ExecutionLog } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function AdminGlobalLogsPage() {
  let logs: ExecutionLog[] = [];
  let loadError: string | null = null;

  try {
    logs = await fsQuery<ExecutionLog>('execution_logs', {
      orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
      limit: 100,
    });
  } catch (err) {
    console.error('[admin/logs] load error:', err);
    loadError = err instanceof Error ? err.message : String(err);
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Global System Execution Logs</h1>
      {loadError && <PageErrorBanner title="Could not load global logs" message={loadError} />}
      <div className="overflow-x-auto rounded-xl border bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/50">
            <tr>
              <th className="px-4 py-3">Workflow</th>
              <th className="px-4 py-3">User ID</th>
              <th className="px-4 py-3">Size (MB)</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Error</th>
            </tr>
          </thead>
          <tbody className="divide-y dark:divide-slate-800">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-3 font-medium">{l.workflow_name}</td>
                <td className="px-4 py-3 font-mono text-xs text-slate-400">
                  {String(l.user_id).slice(0, 8)}…
                </td>
                <td className="px-4 py-3">{((l.file_size_bytes || 0) / 1048576).toFixed(2)}</td>
                <td className="px-4 py-3 capitalize">{l.status}</td>
                <td className="px-4 py-3 text-xs text-rose-500 max-w-xs truncate">
                  {l.error_message || '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
