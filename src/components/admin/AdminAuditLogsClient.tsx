'use client';
import { useEffect, useMemo, useState } from 'react';
import { Download, Eye, Search, ShieldCheck, X } from 'lucide-react';
import type { AdminAuditEntry } from '@/lib/admin-types';
import { useAdmin } from './AdminProvider';
import { CustomSelect } from '@/components/CustomSelect';

export function AdminAuditLogsClient() {
  const { auditEntries, pushToast } = useAdmin();
  const [serverRows, setServerRows] = useState<AdminAuditEntry[]>([]);
  const [q, setQ] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [selected, setSelected] = useState<AdminAuditEntry | null>(null);

  useEffect(() => {
    fetch('/api/admin/audit-logs')
      .then((r) => (r.ok ? r.json() : []))
      .then((rows: Record<string, unknown>[]) => {
        if (!Array.isArray(rows)) return;
        setServerRows(rows.map((r) => ({
          id: String(r.id || Math.random()),
          timestamp: String(r.timestamp || ''),
          adminUser: String(r.admin_user || 'admin'),
          adminRole: (String(r.admin_role || 'super_admin') as AdminAuditEntry['adminRole']),
          actionType: String(r.action_type || ''),
          targetResource: String(r.target_resource || ''),
          before: (r.before as Record<string, unknown> | null) ?? null,
          after: (r.after as Record<string, unknown> | null) ?? null,
          ipAddress: String(r.ip_address || 'server'),
        })));
      })
      .catch(() => {});
  }, []);

  const combined = useMemo(() => [...serverRows, ...auditEntries], [serverRows, auditEntries]);

  const visible = combined.filter((e) => {
    if (roleFilter !== 'all' && e.adminRole !== roleFilter) return false;
    const s = q.trim().toLowerCase();
    return !s || e.adminUser.toLowerCase().includes(s) || e.actionType.toLowerCase().includes(s) || e.targetResource.toLowerCase().includes(s);
  });

  function exportCsv() {
    const header = 'timestamp,adminUser,adminRole,actionType,targetResource,ipAddress';
    const lines = visible.map((e) => [e.timestamp, e.adminUser, e.adminRole, e.actionType, e.targetResource, e.ipAddress].map((v) => JSON.stringify(v)).join(','));
    const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'sparkflow-admin-audit-logs.csv'; a.click();
    URL.revokeObjectURL(url);
    pushToast('success', 'CSV Exported', `${visible.length} immutable audit records`);
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 px-4 py-2.5 text-xs">
        <span className="inline-flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-300"><ShieldCheck className="h-4 w-4" /> Immutable Admin Audit Trail — secrets are masked automatically before diff recording.</span>
        <button type="button" onClick={exportCsv} className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1 text-[11px] font-semibold dark:border-slate-700 dark:bg-slate-900"><Download className="h-3.5 w-3.5" /> Export CSV</button>
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search admin, action type, or resource..." className="w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900" />
        </div>
        <CustomSelect compact className="w-44" value={roleFilter} onChange={setRoleFilter} options={[{ value: 'all', label: 'All Roles' }, { value: 'super_admin', label: 'Super Admin' }, { value: 'support', label: 'Support' }, { value: 'billing', label: 'Billing' }, { value: 'content', label: 'Content' }]} />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full min-w-[780px] text-left text-xs">
          <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
            <tr><th className="px-4 py-3">Timestamp</th><th className="px-4 py-3">Admin</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Action</th><th className="px-4 py-3">Target</th><th className="px-4 py-3">IP</th><th className="px-4 py-3 text-right">Diff</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {visible.map((e) => (
              <tr key={e.id}>
                <td className="px-4 py-2.5 whitespace-nowrap text-[11px] text-slate-400">{e.timestamp}</td>
                <td className="px-4 py-2.5 font-semibold">{e.adminUser}</td>
                <td className="px-4 py-2.5 uppercase text-[10px] text-amber-600 font-bold">{e.adminRole}</td>
                <td className="px-4 py-2.5"><code className="rounded bg-indigo-500/10 px-1.5 py-0.5 font-mono text-[10px] text-indigo-600 dark:text-indigo-300">{e.actionType}</code></td>
                <td className="px-4 py-2.5 font-mono text-[11px]">{e.targetResource}</td>
                <td className="px-4 py-2.5 font-mono text-[10px] text-slate-400">{e.ipAddress}</td>
                <td className="px-4 py-2.5 text-right"><button type="button" onClick={() => setSelected(e)} className="rounded border p-1.5 dark:border-slate-700"><Eye className="h-3.5 w-3.5" /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selected && (
        <div className="fixed inset-0 z-[130] flex justify-end bg-black/55" onMouseDown={(ev) => { if (ev.target === ev.currentTarget) setSelected(null); }}>
          <div className="flex h-full w-full max-w-lg flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b px-5 py-4 dark:border-slate-800">
              <div><p className="text-[10px] font-bold uppercase text-amber-500">Audit Diff Viewer</p><h3 className="text-sm font-bold">{selected.actionType}</h3></div>
              <button type="button" onClick={() => setSelected(null)}><X className="h-4 w-4 text-slate-400" /></button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
              <div><p className="mb-1 font-bold text-slate-500">Before</p><pre className="max-h-56 overflow-auto rounded-xl bg-slate-950 p-3 font-mono text-[10px] text-rose-300">{JSON.stringify(selected.before, null, 2)}</pre></div>
              <div><p className="mb-1 font-bold text-slate-500">After</p><pre className="max-h-56 overflow-auto rounded-xl bg-slate-950 p-3 font-mono text-[10px] text-emerald-300">{JSON.stringify(selected.after, null, 2)}</pre></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
