'use client';
import { useCallback, useEffect, useState } from 'react';
import { Search, Trash2 } from 'lucide-react';
import type { ExecutionLog } from '@/lib/types';
import { CustomSelect } from './CustomSelect';

export function AdminLogsClient({ initialLogs }: { initialLogs: ExecutionLog[] }) {
  const [logs, setLogs] = useState<ExecutionLog[]>(initialLogs);
  const [status, setStatus] = useState('all');
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/logs?status=${status}`);
    if (res.ok) setLogs(await res.json());
  }, [status]);

  useEffect(() => { void load(); }, [load]);

  async function clearLogs(days: number) {
    if (!confirm(days === 0 ? 'Delete ALL execution logs?' : `Delete logs older than ${days} days?`)) return;
    const res = await fetch(`/api/admin/logs?days=${days}`, { method: 'DELETE' });
    const d = (await res.json().catch(() => ({}))) as { deleted?: number };
    setMsg(`Deleted ${d.deleted ?? 0} logs.`);
    void load();
  }

  const visible = logs.filter((l) => {
    const s = q.trim().toLowerCase();
    if (!s) return true;
    return l.workflow_name.toLowerCase().includes(s) || (l.error_message || '').toLowerCase().includes(s);
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search workflow or error..." className="w-full rounded-lg border bg-white pl-8 pr-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900" />
        </div>
        <CustomSelect compact className="w-36" value={status} onChange={setStatus} options={[{ label: 'All Status', value: 'all' }, { label: 'Success', value: 'success' }, { label: 'Failed', value: 'failed' }, { label: 'Skipped', value: 'skipped' }]} />
        <button onClick={() => void clearLogs(30)} className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs dark:border-slate-700"><Trash2 className="h-3.5 w-3.5" /> Clean 30d+</button>
        <button onClick={() => void clearLogs(0)} className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 px-2.5 py-1.5 text-xs text-rose-500">Clear All</button>
      </div>
      {msg && <p className="text-xs text-emerald-500">{msg}</p>}
      <div className="overflow-x-auto rounded-2xl border bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 uppercase text-slate-500 dark:bg-slate-800/50">
            <tr><th className="px-4 py-2.5">Workflow</th><th className="px-4 py-2.5">Time</th><th className="px-4 py-2.5">Size</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5">Details / Error</th></tr>
          </thead>
          <tbody className="divide-y dark:divide-slate-800">
            {visible.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-2.5 font-medium">{l.workflow_name}</td>
                <td className="px-4 py-2.5 whitespace-nowrap text-slate-400">{new Date(l.created_at).toLocaleString()}</td>
                <td className="px-4 py-2.5">{((l.file_size_bytes || 0) / 1048576).toFixed(2)} MB</td>
                <td className="px-4 py-2.5 capitalize">{l.status}</td>
                <td className="px-4 py-2.5 max-w-xs truncate text-rose-500">{l.error_message || l.fb_video_id || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
