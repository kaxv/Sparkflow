import { redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';
import { fsQuery } from '@/lib/firebase/firestore-rest';
import { PageErrorBanner } from '@/components/PageErrorBanner';
import type { ExecutionLog, Profile } from '@/lib/types';

export const dynamic = 'force-dynamic';

function formatTime(value?: string): string {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleString();
}

export default async function LogsPage() {
  let session: { userId: string; profile: Profile } | null = null;
  let loadError: string | null = null;

  try {
    session = await getSessionProfile();
  } catch (err) {
    loadError = err instanceof Error ? err.message : String(err);
  }

  if (loadError) {
    return <PageErrorBanner title="Execution Logs Session Error" message={loadError} />;
  }
  if (!session) redirect('/login');

  let logs: ExecutionLog[] = [];
  try {
    logs = await fsQuery<ExecutionLog>('execution_logs', {
      where: [{ field: 'user_id', op: 'EQUAL', value: session.userId }],
      orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
      limit: 100,
    });
  } catch (err) {
    console.error('[logs] load error:', err);
    loadError = err instanceof Error ? err.message : String(err);
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Execution Logs</h1>
      {loadError && <PageErrorBanner title="Could not load execution logs" message={loadError} />}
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
                <td className="px-4 py-3 text-xs text-slate-500">{formatTime(l.created_at)}</td>
                <td className="px-4 py-3">{((l.file_size_bytes || 0) / 1048576).toFixed(2)}</td>
                <td className="px-4 py-3 text-xs">{l.duration_ms ? `${l.duration_ms}ms` : '—'}</td>
                <td className="px-4 py-3 capitalize">{l.status}</td>
                <td className="px-4 py-3 text-xs text-rose-500 max-w-xs truncate">
                  {l.error_message || l.fb_video_id || '—'}
                </td>
              </tr>
            ))}
            {logs.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  No execution logs yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
