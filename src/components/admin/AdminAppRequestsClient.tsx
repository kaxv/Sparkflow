'use client';

import { useCallback, useEffect, useState } from 'react';
import { Edit3, Loader2, MessageSquarePlus, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useAdmin } from './AdminProvider';
import { AdminModal, CollectionBadge, numField, strField } from './AdminUiHelpers';

const EMPTY = { appName: '', category: 'Social', requestedBy: '', votes: '1', status: 'Under Review', replyNote: '' };

export function AdminAppRequestsClient() {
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
      const res = await fetch('/api/admin/app-requests', { cache: 'no-store' });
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
      appName: strField(item, 'appName'),
      category: strField(item, 'category', 'Social'),
      requestedBy: strField(item, 'requestedBy'),
      votes: String(numField(item, 'votes', 1)),
      status: strField(item, 'status', 'Under Review'),
      replyNote: strField(item, 'replyNote'),
    });
    setModalOpen(true);
  }

  async function save() {
    if (!form.appName.trim()) { pushToast('error', 'App name required'); return; }
    const res = await fetch('/api/admin/app-requests', {
      method: editId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...(editId ? { id: editId } : {}), ...form, votes: Number(form.votes || 1) }),
    });
    if (!res.ok) { pushToast('error', 'Save failed'); return; }
    pushToast('success', editId ? 'Request updated' : 'Request added');
    setModalOpen(false);
    void load();
  }

  async function remove(id: string) {
    await fetch(`/api/admin/app-requests?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    setItems((prev) => prev.filter((x) => strField(x, 'id') !== id));
    pushToast('success', 'Request deleted');
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="space-y-1">
          <h1 className="flex items-center gap-2 text-base font-extrabold"><MessageSquarePlus className="h-5 w-5 text-cyan-500" /> App Requests ({items.length})</h1>
          <CollectionBadge name="admin_app_requests" autoCreated={autoCreated} />
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={openNew} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white"><Plus className="h-3.5 w-3.5" /> Add Request</button>
          <button type="button" onClick={() => void load()} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700"><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {loading ? <div className="flex justify-center p-10 text-sm text-slate-500"><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading requests...</div> : (
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
              <tr><th className="px-4 py-2.5">App Name</th><th className="px-4 py-2.5">Requested By</th><th className="px-4 py-2.5">Votes</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((r) => {
                const id = strField(r, 'id');
                return (
                  <tr key={id}>
                    <td className="px-4 py-2.5"><p className="font-semibold">{strField(r, 'appName')}</p><p className="text-[10px] text-slate-400">{strField(r, 'category')}</p></td>
                    <td className="px-4 py-2.5 text-[11px]">{strField(r, 'requestedBy', '—')}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px]">{numField(r, 'votes', 1)}</td>
                    <td className="px-4 py-2.5"><span className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-[10px] font-bold text-indigo-600 dark:text-indigo-300">{strField(r, 'status', 'Under Review')}</span></td>
                    <td className="px-4 py-2.5"><div className="flex gap-1.5"><button type="button" onClick={() => openEdit(r)} className="rounded-lg border border-slate-200 p-1.5 dark:border-slate-700"><Edit3 className="h-3 w-3" /></button><button type="button" onClick={() => void remove(id)} className="rounded-lg border border-rose-500/30 p-1.5 text-rose-500"><Trash2 className="h-3 w-3" /></button></div></td>
                  </tr>
                );
              })}
              {items.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">No app requests yet.</td></tr>}
            </tbody>
          </table>
        )}
      </div>

      <AdminModal open={modalOpen} title={editId ? 'Update App Request' : 'Add App Request'} onClose={() => setModalOpen(false)}>
        <div className="grid gap-3 text-xs sm:grid-cols-2">
          <div><label className="mb-1 block font-semibold">App Name *</label><input value={form.appName} onChange={(e) => setForm((f) => ({ ...f, appName: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Category</label><input value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Requested By</label><input value={form.requestedBy} onChange={(e) => setForm((f) => ({ ...f, requestedBy: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Status</label><select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"><option>Under Review</option><option>Planned</option><option>In Progress</option><option>Shipped</option><option>Declined</option></select></div>
          <div className="sm:col-span-2"><label className="mb-1 block font-semibold">Admin Reply Note</label><textarea rows={2} value={form.replyNote} onChange={(e) => setForm((f) => ({ ...f, replyNote: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
        </div>
        <div className="mt-4 flex justify-end gap-2"><button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700">Cancel</button><button type="button" onClick={() => void save()} className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white">Save</button></div>
      </AdminModal>
    </div>
  );
}
