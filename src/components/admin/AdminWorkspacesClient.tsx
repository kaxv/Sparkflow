'use client';

import { useCallback, useEffect, useState } from 'react';
import { Building2, Edit3, Loader2, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useAdmin } from './AdminProvider';
import { AdminModal, CollectionBadge, numField, strField } from './AdminUiHelpers';

const EMPTY = { name: '', ownerName: '', ownerEmail: '', plan: 'Free', membersCount: '1', opsLimit: '1000', storageLimitMb: '500', status: 'Active' };

export function AdminWorkspacesClient() {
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
      const res = await fetch('/api/admin/workspaces', { cache: 'no-store' });
      if (!res.ok) return;
      const d = (await res.json()) as { items?: Record<string, unknown>[]; collectionStatus?: { autoCreated?: boolean } };
      setItems(Array.isArray(d.items) ? d.items : []);
      setAutoCreated(Boolean(d.collectionStatus?.autoCreated));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  function openNew() { setEditId(null); setForm(EMPTY); setModalOpen(true); }
  function openEdit(item: Record<string, unknown>) {
    setEditId(strField(item, 'id'));
    setForm({
      name: strField(item, 'name'),
      ownerName: strField(item, 'ownerName'),
      ownerEmail: strField(item, 'ownerEmail'),
      plan: strField(item, 'plan', 'Free'),
      membersCount: String(numField(item, 'membersCount', 1)),
      opsLimit: String(numField(item, 'opsLimit', 1000)),
      storageLimitMb: String(numField(item, 'storageLimitMb', 500)),
      status: strField(item, 'status', 'Active'),
    });
    setModalOpen(true);
  }

  async function save() {
    if (!form.name.trim()) { pushToast('error', 'Workspace name is required'); return; }
    const payload = {
      ...(editId ? { id: editId } : {}),
      name: form.name.trim(),
      ownerName: form.ownerName.trim(),
      ownerEmail: form.ownerEmail.trim(),
      plan: form.plan,
      membersCount: Number(form.membersCount || 1),
      opsLimit: Number(form.opsLimit || 1000),
      storageLimitMb: Number(form.storageLimitMb || 500),
      status: form.status,
    };
    const res = await fetch('/api/admin/workspaces', {
      method: editId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) { pushToast('error', 'Save failed'); return; }
    pushToast('success', editId ? 'Workspace updated' : 'Workspace created');
    setModalOpen(false);
    void load();
  }

  async function remove(id: string) {
    const res = await fetch(`/api/admin/workspaces?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (!res.ok) { pushToast('error', 'Delete failed'); return; }
    setItems((prev) => prev.filter((x) => strField(x, 'id') !== id));
    pushToast('success', 'Workspace deleted');
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="space-y-1">
          <h1 className="flex items-center gap-2 text-base font-extrabold"><Building2 className="h-5 w-5 text-indigo-500" /> Workspaces &amp; Teams ({items.length})</h1>
          <CollectionBadge name="workspaces" autoCreated={autoCreated} />
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={openNew} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white"><Plus className="h-3.5 w-3.5" /> Add Workspace</button>
          <button type="button" onClick={() => void load()} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700"><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {loading ? <div className="flex justify-center p-10 text-sm text-slate-500"><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading workspaces...</div> : (
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
              <tr><th className="px-4 py-2.5">Name</th><th className="px-4 py-2.5">Owner</th><th className="px-4 py-2.5">Plan</th><th className="px-4 py-2.5">Members / Ops Limit</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((w) => {
                const id = strField(w, 'id');
                return (
                  <tr key={id}>
                    <td className="px-4 py-2.5 font-semibold">{strField(w, 'name')}</td>
                    <td className="px-4 py-2.5"><p>{strField(w, 'ownerName', '—')}</p><p className="text-[10px] text-slate-400">{strField(w, 'ownerEmail')}</p></td>
                    <td className="px-4 py-2.5 font-mono text-[11px]">{strField(w, 'plan', 'Free')}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px]">{numField(w, 'membersCount', 1)} · {numField(w, 'opsLimit', 1000).toLocaleString()}</td>
                    <td className="px-4 py-2.5"><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${strField(w, 'status') === 'Active' ? 'bg-emerald-500/15 text-emerald-600' : 'bg-rose-500/15 text-rose-500'}`}>{strField(w, 'status', 'Active')}</span></td>
                    <td className="px-4 py-2.5"><div className="flex gap-1.5"><button type="button" onClick={() => openEdit(w)} className="rounded-lg border border-slate-200 p-1.5 dark:border-slate-700"><Edit3 className="h-3 w-3" /></button><button type="button" onClick={() => void remove(id)} className="rounded-lg border border-rose-500/30 p-1.5 text-rose-500"><Trash2 className="h-3 w-3" /></button></div></td>
                  </tr>
                );
              })}
              {items.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">No workspaces yet. Click <b>Add Workspace</b> to create the first real record.</td></tr>}
            </tbody>
          </table>
        )}
      </div>

      <AdminModal open={modalOpen} title={editId ? 'Edit Workspace' : 'Add Workspace'} onClose={() => setModalOpen(false)}>
        <div className="grid gap-3 text-xs sm:grid-cols-2">
          <div><label className="mb-1 block font-semibold">Workspace Name *</label><input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Plan</label><select value={form.plan} onChange={(e) => setForm((f) => ({ ...f, plan: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"><option>Free</option><option>Starter</option><option>Pro</option><option>Team</option><option>Enterprise</option></select></div>
          <div><label className="mb-1 block font-semibold">Owner Name</label><input value={form.ownerName} onChange={(e) => setForm((f) => ({ ...f, ownerName: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Owner Email</label><input value={form.ownerEmail} onChange={(e) => setForm((f) => ({ ...f, ownerEmail: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Members Count</label><input type="number" value={form.membersCount} onChange={(e) => setForm((f) => ({ ...f, membersCount: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Monthly Ops Limit</label><input type="number" value={form.opsLimit} onChange={(e) => setForm((f) => ({ ...f, opsLimit: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Storage Limit (MB)</label><input type="number" value={form.storageLimitMb} onChange={(e) => setForm((f) => ({ ...f, storageLimitMb: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Status</label><select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"><option>Active</option><option>Paused</option><option>Suspended</option></select></div>
        </div>
        <div className="mt-4 flex justify-end gap-2"><button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700">Cancel</button><button type="button" onClick={() => void save()} className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white">Save Workspace</button></div>
      </AdminModal>
    </div>
  );
}
