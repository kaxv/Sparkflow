'use client';
import { useState } from 'react';
import { Check, Edit3, X } from 'lucide-react';
import type { AdminPlanTier } from '@/lib/admin-types';
import { useAdmin } from './AdminProvider';

export function AdminPlansClient() {
  const { plans, updateAdminState, recordAudit, pushToast } = useAdmin();
  const [editing, setEditing] = useState<AdminPlanTier | null>(null);

  function savePlan() {
    if (!editing) return;
    updateAdminState((p) => ({ ...p, plans: p.plans.map((x) => (x.id === editing.id ? editing : x)) }));
    recordAudit('plan.updated', `plan:${editing.name}`, null, { monthlyInr: editing.priceMonthlyInr, opsQuota: editing.opsQuota });
    pushToast('success', `${editing.name} Plan Updated`);
    setEditing(null);
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        {plans.map((p) => (
          <div key={p.id} className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black">{p.name}</h3>
                <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-600">{p.subscribers} subs</span>
              </div>
              <p className="text-xl font-black">₹{p.priceMonthlyInr.toLocaleString('en-IN')}<span className="text-[11px] font-normal text-slate-400">/mo</span></p>
              <p className="text-[11px] text-slate-400">Annual: ₹{p.priceAnnualInr}/mo · ${p.priceMonthlyUsd}/mo</p>
              <p className="text-xs font-semibold text-indigo-500">{p.opsQuota.toLocaleString()} ops/mo · {p.activeScenariosLimit} scenarios</p>
              <ul className="space-y-1 pt-2 text-[11px] text-slate-500">
                {Object.entries(p.features).map(([k, enabled]) => (
                  <li key={k} className={`flex items-center gap-1.5 ${enabled ? 'text-emerald-600 dark:text-emerald-400' : 'line-through opacity-50'}`}>
                    <Check className="h-3 w-3" /> {k.replace(/([A-Z])/g, ' $1')}
                  </li>
                ))}
              </ul>
            </div>
            <button type="button" onClick={() => setEditing(JSON.parse(JSON.stringify(p)))} className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-1.5 text-xs font-semibold hover:border-amber-500 dark:border-slate-700">
              <Edit3 className="h-3.5 w-3.5" /> Edit Tier
            </button>
          </div>
        ))}
      </div>

      {editing && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-md space-y-3 rounded-2xl border bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
            <div className="flex justify-between"><h3 className="text-sm font-bold">Edit Plan — {editing.name}</h3><button type="button" onClick={() => setEditing(null)}><X className="h-4 w-4 text-slate-400" /></button></div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div><label className="text-[10px] text-slate-400">Monthly (INR ₹)</label><input type="number" value={editing.priceMonthlyInr} onChange={(e) => setEditing({ ...editing, priceMonthlyInr: Number(e.target.value) })} className="mt-1 w-full rounded-lg border px-2.5 py-1.5 font-mono dark:border-slate-700 dark:bg-slate-950" /></div>
              <div><label className="text-[10px] text-slate-400">Annual (INR ₹)</label><input type="number" value={editing.priceAnnualInr} onChange={(e) => setEditing({ ...editing, priceAnnualInr: Number(e.target.value) })} className="mt-1 w-full rounded-lg border px-2.5 py-1.5 font-mono dark:border-slate-700 dark:bg-slate-950" /></div>
              <div><label className="text-[10px] text-slate-400">Operations Quota</label><input type="number" value={editing.opsQuota} onChange={(e) => setEditing({ ...editing, opsQuota: Number(e.target.value) })} className="mt-1 w-full rounded-lg border px-2.5 py-1.5 font-mono dark:border-slate-700 dark:bg-slate-950" /></div>
              <div><label className="text-[10px] text-slate-400">Active Scenarios Cap</label><input type="number" value={editing.activeScenariosLimit} onChange={(e) => setEditing({ ...editing, activeScenariosLimit: Number(e.target.value) })} className="mt-1 w-full rounded-lg border px-2.5 py-1.5 font-mono dark:border-slate-700 dark:bg-slate-950" /></div>
            </div>
            <div className="space-y-1.5 pt-1 text-xs">
              {Object.entries(editing.features).map(([k, val]) => (
                <button key={k} type="button" onClick={() => setEditing({ ...editing, features: { ...editing.features, [k]: !val } })} className="flex w-full items-center justify-between rounded-lg border border-slate-100 px-3 py-1.5 dark:border-slate-800">
                  <span className="capitalize">{k.replace(/([A-Z])/g, ' $1')}</span>
                  <span className={`h-4 w-7 rounded-full p-0.5 ${val ? 'bg-emerald-500' : 'bg-slate-400'}`}><span className={`block h-3 w-3 rounded-full bg-white transition-transform ${val ? 'translate-x-3' : 'translate-x-0'}`} /></span>
                </button>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={() => setEditing(null)} className="rounded-xl border px-3 py-1.5 text-xs dark:border-slate-700">Cancel</button><button type="button" onClick={savePlan} className="rounded-xl bg-amber-500 px-4 py-1.5 text-xs font-bold text-slate-950">Save Tier</button></div>
          </div>
        </div>
      )}
    </div>
  );
}
