'use client';

import { useCallback, useEffect, useState } from 'react';
import { History, Loader2, RefreshCw } from 'lucide-react';

export function AdminAuditClient() {
  const [logs, setLogs] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/audit', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { logs?: Record<string, unknown>[] };
      setLogs(Array.isArray(data.logs) ? data.logs : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <h1 className="flex items-center gap-2 text-base font-extrabold"><History className="h-5 w-5 text-amber-500" /> Audit Trail ({logs.length})</h1>
        <button type="button" onClick={() => void load()} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold dark:border-slate-700">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {loading ? (
          <div className="flex items-center justify-center p-10 text-sm text-slate-500"><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading audit logs...</div>
        ) : (
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
              <tr><th className="px-4 py-2.5">Time</th><th className="px-4 py-2.5">Actor</th><th className="px-4 py-2.5">Action</th><th className="px-4 py-2.5">Target</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {logs.map((l, i) => (
                <tr key={String(l.id ?? i)}>
                  <td className="px-4 py-2.5 whitespace-nowrap text-[11px] text-slate-400">{l.created_at ? new Date(String(l.created_at)).toLocaleString('en-IN') : '—'}</td>
                  <td className="px-4 py-2.5 text-[11px]">{String(l.actor_email || l.actor_id || '—')}</td>
                  <td className="px-4 py-2.5 font-mono text-[11px] font-semibold">{String(l.action || '—')}</td>
                  <td className="px-4 py-2.5 font-mono text-[11px] text-slate-500">{String(l.target || '—')}</td>
                </tr>
              ))}
              {logs.length === 0 && <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-400">No audit entries yet.</td></tr>}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
