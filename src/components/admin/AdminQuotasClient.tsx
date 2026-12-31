'use client';

import { useCallback, useEffect, useState } from 'react';
import { Edit3, Gauge, Loader2, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useAdmin } from './AdminProvider';
import { AdminModal, CollectionBadge, numField, strField } from './AdminUiHelpers';

const EMPTY = { scopeType: 'plan', scopeName: '', monthlyOps: '10000', activeScenarios: '20', maxConnections: '25', webhookRatePerMin: '120', dataTransferGb: '10', autoPauseThreshold: '5', alertChannel: 'both' };

export function AdminQuotasClient() {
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
      const res = await fetch('/api/admin/quotas', { cache: 'no-store' });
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
      scopeType: strField(item, 'scopeType', 'plan'),
      scopeName: strField(item, 'scopeName'),
      monthlyOps: String(numField(item, 'monthlyOps', 10000)),
      activeScenarios: String(numField(item, 'activeScenarios', 20)),
      maxConnections: String(numField(item, 'maxConnections', 25)),
      webhookRatePerMin: String(numField(item, 'webhookRatePerMin', 120)),
      dataTransferGb: String(numField(item, 'dataTransferGb', 10)),
      autoPauseThreshold: String(numField(item, 'autoPauseThreshold', 5)),
      alertChannel: strField(item, 'alertChannel', 'both'),
    });
    setModalOpen(true);
  }

  async function save() {
    if (!form.scopeName.trim()) { pushToast('error', 'Scope name is required'); return; }
    const payload = {
      ...(editId ? { id: editId } : {}),
      scopeType: form.scopeType,
      scopeName: form.scopeName.trim(),
      monthlyOps: Number(form.monthlyOps || 0),
      activeScenarios: Number(form.activeScenarios || 0),
      maxConnections: Number(form.maxConnections || 0),
      webhookRatePerMin: Number(form.webhookRatePerMin || 0),
      dataTransferGb: Number(form.dataTransferGb || 0),
      autoPauseThreshold: Number(form.autoPauseThreshold || 0),
      alertChannel: form.alertChannel,
    };
    const res = await fetch('/api/admin/quotas', {
      method: editId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) { pushToast('error', 'Save failed'); return; }
    pushToast('success', editId ? 'Quota rule updated' : 'Quota rule created');
    setModalOpen(false);
    void load();
  }

  async function remove(id: string) {
    await fetch(`/api/admin/quotas?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    setItems((prev) => prev.filter((x) => strField(x, 'id') !== id));
    pushToast('success', 'Quota rule deleted');
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="space-y-1">
          <h1 className="flex items-center gap-2 text-base font-extrabold"><Gauge className="h-5 w-5 text-amber-500" /> Quotas &amp; Auto-Pause Rules ({items.length})</h1>
          <CollectionBadge name="admin_quotas" autoCreated={autoCreated} />
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={openNew} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white"><Plus className="h-3.5 w-3.5" /> Add Quota Rule</button>
          <button type="button" onClick={() => void load()} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700"><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {loading ? <div className="flex justify-center p-10 text-sm text-slate-500"><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading rules...</div> : (
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
              <tr><th className="px-4 py-2.5">Scope</th><th className="px-4 py-2.5">Monthly Ops</th><th className="px-4 py-2.5">Scenarios</th><th className="px-4 py-2.5">Webhook / Min</th><th className="px-4 py-2.5">Auto-Pause Fails</th><th className="px-4 py-2.5">Alert</th><th className="px-4 py-2.5">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((q) => {
                const id = strField(q, 'id');
                return (
                  <tr key={id}>
                    <td className="px-4 py-2.5"><p className="font-semibold">{strField(q, 'scopeName')}</p><p className="text-[10px] uppercase text-slate-400">{strField(q, 'scopeType', 'plan')}</p></td>
                    <td className="px-4 py-2.5 font-mono text-[11px]">{numField(q, 'monthlyOps').toLocaleString()}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px]">{numField(q, 'activeScenarios')}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px]">{numField(q, 'webhookRatePerMin')}/m</td>
                    <td className="px-4 py-2.5 font-mono text-[11px]">{numField(q, 'autoPauseThreshold')}</td>
                    <td className="px-4 py-2.5 text-[11px] capitalize">{strField(q, 'alertChannel', 'both')}</td>
                    <td className="px-4 py-2.5"><div className="flex gap-1.5"><button type="button" onClick={() => openEdit(q)} className="rounded-lg border border-slate-200 p-1.5 dark:border-slate-700"><Edit3 className="h-3 w-3" /></button><button type="button" onClick={() => void remove(id)} className="rounded-lg border border-rose-500/30 p-1.5 text-rose-500"><Trash2 className="h-3 w-3" /></button></div></td>
                  </tr>
                );
              })}
              {items.length === 0 && <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">No quota rules yet. Click <b>Add Quota Rule</b>.</td></tr>}
            </tbody>
          </table>
        )}
      </div>

      <AdminModal open={modalOpen} title={editId ? 'Edit Quota Rule' : 'Add Quota Rule'} onClose={() => setModalOpen(false)}>
        <div className="grid gap-3 text-xs sm:grid-cols-2">
          <div><label className="mb-1 block font-semibold">Scope Type</label><select value={form.scopeType} onChange={(e) => setForm((f) => ({ ...f, scopeType: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"><option value="plan">plan</option><option value="workspace">workspace</option><option value="user">user</option></select></div>
          <div><label className="mb-1 block font-semibold">Scope Name (e.g. Pro, user@mail)</label><input value={form.scopeName} onChange={(e) => setForm((f) => ({ ...f, scopeName: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Monthly Ops</label><input type="number" value={form.monthlyOps} onChange={(e) => setForm((f) => ({ ...f, monthlyOps: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Active Scenarios Limit</label><input type="number" value={form.activeScenarios} onChange={(e) => setForm((f) => ({ ...f, activeScenarios: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Max Connections</label><input type="number" value={form.maxConnections} onChange={(e) => setForm((f) => ({ ...f, maxConnections: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Webhook Rate / Min</label><input type="number" value={form.webhookRatePerMin} onChange={(e) => setForm((f) => ({ ...f, webhookRatePerMin: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Data Transfer (GB)</label><input type="number" value={form.dataTransferGb} onChange={(e) => setForm((f) => ({ ...f, dataTransferGb: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Auto-Pause After Consecutive Fails</label><input type="number" value={form.autoPauseThreshold} onChange={(e) => setForm((f) => ({ ...f, autoPauseThreshold: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div className="sm:col-span-2"><label className="mb-1 block font-semibold">Alert Channel</label><select value={form.alertChannel} onChange={(e) => setForm((f) => ({ ...f, alertChannel: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"><option value="both">both (Telegram + Email)</option><option value="telegram">telegram</option><option value="email">email</option><option value="none">none</option></select></div>
        </div>
        <div className="mt-4 flex justify-end gap-2"><button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700">Cancel</button><button type="button" onClick={() => void save()} className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white">Save Rule</button></div>
      </AdminModal>
    </div>
  );
}
