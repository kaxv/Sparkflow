'use client';

import { useCallback, useEffect, useState } from 'react';
import { Edit3, Loader2, Plus, RefreshCw, Tag, Trash2 } from 'lucide-react';
import { useAdmin } from './AdminProvider';
import { AdminModal, CollectionBadge, numField, strField } from './AdminUiHelpers';

const EMPTY = { code: '', discountType: 'percent', discountValue: '20', allowedPlans: 'pro, team', usageLimit: '100', expiresAt: '', isActive: true };

export function AdminCouponsClient() {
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
      const res = await fetch('/api/admin/coupons', { cache: 'no-store' });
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
      code: strField(item, 'code'),
      discountType: strField(item, 'discountType', 'percent'),
      discountValue: String(numField(item, 'discountValue', 20)),
      allowedPlans: Array.isArray(item.allowedPlans) ? (item.allowedPlans as string[]).join(', ') : strField(item, 'allowedPlans'),
      usageLimit: String(numField(item, 'usageLimit', 100)),
      expiresAt: strField(item, 'expiresAt'),
      isActive: item.isActive !== false,
    });
    setModalOpen(true);
  }

  async function save() {
    if (!form.code.trim()) { pushToast('error', 'Coupon code required'); return; }
    const res = await fetch('/api/admin/coupons', {
      method: editId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...(editId ? { id: editId } : {}),
        code: form.code.trim().toUpperCase(),
        discountType: form.discountType,
        discountValue: Number(form.discountValue || 0),
        allowedPlans: form.allowedPlans.split(',').map((s) => s.trim()).filter(Boolean),
        usageLimit: Number(form.usageLimit || 0),
        expiresAt: form.expiresAt,
        isActive: form.isActive,
      }),
    });
    if (!res.ok) { pushToast('error', 'Save failed'); return; }
    pushToast('success', editId ? 'Coupon updated' : 'Coupon created');
    setModalOpen(false);
    void load();
  }

  async function remove(id: string) {
    await fetch(`/api/admin/coupons?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    setItems((prev) => prev.filter((x) => strField(x, 'id') !== id));
    pushToast('success', 'Coupon deleted');
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="space-y-1">
          <h1 className="flex items-center gap-2 text-base font-extrabold"><Tag className="h-5 w-5 text-pink-500" /> Coupons &amp; Promo Codes ({items.length})</h1>
          <CollectionBadge name="admin_coupons" autoCreated={autoCreated} />
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={openNew} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white"><Plus className="h-3.5 w-3.5" /> Add Coupon</button>
          <button type="button" onClick={() => void load()} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700"><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {loading ? <div className="flex justify-center p-10 text-sm text-slate-500"><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading coupons...</div> : (
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
              <tr><th className="px-4 py-2.5">Code</th><th className="px-4 py-2.5">Discount</th><th className="px-4 py-2.5">Usage</th><th className="px-4 py-2.5">Expires</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((c) => {
                const id = strField(c, 'id');
                return (
                  <tr key={id}>
                    <td className="px-4 py-2.5 font-mono font-bold">{strField(c, 'code')}</td>
                    <td className="px-4 py-2.5 font-mono">{strField(c, 'discountType') === 'flat' ? `₹${numField(c, 'discountValue')}` : `${numField(c, 'discountValue')}%`}</td>
                    <td className="px-4 py-2.5 font-mono">{numField(c, 'usedCount')} / {numField(c, 'usageLimit')}</td>
                    <td className="px-4 py-2.5 text-[11px]">{strField(c, 'expiresAt', 'No expiry')}</td>
                    <td className="px-4 py-2.5"><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${c.isActive === false ? 'bg-slate-500/15 text-slate-400' : 'bg-emerald-500/15 text-emerald-600'}`}>{c.isActive === false ? 'Inactive' : 'Active'}</span></td>
                    <td className="px-4 py-2.5"><div className="flex gap-1.5"><button type="button" onClick={() => openEdit(c)} className="rounded-lg border border-slate-200 p-1.5 dark:border-slate-700"><Edit3 className="h-3 w-3" /></button><button type="button" onClick={() => void remove(id)} className="rounded-lg border border-rose-500/30 p-1.5 text-rose-500"><Trash2 className="h-3 w-3" /></button></div></td>
                  </tr>
                );
              })}
              {items.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">No coupons yet.</td></tr>}
            </tbody>
          </table>
        )}
      </div>

      <AdminModal open={modalOpen} title={editId ? 'Edit Coupon' : 'Create Coupon'} onClose={() => setModalOpen(false)}>
        <div className="grid gap-3 text-xs sm:grid-cols-2">
          <div><label className="mb-1 block font-semibold">Code *</label><input value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))} placeholder="SPARK20" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Discount Type</label><select value={form.discountType} onChange={(e) => setForm((f) => ({ ...f, discountType: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"><option value="percent">Percent (%)</option><option value="flat">Flat (₹)</option></select></div>
          <div><label className="mb-1 block font-semibold">Value</label><input type="number" value={form.discountValue} onChange={(e) => setForm((f) => ({ ...f, discountValue: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Usage Limit</label><input type="number" value={form.usageLimit} onChange={(e) => setForm((f) => ({ ...f, usageLimit: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Allowed Plans</label><input value={form.allowedPlans} onChange={(e) => setForm((f) => ({ ...f, allowedPlans: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Expiry Date</label><input type="date" value={form.expiresAt} onChange={(e) => setForm((f) => ({ ...f, expiresAt: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
        </div>
        <label className="mt-3 inline-flex items-center gap-2 text-xs font-semibold"><input type="checkbox" checked={form.isActive} onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))} /> Active</label>
        <div className="mt-4 flex justify-end gap-2"><button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700">Cancel</button><button type="button" onClick={() => void save()} className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white">Save Coupon</button></div>
      </AdminModal>
    </div>
  );
}
