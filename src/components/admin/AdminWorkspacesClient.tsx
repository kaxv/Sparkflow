'use client';
import { useState } from 'react';
import { Ban, Building2, Play, Search, Sliders } from 'lucide-react';
import type { AdminWorkspaceRecord } from '@/lib/admin-types';
import { AdminConfirmDialog } from './AdminConfirmDialog';
import { useAdmin } from './AdminProvider';
import { CustomSelect } from '@/components/CustomSelect';

export function AdminWorkspacesClient() {
  const { workspaces, updateAdminState, recordAudit, pushToast } = useAdmin();
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [suspendTarget, setSuspendTarget] = useState<AdminWorkspaceRecord | null>(null);
  const [overrideTarget, setOverrideTarget] = useState<AdminWorkspaceRecord | null>(null);
  const [opsLimitDraft, setOpsLimitDraft] = useState('');

  const visible = workspaces.filter((w) => {
    if (statusFilter !== 'all' && w.status !== statusFilter) return false;
    const s = q.trim().toLowerCase();
    return !s || w.name.toLowerCase().includes(s) || w.ownerEmail.toLowerCase().includes(s);
  });

  function toggleStatus(ws: AdminWorkspaceRecord, next: AdminWorkspaceRecord['status']) {
    updateAdminState((p) => ({
      ...p,
      workspaces: p.workspaces.map((x) => (x.id === ws.id ? { ...x, status: next } : x)),
    }));
    recordAudit('workspace.status_changed', `ws:${ws.name}`, { status: ws.status }, { status: next });
    pushToast(next === 'Suspended' ? 'warning' : 'success', `Workspace ${next}`, ws.name);
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search workspace or owner email..." className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
        </div>
        <CustomSelect compact className="w-40" value={statusFilter} onChange={setStatusFilter} options={[{ value: 'all', label: 'All Status' }, { value: 'Active', label: 'Active' }, { value: 'Paused', label: 'Paused' }, { value: 'Suspended', label: 'Suspended' }]} />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full min-w-[820px] text-left text-xs">
          <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
            <tr><th className="px-4 py-3">Workspace</th><th className="px-4 py-3">Owner</th><th className="px-4 py-3">Plan</th><th className="px-4 py-3">Seats</th><th className="px-4 py-3">Ops Usage</th><th className="px-4 py-3">Storage</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Actions</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {visible.map((ws) => {
              const opsPct = Math.min(100, Math.round((ws.opsUsed / Math.max(1, ws.opsLimit)) * 100));
              return (
                <tr key={ws.id}>
                  <td className="px-4 py-3 font-bold flex items-center gap-2"><Building2 className="h-4 w-4 text-amber-500" /> {ws.name}</td>
                  <td className="px-4 py-3"><p className="font-medium">{ws.ownerName}</p><p className="text-[10px] text-slate-400">{ws.ownerEmail}</p></td>
                  <td className="px-4 py-3"><span className="rounded bg-indigo-500/15 px-2 py-0.5 text-[10px] font-bold text-indigo-600 dark:text-indigo-300">{ws.plan}</span></td>
                  <td className="px-4 py-3">{ws.membersCount}</td>
                  <td className="px-4 py-3 w-40">
                    <p className="text-[10px] font-mono">{ws.opsUsed.toLocaleString()} / {ws.opsLimit.toLocaleString()}</p>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className={`h-full rounded-full ${opsPct >= 90 ? 'bg-rose-500' : 'bg-amber-500'}`} style={{ width: `${opsPct}%` }} /></div>
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px]">{ws.storageUsedMb} / {ws.storageLimitMb} MB</td>
                  <td className="px-4 py-3"><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${ws.status === 'Active' ? 'bg-emerald-500/15 text-emerald-600' : ws.status === 'Paused' ? 'bg-amber-500/15 text-amber-600' : 'bg-rose-500/15 text-rose-500'}`}>{ws.status}</span></td>
                  <td className="px-4 py-3 text-right space-x-1 whitespace-nowrap">
                    <button type="button" onClick={() => { setOverrideTarget(ws); setOpsLimitDraft(String(ws.opsLimit)); }} className="rounded-lg border p-1.5 text-indigo-500 dark:border-slate-700" title="Override Limit"><Sliders className="h-3.5 w-3.5" /></button>
                    {ws.status === 'Active' ? (
                      <button type="button" onClick={() => setSuspendTarget(ws)} className="rounded-lg border p-1.5 text-rose-500 dark:border-slate-700" title="Suspend"><Ban className="h-3.5 w-3.5" /></button>
                    ) : (
                      <button type="button" onClick={() => toggleStatus(ws, 'Active')} className="rounded-lg border p-1.5 text-emerald-500 dark:border-slate-700" title="Reactivate"><Play className="h-3.5 w-3.5" /></button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {overrideTarget && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm space-y-3 rounded-2xl border bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
            <h3 className="text-sm font-bold">Override Ops Cap — {overrideTarget.name}</h3>
            <input type="number" min={1000} value={opsLimitDraft} onChange={(e) => setOpsLimitDraft(e.target.value)} className="w-full rounded-xl border px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setOverrideTarget(null)} className="rounded-xl border px-3 py-1.5 text-xs dark:border-slate-700">Cancel</button>
              <button type="button" onClick={() => {
                const nextCap = Math.max(100, Number(opsLimitDraft) || overrideTarget.opsLimit);
                updateAdminState((p) => ({ ...p, workspaces: p.workspaces.map((x) => (x.id === overrideTarget.id ? { ...x, opsLimit: nextCap } : x)) }));
                recordAudit('workspace.limit_overridden', `ws:${overrideTarget.name}`, { opsLimit: overrideTarget.opsLimit }, { opsLimit: nextCap });
                pushToast('success', 'Workspace Quota Updated');
                setOverrideTarget(null);
              }} className="rounded-xl bg-amber-500 px-4 py-1.5 text-xs font-bold text-slate-950">Save Override</button>
            </div>
          </div>
        </div>
      )}

      <AdminConfirmDialog
        open={Boolean(suspendTarget)}
        title="Suspend Workspace?"
        message={`All live scenarios inside "${suspendTarget?.name}" will pause immediately to stop abusive runs.`}
        requireText="SUSPEND"
        confirmLabel="Suspend Workspace"
        onConfirm={() => { if (suspendTarget) toggleStatus(suspendTarget, 'Suspended'); setSuspendTarget(null); }}
        onCancel={() => setSuspendTarget(null)}
      />
    </div>
  );
}
