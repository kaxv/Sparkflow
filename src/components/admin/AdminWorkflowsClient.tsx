'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2, PauseCircle, PlayCircle, RefreshCw, Search, Trash2, Workflow } from 'lucide-react';
import { useAdmin } from './AdminProvider';
import { numField, strField } from './AdminUiHelpers';

export function AdminWorkflowsClient() {
  const { pushToast } = useAdmin();
  const [items, setItems] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'paused' | 'auto_paused'>('all');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/workflows', { cache: 'no-store' });
      if (!res.ok) return;
      const d = (await res.json()) as { items?: Record<string, unknown>[] };
      setItems(Array.isArray(d.items) ? d.items : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((w) => {
      const active = Boolean(w.is_active);
      const autoPaused = !active && Boolean(w.paused_reason);
      if (filter === 'active' && !active) return false;
      if (filter === 'paused' && active) return false;
      if (filter === 'auto_paused' && !autoPaused) return false;
      if (!q) return true;
      return strField(w, 'name').toLowerCase().includes(q) || strField(w, 'owner_email').toLowerCase().includes(q);
    });
  }, [items, search, filter]);

  async function toggleActive(id: string, currentActive: boolean) {
    const res = await fetch('/api/admin/workflows', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, is_active: !currentActive, clear_pause_reason: !currentActive }),
    });
    if (!res.ok) { pushToast('error', 'Failed to toggle workflow'); return; }
    setItems((prev) => prev.map((w) => (strField(w, 'id') === id ? { ...w, is_active: !currentActive, paused_reason: !currentActive ? null : w.paused_reason } : w)));
    pushToast('success', !currentActive ? 'Workflow resumed' : 'Workflow paused');
  }

  async function remove(id: string) {
    const res = await fetch(`/api/admin/workflows?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (!res.ok) { pushToast('error', 'Delete failed'); return; }
    setItems((prev) => prev.filter((w) => strField(w, 'id') !== id));
    pushToast('success', 'Workflow deleted');
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <h1 className="flex items-center gap-2 text-base font-extrabold"><Workflow className="h-5 w-5 text-emerald-500" /> All Workflows ({filtered.length})</h1>
        <button type="button" onClick={() => void load()} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold dark:border-slate-700"><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="flex flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-900">
          <Search className="h-3.5 w-3.5 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search workflow name or owner email..." className="w-full bg-transparent outline-none" />
        </div>
        <div className="flex gap-1.5">
          {([['all', 'All'], ['active', 'Active'], ['paused', 'Paused'], ['auto_paused', 'Auto-Paused']] as const).map(([k, lbl]) => (
            <button key={k} type="button" onClick={() => setFilter(k)} className={`rounded-xl px-3 py-2 text-xs font-semibold ${filter === k ? 'bg-indigo-600 text-white' : 'border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'}`}>{lbl}</button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {loading ? <div className="flex justify-center p-10 text-sm text-slate-500"><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading workflows...</div> : (
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
              <tr><th className="px-4 py-2.5">Scenario</th><th className="px-4 py-2.5">Owner</th><th className="px-4 py-2.5">Steps</th><th className="px-4 py-2.5">Runs (OK / Fail)</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((w) => {
                const id = strField(w, 'id');
                const active = Boolean(w.is_active);
                const pausedReason = strField(w, 'paused_reason');
                return (
                  <tr key={id}>
                    <td className="px-4 py-2.5"><p className="font-semibold">{strField(w, 'name', 'Untitled')}</p>{pausedReason && <p className="text-[10px] text-rose-500">Auto-paused: {pausedReason}</p>}</td>
                    <td className="px-4 py-2.5 text-[11px] text-slate-400">{strField(w, 'owner_email', '—')}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px]">{numField(w, 'steps_count')}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px]">{numField(w, 'success_runs')} / <span className="text-rose-500">{numField(w, 'failed_runs')}</span></td>
                    <td className="px-4 py-2.5">{active ? <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-600">Active</span> : <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-600">Paused</span>}</td>
                    <td className="px-4 py-2.5">
                      <div className="flex gap-1.5">
                        <button type="button" onClick={() => void toggleActive(id, active)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold dark:border-slate-700">{active ? <PauseCircle className="h-3 w-3 text-amber-500" /> : <PlayCircle className="h-3 w-3 text-emerald-500" />}{active ? 'Pause' : 'Resume'}</button>
                        <button type="button" onClick={() => void remove(id)} className="rounded-lg border border-rose-500/30 p-1 text-rose-500"><Trash2 className="h-3 w-3" /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">No workflows found.</td></tr>}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
