'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Eye, FileText, Loader2, RefreshCw, Search, Trash2 } from 'lucide-react';
import { useAdmin } from './AdminProvider';
import { AdminModal, exportCsv, fmtDateSafe, strField } from './AdminUiHelpers';

export function AdminLogsClient() {
  const { hasPerm, pushToast, recordAudit } = useAdmin();
  const [logs, setLogs] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Record<string, unknown> | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/logs?status=${encodeURIComponent(statusFilter)}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { items?: Record<string, unknown>[] };
      setLogs(Array.isArray(data.items) ? data.items : []);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => { void load(); }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter(
      (l) =>
        strField(l, 'workflow_name').toLowerCase().includes(q) ||
        strField(l, 'error_message').toLowerCase().includes(q) ||
        strField(l, 'id').toLowerCase().includes(q)
    );
  }, [logs, search]);

  async function removeLog(id: string) {
    if (!hasPerm('logs.delete')) { pushToast('error', 'Permission Denied'); return; }
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/logs?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (!res.ok) { pushToast('error', 'Delete Failed'); return; }
      setLogs((prev) => prev.filter((l) => strField(l, 'id') !== id));
      if (selected && strField(selected, 'id') === id) setSelected(null);
      recordAudit('execution_log.deleted', `execution_logs/${id}`);
      pushToast('success', 'Execution log deleted');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h1 className="flex items-center gap-2 text-base font-extrabold"><FileText className="h-5 w-5 text-sky-500" /> Global Execution Logs ({filtered.length})</h1>
          <p className="text-xs text-slate-500">Strict server-side secret &amp; token masking enabled on all payloads</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => exportCsv('sparkflow_execution_logs.csv', filtered)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold dark:border-slate-700">
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
          <button type="button" onClick={() => void load()} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold dark:border-slate-700">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="flex flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-900">
          <Search className="h-3.5 w-3.5 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search workflow name, ID, or error..." className="w-full bg-transparent outline-none" />
        </div>
        <div className="flex gap-1.5">
          {['all', 'success', 'failed', 'skipped', 'running'].map((st) => (
            <button key={st} type="button" onClick={() => setStatusFilter(st)}
              className={`rounded-xl px-3 py-2 text-xs font-semibold capitalize ${statusFilter === st ? 'bg-indigo-600 text-white' : 'border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'}`}>
              {st}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {loading ? (
          <div className="flex items-center justify-center p-10 text-sm text-slate-500"><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading masked logs...</div>
        ) : (
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
              <tr><th className="px-4 py-2.5">Time</th><th className="px-4 py-2.5">Scenario</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5">Duration</th><th className="px-4 py-2.5">Error</th><th className="px-4 py-2.5">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((l, i) => {
                const id = strField(l, 'id', String(i));
                const st = strField(l, 'status', 'unknown').toLowerCase();
                return (
                  <tr key={id}>
                    <td className="px-4 py-2.5 whitespace-nowrap text-[11px] text-slate-400">{fmtDateSafe(l.created_at)}</td>
                    <td className="px-4 py-2.5 font-semibold">{strField(l, 'workflow_name', '—')}</td>
                    <td className="px-4 py-2.5"><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${st === 'success' ? 'bg-emerald-500/15 text-emerald-600' : st === 'failed' ? 'bg-rose-500/15 text-rose-500' : 'bg-slate-500/15 text-slate-500'}`}>{st}</span></td>
                    <td className="px-4 py-2.5 font-mono text-[11px]">{l.duration_ms ? `${l.duration_ms} ms` : '—'}</td>
                    <td className="max-w-xs truncate px-4 py-2.5 font-mono text-[11px] text-slate-500">{strField(l, 'error_message', '—')}</td>
                    <td className="px-4 py-2.5">
                      <div className="flex gap-1.5">
                        <button type="button" onClick={() => setSelected(l)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold dark:border-slate-700"><Eye className="h-3 w-3" /> Inspect</button>
                        <button type="button" disabled={busyId === id} onClick={() => void removeLog(id)} className="rounded-lg border border-rose-500/30 p-1 text-rose-500 hover:bg-rose-500/10"><Trash2 className="h-3 w-3" /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">No execution logs match filter.</td></tr>}
            </tbody>
          </table>
        )}
      </div>

      <AdminModal open={Boolean(selected)} title={`Masked Log Inspector — ${strField(selected, 'workflow_name')}`} onClose={() => setSelected(null)} maxWidth="max-w-3xl">
        <pre className="max-h-[65vh] overflow-auto rounded-xl bg-slate-950 p-4 font-mono text-[11px] text-emerald-300">
          {JSON.stringify(selected, null, 2)}
        </pre>
      </AdminModal>
    </div>
  );
}
