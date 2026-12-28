'use client';
import { useEffect, useState } from 'react';
import { Pause, Play, Trash2 } from 'lucide-react';
import { CustomSelect } from './CustomSelect';

interface AdminWfRow {
  id: string; name: string; owner_email: string; is_active: boolean;
  paused_reason: string | null; steps_count: number; success_runs: number; failed_runs: number;
}

export function AdminWorkflowsClient() {
  const [rows, setRows] = useState<AdminWfRow[]>([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const res = await fetch('/api/admin/workflows');
    if (res.ok) setRows(await res.json());
    setLoading(false);
  }
  useEffect(() => { void load(); }, []);

  async function toggle(r: AdminWfRow) {
    await fetch('/api/admin/workflows', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: r.id, is_active: !r.is_active }) });
    void load();
  }
  async function remove(r: AdminWfRow) {
    if (!confirm(`Delete workflow "${r.name}"?`)) return;
    await fetch(`/api/admin/workflows?id=${encodeURIComponent(r.id)}`, { method: 'DELETE' });
    void load();
  }

  const visible = rows.filter((r) => filter === 'all' || (filter === 'active' ? r.is_active : filter === 'paused' ? !r.is_active : r.failed_runs > 0));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold">Admin · All Workflows ({rows.length})</h1>
        <CustomSelect compact className="w-40" value={filter} onChange={setFilter} options={[{ label: 'All Workflows', value: 'all' }, { label: 'Live Only', value: 'active' }, { label: 'Paused Only', value: 'paused' }, { label: 'With Failures', value: 'failed' }]} />
      </div>
      {loading ? <p className="text-xs text-slate-400">Loading...</p> : (
        <div className="overflow-x-auto rounded-2xl border bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 uppercase text-slate-500 dark:bg-slate-800/50">
              <tr><th className="px-4 py-2.5">Workflow</th><th className="px-4 py-2.5">Owner</th><th className="px-4 py-2.5">Steps</th><th className="px-4 py-2.5">Runs</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5 text-right">Actions</th></tr>
            </thead>
            <tbody className="divide-y dark:divide-slate-800">
              {visible.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-2.5 font-medium">{r.name}</td>
                  <td className="px-4 py-2.5 text-slate-400">{r.owner_email}</td>
                  <td className="px-4 py-2.5">{r.steps_count}</td>
                  <td className="px-4 py-2.5">{r.success_runs} ok / {r.failed_runs} fail</td>
                  <td className="px-4 py-2.5"><span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${r.is_active ? 'bg-emerald-500/15 text-emerald-500' : 'bg-slate-500/15 text-slate-400'}`}>{r.is_active ? 'Live' : 'Paused'}</span></td>
                  <td className="px-4 py-2.5 text-right space-x-1 whitespace-nowrap">
                    <button onClick={() => void toggle(r)} className="rounded border p-1 dark:border-slate-700">{r.is_active ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 text-emerald-500" />}</button>
                    <button onClick={() => void remove(r)} className="rounded border p-1 text-rose-500 dark:border-slate-700"><Trash2 className="h-3.5 w-3.5" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
