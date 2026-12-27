import { requireUser } from '@/lib/auth';
import { fsQuery } from '@/lib/firebase/firestore-rest';
import type { ExecutionLog } from '@/lib/types';

export default async function LogsPage() {
  const { userId } = await requireUser();
  const logs = await fsQuery<ExecutionLog>('execution_logs', {
    where: [{ field: 'user_id', op: 'EQUAL', value: userId }],
    orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
    limit: 100,
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Execution Logs</h1>
      <div className="overflow-x-auto rounded-xl border bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/50">
            <tr>
              <th className="px-4 py-3">Workflow</th>
              <th className="px-4 py-3">Time</th>
              <th className="px-4 py-3">Size (MB)</th>
              <th className="px-4 py-3">Duration</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y dark:divide-slate-800">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-3 font-medium">{l.workflow_name}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{new Date(l.created_at).toLocaleString()}</td>
                <td className="px-4 py-3">{((l.file_size_bytes || 0) / 1048576).toFixed(2)}</td>
                <td className="px-4 py-3 text-xs">{l.duration_ms ? `${l.duration_ms}ms` : '—'}</td>
                <td className="px-4 py-3 capitalize">{l.status}</td>
                <td className="px-4 py-3 text-xs text-rose-500 max-w-xs truncate">{l.error_message || l.fb_video_id || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
