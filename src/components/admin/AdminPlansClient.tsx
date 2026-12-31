'use client';

import { useCallback, useEffect, useState } from 'react';
import { CreditCard, Edit3, Loader2, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useAdmin } from './AdminProvider';
import { AdminModal, CollectionBadge, numField, strField } from './AdminUiHelpers';

const EMPTY = { id: '', name: '', priceMonthlyInr: '0', priceAnnualInr: '0', priceMonthlyUsd: '0', priceAnnualUsd: '0', opsQuota: '1000', activeScenariosLimit: '5', isActive: true, customWebhooks: true, teamSeats: false, subMinuteSchedule: false, priorityRetries: false, ssoSaml: false };

export function AdminPlansClient() {
  const { pushToast } = useAdmin();
  const [plans, setPlans] = useState<Record<string, unknown>[]>([]);
  const [autoCreated, setAutoCreated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/plans', { cache: 'no-store' });
      if (!res.ok) return;
      const d = (await res.json()) as { items?: Record<string, unknown>[]; collectionStatus?: { autoCreated?: boolean } };
      setPlans(Array.isArray(d.items) ? d.items : []);
      setAutoCreated(Boolean(d.collectionStatus?.autoCreated));
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  function openNew() { setEditId(null); setForm(EMPTY); setModalOpen(true); }
  function openEdit(p: Record<string, unknown>) {
    const feats = (p.features && typeof p.features === 'object' ? p.features : {}) as Record<string, unknown>;
    setEditId(strField(p, 'id'));
    setForm({
      id: strField(p, 'id'),
      name: strField(p, 'name'),
      priceMonthlyInr: String(numField(p, 'priceMonthlyInr', numField(p, 'price_inr', 0))),
      priceAnnualInr: String(numField(p, 'priceAnnualInr', 0)),
      priceMonthlyUsd: String(numField(p, 'priceMonthlyUsd', 0)),
      priceAnnualUsd: String(numField(p, 'priceAnnualUsd', 0)),
      opsQuota: String(numField(p, 'opsQuota', 1000)),
      activeScenariosLimit: String(numField(p, 'activeScenariosLimit', 5)),
      isActive: p.isActive !== false,
      customWebhooks: Boolean(feats.customWebhooks ?? true),
      teamSeats: Boolean(feats.teamSeats),
      subMinuteSchedule: Boolean(feats.subMinuteSchedule),
      priorityRetries: Boolean(feats.priorityRetries),
      ssoSaml: Boolean(feats.ssoSaml),
    });
    setModalOpen(true);
  }

  async function save() {
    if (!form.name.trim()) { pushToast('error', 'Plan name required'); return; }
    const id = (editId || form.id || form.name).trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '_');
    const res = await fetch('/api/admin/plans', {
      method: editId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id,
        name: form.name.trim(),
        price_inr: Number(form.priceMonthlyInr || 0),
        priceMonthlyInr: Number(form.priceMonthlyInr || 0),
        priceAnnualInr: Number(form.priceAnnualInr || 0),
        priceMonthlyUsd: Number(form.priceMonthlyUsd || 0),
        priceAnnualUsd: Number(form.priceAnnualUsd || 0),
        opsQuota: Number(form.opsQuota || 0),
        activeScenariosLimit: Number(form.activeScenariosLimit || 0),
        isActive: form.isActive,
        features: {
          customWebhooks: form.customWebhooks,
          teamSeats: form.teamSeats,
          subMinuteSchedule: form.subMinuteSchedule,
          priorityRetries: form.priorityRetries,
          ssoSaml: form.ssoSaml,
        },
      }),
    });
    if (!res.ok) { pushToast('error', 'Save failed'); return; }
    pushToast('success', editId ? 'Plan updated' : 'Plan created');
    setModalOpen(false);
    void load();
  }

  async function remove(id: string) {
    await fetch(`/api/admin/plans?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    setPlans((prev) => prev.filter((x) => strField(x, 'id') !== id));
    pushToast('success', 'Plan deleted');
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="space-y-1">
          <h1 className="flex items-center gap-2 text-base font-extrabold"><CreditCard className="h-5 w-5 text-amber-500" /> Plans &amp; Pricing ({plans.length})</h1>
          <CollectionBadge name="plans" autoCreated={autoCreated} />
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={openNew} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white"><Plus className="h-3.5 w-3.5" /> Add Plan</button>
          <button type="button" onClick={() => void load()} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700"><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
        </div>
      </div>

      {loading ? <div className="flex justify-center rounded-2xl border border-slate-200 bg-white p-10 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900"><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading plans...</div> : plans.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-400 dark:border-slate-800 dark:bg-slate-900">No plans yet. Click <b>Add Plan</b> to create your pricing tiers.</div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {plans.map((p) => {
            const id = strField(p, 'id');
            return (
              <div key={id} className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold">{strField(p, 'name', id)}</p>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${p.isActive === false ? 'bg-slate-500/15 text-slate-400' : 'bg-emerald-500/15 text-emerald-600'}`}>{p.isActive === false ? 'Inactive' : 'Active'}</span>
                </div>
                <p className="font-mono text-2xl font-black">₹{numField(p, 'priceMonthlyInr', numField(p, 'price_inr', 0)).toLocaleString('en-IN')}<span className="text-xs font-normal text-slate-400">/mo</span></p>
                <p className="text-[11px] text-slate-500">{numField(p, 'opsQuota').toLocaleString()} ops · {numField(p, 'activeScenariosLimit')} scenarios · ${numField(p, 'priceMonthlyUsd')}/mo USD</p>
                <div className="flex gap-1.5 pt-2">
                  <button type="button" onClick={() => openEdit(p)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold dark:border-slate-700"><Edit3 className="h-3 w-3" /> Edit</button>
                  <button type="button" onClick={() => void remove(id)} className="rounded-lg border border-rose-500/30 p-1.5 text-rose-500"><Trash2 className="h-3 w-3" /></button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <AdminModal open={modalOpen} title={editId ? 'Edit Plan Tier' : 'Create Plan Tier'} onClose={() => setModalOpen(false)}>
        <div className="space-y-3 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="mb-1 block font-semibold">Plan Name *</label><input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="Pro Plan" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
            <div><label className="mb-1 block font-semibold">Plan Slug / ID</label><input disabled={Boolean(editId)} value={form.id} onChange={(e) => setForm((f) => ({ ...f, id: e.target.value }))} placeholder="pro" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950" /></div>
            <div><label className="mb-1 block font-semibold">Monthly (INR ₹)</label><input type="number" value={form.priceMonthlyInr} onChange={(e) => setForm((f) => ({ ...f, priceMonthlyInr: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
            <div><label className="mb-1 block font-semibold">Annual (INR ₹)</label><input type="number" value={form.priceAnnualInr} onChange={(e) => setForm((f) => ({ ...f, priceAnnualInr: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
            <div><label className="mb-1 block font-semibold">Monthly (USD $)</label><input type="number" value={form.priceMonthlyUsd} onChange={(e) => setForm((f) => ({ ...f, priceMonthlyUsd: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
            <div><label className="mb-1 block font-semibold">Annual (USD $)</label><input type="number" value={form.priceAnnualUsd} onChange={(e) => setForm((f) => ({ ...f, priceAnnualUsd: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
            <div><label className="mb-1 block font-semibold">Monthly Ops Quota</label><input type="number" value={form.opsQuota} onChange={(e) => setForm((f) => ({ ...f, opsQuota: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
            <div><label className="mb-1 block font-semibold">Active Scenarios Limit</label><input type="number" value={form.activeScenariosLimit} onChange={(e) => setForm((f) => ({ ...f, activeScenariosLimit: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          </div>
          <div className="flex flex-wrap gap-3">
            {([['isActive', 'Active'], ['customWebhooks', 'Custom Webhooks'], ['teamSeats', 'Team Seats'], ['subMinuteSchedule', 'Sub-Min Schedule'], ['priorityRetries', 'Priority Retries'], ['ssoSaml', 'SSO/SAML']] as const).map(([k, lbl]) => (
              <label key={k} className="inline-flex items-center gap-1.5 font-semibold"><input type="checkbox" checked={Boolean(form[k])} onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.checked }))} /> {lbl}</label>
            ))}
          </div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-3 py-2 font-semibold dark:border-slate-700">Cancel</button><button type="button" onClick={() => void save()} className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white">Save Plan</button></div>
        </div>
      </AdminModal>
    </div>
  );
}
