'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ExternalLink, Pause, Play, Search, Trash2 } from 'lucide-react';
import { AdminConfirmDialog } from './admin/AdminConfirmDialog';
import { useAdmin } from './admin/AdminProvider';
import { CustomSelect } from './CustomSelect';

interface AdminWfRow {
  id: string;
  name: string;
  owner_email: string;
  is_active: boolean;
  paused_reason: string | null;
  steps_count: number;
  success_runs: number;
  failed_runs: number;
}

export function AdminWorkflowsClient() {
  const { recordAudit, pushToast } = useAdmin();
  const [rows, setRows] = useState<AdminWfRow[]>([]);
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<AdminWfRow | null>(null);

  async function load() {
    setLoading(true);
    const res = await fetch('/api/admin/workflows');
    if (res.ok) setRows(await res.json());
    setLoading(false);
  }
  useEffect(() => { void load(); }, []);

  async function toggle(r: AdminWfRow) {
    const res = await fetch('/api/admin/workflows', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: r.id, is_active: !r.is_active }),
    });
    if (res.ok) {
      recordAudit('workflow.toggled', `wf:${r.name}`, { is_active: r.is_active }, { is_active: !r.is_active });
      pushToast('success', r.is_active ? 'Workflow Paused' : 'Workflow Activated', r.name);
      void load();
    }
  }

  async function removeConfirmed() {
    if (!deleteTarget) return;
    const t = deleteTarget;
    setDeleteTarget(null);
    const res = await fetch(`/api/admin/workflows?id=${encodeURIComponent(t.id)}`, { method: 'DELETE' });
    if (res.ok) {
      recordAudit('workflow.deleted', `wf:${t.name}`, { owner: t.owner_email }, { deleted: true });
      pushToast('info', 'Workflow Deleted', t.name);
      void load();
    }
  }

  const visible = rows.filter((r) => {
    const s = q.trim().toLowerCase();
    if (s && !r.name.toLowerCase().includes(s) && !r.owner_email.toLowerCase().includes(s)) return false;
    if (filter === 'active') return r.is_active;
    if (filter === 'paused') return !r.is_active;
    if (filter === 'auto_paused') return !r.is_active && (r.paused_reason || '').toLowerCase().includes('auto-paused');
    if (filter === 'failed') return r.failed_runs > 0;
    return true;
  });

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">All Platform Workflows ({rows.length})</h2>
          <p className="text-xs text-slate-500">Pause abusive loops, inspect auto-paused scenarios, or open in builder.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2 h-3.5 w-3.5 text-slate-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or owner..." className="rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900" />
          </div>
          <CustomSelect compact className="w-44" value={filter} onChange={setFilter} options={[
            { label: 'All Workflows', value: 'all' },
            { label: 'Live Only', value: 'active' },
            { label: 'Paused Only', value: 'paused' },
            { label: 'Auto-Paused Only', value: 'auto_paused' },
            { label: 'With Failures', value: 'failed' },
          ]} />
        </div>
      </div>

      {loading ? <p className="text-xs text-slate-400">Loading...</p> : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
              <tr><th className="px-4 py-3">Workflow</th><th className="px-4 py-3">Owner</th><th className="px-4 py-3">Steps</th><th className="px-4 py-3">Runs</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Reason</th><th className="px-4 py-3 text-right">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {visible.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-2.5 font-semibold">{r.name}</td>
                  <td className="px-4 py-2.5 text-slate-400">{r.owner_email}</td>
                  <td className="px-4 py-2.5">{r.steps_count}</td>
                  <td className="px-4 py-2.5">{r.success_runs} ok / <span className={r.failed_runs > 0 ? 'font-bold text-rose-500' : ''}>{r.failed_runs} fail</span></td>
                  <td className="px-4 py-2.5"><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${r.is_active ? 'bg-emerald-500/15 text-emerald-600' : 'bg-amber-500/15 text-amber-600'}`}>{r.is_active ? 'Live' : 'Paused'}</span></td>
                  <td className="max-w-xs truncate px-4 py-2.5 text-[11px] text-slate-500">{r.paused_reason || '—'}</td>
                  <td className="px-4 py-2.5 text-right space-x-1 whitespace-nowrap">
                    <Link href={`/scenarios/${r.id}/edit`} className="inline-flex rounded border p-1.5 text-sky-500 dark:border-slate-700" title="Open in Builder"><ExternalLink className="h-3.5 w-3.5" /></Link>
                    <button type="button" onClick={() => void toggle(r)} className="rounded border p-1.5 dark:border-slate-700" title={r.is_active ? 'Pause' : 'Resume'}>{r.is_active ? <Pause className="h-3.5 w-3.5 text-amber-500" /> : <Play className="h-3.5 w-3.5 text-emerald-500" />}</button>
                    <button type="button" onClick={() => setDeleteTarget(r)} className="rounded border p-1.5 text-rose-500 dark:border-slate-700" title="Delete"><Trash2 className="h-3.5 w-3.5" /></button>
                  </td>
                </tr>
              ))}
              {visible.length === 0 && <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">No workflows match your filter.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      <AdminConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete User Workflow?"
        message={`Permanently delete "${deleteTarget?.name}" owned by ${deleteTarget?.owner_email}?`}
        requireText="DELETE"
        confirmLabel="Delete Workflow"
        onConfirm={() => void removeConfirmed()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
