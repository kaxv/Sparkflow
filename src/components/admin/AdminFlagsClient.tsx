'use client';

import { useCallback, useEffect, useState } from 'react';
import { Edit3, Flag, Loader2, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useAdmin } from './AdminProvider';
import { AdminModal, CollectionBadge, numField, strField } from './AdminUiHelpers';

const EMPTY = { key: '', description: '', environment: 'off', rolloutPct: '0', allowlist: '' };

export function AdminFlagsClient() {
  const { pushToast } = useAdmin();
  const [items, setItems] = useState<Record<string, unknown>[]>([]);
  const [autoCreated, setAutoCreated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/flags', { cache: 'no-store' });
      if (!res.ok) return;
      const d = (await res.json()) as { items?: Record<string, unknown>[]; collectionStatus?: { autoCreated?: boolean } };
      setItems(Array.isArray(d.items) ? d.items : []);
      setAutoCreated(Boolean(d.collectionStatus?.autoCreated));
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  function openNew() { setEditId(null); setForm(EMPTY); setModalOpen(true); }
  function openEdit(item: Record<string, unknown>) {
    setEditId(strField(item, 'id'));
    setForm({
      key: strField(item, 'key'),
      description: strField(item, 'description'),
      environment: strField(item, 'environment', 'off'),
      rolloutPct: String(numField(item, 'rolloutPct', 0)),
      allowlist: Array.isArray(item.allowlist) ? (item.allowlist as string[]).join(', ') : strField(item, 'allowlist'),
    });
    setModalOpen(true);
  }

  async function save() {
    if (!form.key.trim()) { pushToast('error', 'Flag key required'); return; }
    const res = await fetch('/api/admin/flags', {
      method: editId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...(editId ? { id: editId } : {}),
        key: form.key.trim(),
        description: form.description.trim(),
        environment: form.environment,
        rolloutPct: Math.min(100, Math.max(0, Number(form.rolloutPct || 0))),
        allowlist: form.allowlist.split(',').map((s) => s.trim()).filter(Boolean),
      }),
    });
    if (!res.ok) { pushToast('error', 'Save failed'); return; }
    pushToast('success', editId ? 'Flag updated' : 'Flag created');
    setModalOpen(false);
    void load();
  }

  async function remove(id: string) {
    await fetch(`/api/admin/flags?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    setItems((prev) => prev.filter((x) => strField(x, 'id') !== id));
    pushToast('success', 'Flag deleted');
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="space-y-1">
          <h1 className="flex items-center gap-2 text-base font-extrabold"><Flag className="h-5 w-5 text-emerald-500" /> Feature Flags ({items.length})</h1>
          <CollectionBadge name="admin_feature_flags" autoCreated={autoCreated} />
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={openNew} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white"><Plus className="h-3.5 w-3.5" /> Add Flag</button>
          <button type="button" onClick={() => void load()} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700"><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {loading ? <div className="flex justify-center p-10 text-sm text-slate-500"><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading flags...</div> : (
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
              <tr><th className="px-4 py-2.5">Key</th><th className="px-4 py-2.5">Description</th><th className="px-4 py-2.5">Env</th><th className="px-4 py-2.5">Rollout</th><th className="px-4 py-2.5">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((f) => {
                const id = strField(f, 'id');
                const env = strField(f, 'environment', 'off');
                return (
                  <tr key={id}>
                    <td className="px-4 py-2.5 font-mono font-bold">{strField(f, 'key')}</td>
                    <td className="px-4 py-2.5 text-[11px] text-slate-500">{strField(f, 'description', '—')}</td>
                    <td className="px-4 py-2.5"><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${env === 'production' ? 'bg-emerald-500/15 text-emerald-600' : env === 'staging' ? 'bg-amber-500/15 text-amber-600' : 'bg-slate-500/15 text-slate-400'}`}>{env}</span></td>
                    <td className="px-4 py-2.5 font-mono text-[11px]">{numField(f, 'rolloutPct', 0)}%</td>
                    <td className="px-4 py-2.5"><div className="flex gap-1.5"><button type="button" onClick={() => openEdit(f)} className="rounded-lg border border-slate-200 p-1.5 dark:border-slate-700"><Edit3 className="h-3 w-3" /></button><button type="button" onClick={() => void remove(id)} className="rounded-lg border border-rose-500/30 p-1.5 text-rose-500"><Trash2 className="h-3 w-3" /></button></div></td>
                  </tr>
                );
              })}
              {items.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">No feature flags yet.</td></tr>}
            </tbody>
          </table>
        )}
      </div>

      <AdminModal open={modalOpen} title={editId ? 'Edit Feature Flag' : 'Add Feature Flag'} onClose={() => setModalOpen(false)}>
        <div className="space-y-3 text-xs">
          <div><label className="mb-1 block font-semibold">Key *</label><input value={form.key} onChange={(e) => setForm((f) => ({ ...f, key: e.target.value }))} placeholder="beta_router_v2" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Description</label><input value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="mb-1 block font-semibold">Environment</label><select value={form.environment} onChange={(e) => setForm((f) => ({ ...f, environment: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"><option value="off">off</option><option value="staging">staging</option><option value="production">production</option></select></div>
            <div><label className="mb-1 block font-semibold">Rollout % (0–100)</label><input type="number" min={0} max={100} value={form.rolloutPct} onChange={(e) => setForm((f) => ({ ...f, rolloutPct: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          </div>
          <div><label className="mb-1 block font-semibold">Allowlist Emails / IDs (comma-separated)</label><input value={form.allowlist} onChange={(e) => setForm((f) => ({ ...f, allowlist: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-3 py-2 font-semibold dark:border-slate-700">Cancel</button><button type="button" onClick={() => void save()} className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white">Save Flag</button></div>
        </div>
      </AdminModal>
    </div>
  );
}
