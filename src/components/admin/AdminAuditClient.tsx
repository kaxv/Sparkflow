'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Eye, History, Loader2, RefreshCw, Search } from 'lucide-react';
import { AdminModal, CollectionBadge, exportCsv, fmtDateSafe, strField } from './AdminUiHelpers';

export function AdminAuditClient() {
  const [logs, setLogs] = useState<Record<string, unknown>[]>([]);
  const [autoCreated, setAutoCreated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Record<string, unknown> | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/audit', { cache: 'no-store' });
      if (!res.ok) return;
      const d = (await res.json()) as { logs?: Record<string, unknown>[]; collectionStatus?: { autoCreated?: boolean } };
      setLogs(Array.isArray(d.logs) ? d.logs : []);
      setAutoCreated(Boolean(d.collectionStatus?.autoCreated));
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter(
      (l) =>
        strField(l, 'action', strField(l, 'actionType')).toLowerCase().includes(q) ||
        strField(l, 'actor_email', strField(l, 'adminUser')).toLowerCase().includes(q) ||
        strField(l, 'target', strField(l, 'targetResource')).toLowerCase().includes(q)
    );
  }, [logs, search]);

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="space-y-1">
          <h1 className="flex items-center gap-2 text-base font-extrabold"><History className="h-5 w-5 text-amber-500" /> Audit Trail ({filtered.length})</h1>
          <CollectionBadge name="audit_logs" autoCreated={autoCreated} />
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => exportCsv('sparkflow_audit_logs.csv', filtered)} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold dark:border-slate-700"><Download className="h-3.5 w-3.5" /> CSV</button>
          <button type="button" onClick={() => void load()} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold dark:border-slate-700"><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
        </div>
      </div>

      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-900">
        <Search className="h-3.5 w-3.5 text-slate-400" />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Filter by actor, action, or target..." className="w-full bg-transparent outline-none" />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {loading ? <div className="flex items-center justify-center p-10 text-sm text-slate-500"><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading audit logs...</div> : (
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
              <tr><th className="px-4 py-2.5">Time</th><th className="px-4 py-2.5">Actor</th><th className="px-4 py-2.5">Action</th><th className="px-4 py-2.5">Target</th><th className="px-4 py-2.5">Diff</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((l, i) => (
                <tr key={strField(l, 'id', String(i))}>
                  <td className="px-4 py-2.5 whitespace-nowrap text-[11px] text-slate-400">{fmtDateSafe(l.created_at ?? l.timestamp)}</td>
                  <td className="px-4 py-2.5 text-[11px]">{strField(l, 'actor_email', strField(l, 'adminUser', '—'))}</td>
                  <td className="px-4 py-2.5 font-mono text-[11px] font-semibold">{strField(l, 'action', strField(l, 'actionType', '—'))}</td>
                  <td className="px-4 py-2.5 font-mono text-[11px] text-slate-500">{strField(l, 'target', strField(l, 'targetResource', '—'))}</td>
                  <td className="px-4 py-2.5"><button type="button" onClick={() => setSelected(l)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold dark:border-slate-700"><Eye className="h-3 w-3" /> View</button></td>
                </tr>
              ))}
              {filtered.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">No audit entries yet.</td></tr>}
            </tbody>
          </table>
        )}
      </div>

      <AdminModal open={Boolean(selected)} title={`Audit Entry — ${strField(selected, 'action', strField(selected, 'actionType'))}`} onClose={() => setSelected(null)} maxWidth="max-w-3xl">
        <pre className="max-h-[65vh] overflow-auto rounded-xl bg-slate-950 p-4 font-mono text-[11px] text-emerald-300">
          {JSON.stringify(selected, null, 2)}
        </pre>
      </AdminModal>
    </div>
  );
}
