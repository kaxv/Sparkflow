'use client';
import { useMemo, useState } from 'react';
import { Download, FileClock, Search } from 'lucide-react';
import { CustomSelect } from './CustomSelect';
import { useWorkspace } from './WorkspaceProvider';

const ACTION_OPTIONS = [
  { value: 'all', label: 'All Actions' },
  { value: 'scenario.edited', label: 'Scenario Edited' },
  { value: 'scenario.toggled', label: 'Scenario Toggled' },
  { value: 'scenario.deleted', label: 'Scenario Deleted' },
  { value: 'connection.created', label: 'Connection Created' },
  { value: 'member.role_changed', label: 'Member Role Changed' },
  { value: 'webhook.saved', label: 'Webhook Data Saved' },
  { value: 'billing.updated', label: 'Billing Updated' },
];

export function AuditLogsClient() {
  const { auditLogs, pushToast } = useWorkspace();
  const [search, setSearch] = useState('');
  const [action, setAction] = useState('all');
  const [userFilter, setUserFilter] = useState('all');

  const userOptions = useMemo(() => {
    const names = Array.from(new Set(auditLogs.map((l) => l.user))).sort();
    return [{ value: 'all', label: 'All Users' }, ...names.map((n) => ({ value: n, label: n }))];
  }, [auditLogs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return auditLogs.filter((l) => {
      if (action !== 'all' && l.action !== action) return false;
      if (userFilter !== 'all' && l.user !== userFilter) return false;
      if (q && !l.target.toLowerCase().includes(q) && !l.details.toLowerCase().includes(q) && !l.user.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [auditLogs, search, action, userFilter]);

  function exportCsv() {
    const header = 'timestamp,user,action,target,details';
    const rows = filtered.map((l) => [l.timestamp, l.user, l.action, l.target, l.details].map((v) => JSON.stringify(v)).join(','));
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'sparkflow-audit-logs.csv'; a.click();
    URL.revokeObjectURL(url);
    pushToast('success', 'CSV Exported', `${filtered.length} audit entries downloaded.`);
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="grid gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative sm:col-span-5">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search target or details..." className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs outline-none dark:border-slate-700 dark:bg-slate-950" />
        </div>
        <div className="sm:col-span-3"><CustomSelect compact value={action} onChange={setAction} options={ACTION_OPTIONS} /></div>
        <div className="sm:col-span-2"><CustomSelect compact value={userFilter} onChange={setUserFilter} options={userOptions} /></div>
        <div className="sm:col-span-2 flex justify-end">
          <button type="button" onClick={exportCsv} className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:border-indigo-500 dark:border-slate-700"><Download className="h-3.5 w-3.5" /> Export CSV</button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full min-w-[740px] text-left text-xs">
          <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-950">
            <tr><th className="px-4 py-3">Timestamp</th><th className="px-4 py-3">User</th><th className="px-4 py-3">Action</th><th className="px-4 py-3">Target</th><th className="px-4 py-3">Details</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((l) => (
              <tr key={l.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                <td className="px-4 py-3 whitespace-nowrap text-[11px] text-slate-500">{l.timestamp}</td>
                <td className="px-4 py-3 font-semibold">{l.user}</td>
                <td className="px-4 py-3"><span className="rounded-md bg-indigo-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-indigo-600 dark:text-indigo-300">{l.action}</span></td>
                <td className="px-4 py-3 font-medium">{l.target}</td>
                <td className="px-4 py-3 text-[11px] text-slate-500">{l.details}</td>
              </tr>
            ))}
            {filtered.length === 0 && <tr><td colSpan={5} className="px-4 py-12 text-center text-slate-400"><FileClock className="mx-auto mb-2 h-8 w-8 opacity-40" />No audit entries match your filters.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
