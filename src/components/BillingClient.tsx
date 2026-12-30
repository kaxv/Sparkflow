'use client';
import { useState } from 'react';
import { Check, CreditCard, Download, Landmark, Plus, Smartphone, Sparkles } from 'lucide-react';
import type { InvoiceRecord } from '@/lib/workspace-types';
import { useWorkspace } from './WorkspaceProvider';

const PLANS = [
  { id: 'Free', priceInr: 0, priceUsd: 0, ops: '1,000 ops/mo', features: ['2 active scenarios', '512 MB transfer', 'Community support'] },
  { id: 'Core', priceInr: 799, priceUsd: 9, ops: '10,000 ops/mo', features: ['Unlimited scenarios', '5 GB transfer', 'Webhook queue'] },
  { id: 'Pro', priceInr: 1349, priceUsd: 16, ops: '20,000 ops/mo', features: ['Priority execution', '10 GB transfer', 'Custom apps & retries'] },
  { id: 'Enterprise', priceInr: 4999, priceUsd: 59, ops: '1,50,000 ops/mo', features: ['SSO / SAML 2.0', '50 GB transfer', 'Dedicated SLA & audit'] },
] as const;

export function BillingClient() {
  const { activeWorkspace, orgSettings, invoices, updateState, pushToast, addAuditLog, userRole } = useWorkspace();
  const [cycle, setCycle] = useState<'Monthly' | 'Annual'>('Monthly');
  const [currency, setCurrency] = useState<'INR' | 'USD'>(orgSettings.currency || 'INR');
  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'card' | 'bank'>('upi');

  if (userRole === 'member' || userRole === 'viewer') {
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-amber-400/40 bg-amber-50/40 p-8 text-center dark:bg-amber-950/10">
        <h2 className="text-sm font-bold text-amber-700 dark:text-amber-300">Restricted Access</h2>
        <p className="mt-1 text-xs text-slate-500">Only workspace Owners and Admins can view or manage Subscription &amp; Billing.</p>
      </div>
    );
  }

  const fmt = (inr: number, usd: number) => (currency === 'INR' ? `₹${inr.toLocaleString('en-IN')}` : `$${usd}`);
  const opsPct = Math.min(100, Math.round((activeWorkspace.operationsUsed / Math.max(1, activeWorkspace.operationsLimit)) * 100));
  const dataPct = Math.min(100, Math.round((activeWorkspace.dataTransferMb / Math.max(1, activeWorkspace.dataTransferLimitMb)) * 100));

  function buyExtraOps() {
    updateState((p) => ({
      ...p,
      workspaces: p.workspaces.map((w) =>
        w.id === p.activeWorkspaceId ? { ...w, operationsLimit: w.operationsLimit + 10000 } : w
      ),
    }));
    addAuditLog('billing.updated', activeWorkspace.name, 'Added +10,000 extra operations pack.');
    pushToast('success', '+10,000 Operations Added', 'Updated quota is active immediately.');
  }

  function switchPlan(planId: (typeof PLANS)[number]['id']) {
    const newLimit = planId === 'Free' ? 1000 : planId === 'Core' ? 10000 : planId === 'Pro' ? 20000 : 150000;
    updateState((p) => ({
      ...p,
      workspaces: p.workspaces.map((w) => (w.id === p.activeWorkspaceId ? { ...w, plan: planId, operationsLimit: newLimit } : w)),
    }));
    addAuditLog('billing.updated', activeWorkspace.name, `Switched plan to ${planId} (${cycle}).`);
    pushToast('success', `Plan Updated to ${planId}`, `${cycle} billing selected.`);
  }

  function downloadInvoicePdf(inv: InvoiceRecord) {
    const base = currency === 'INR' ? inv.amountInr : inv.amountUsd;
    const tax = Number(((base * inv.taxPct) / 100).toFixed(2));
    const total = Number((base + tax).toFixed(2));
    const html = `<html><head><title>${inv.id}</title><style>body{font-family:sans-serif;padding:40px;color:#0f172a}table{width:100%;border-collapse:collapse;margin-top:24px}th,td{border:1px solid #cbd5e1;padding:10px;text-align:left}</style></head><body><h1>Sparkflow Tax Invoice</h1><p><b>Invoice:</b> ${inv.id} &nbsp; | &nbsp; <b>Date:</b> ${inv.date} &nbsp; | &nbsp; <b>Status:</b> ${inv.status}</p><p><b>Workspace:</b> ${activeWorkspace.name}</p><table><thead><tr><th>Plan</th><th>Base</th><th>GST / Tax (${inv.taxPct}%)</th><th>Total</th></tr></thead><tbody><tr><td>${inv.plan}</td><td>${currency === 'INR' ? '₹' : '$'}${base}</td><td>${currency === 'INR' ? '₹' : '$'}${tax}</td><td><b>${currency === 'INR' ? '₹' : '$'}${total}</b></td></tr></tbody></table><script>window.print()</script></body></html>`;
    const win = window.open('', '_blank');
    if (win) { win.document.write(html); win.document.close(); }
    else pushToast('info', 'Invoice Ready', 'Allow popups to print PDF invoice.');
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-6">
      {/* Current Plan Summary */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-indigo-500/30 bg-white p-6 shadow-sm dark:bg-slate-900">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-500">Current Subscription</p>
          <h2 className="mt-1 text-2xl font-black">{activeWorkspace.plan} Plan</h2>
          <p className="text-xs text-slate-500">{cycle} billing · Next renewal {activeWorkspace.resetDate}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 p-0.5 text-xs dark:border-slate-700">
            {(['Monthly', 'Annual'] as const).map((c) => <button key={c} type="button" onClick={() => setCycle(c)} className={`rounded-lg px-3 py-1 font-semibold ${cycle === c ? 'bg-indigo-600 text-white' : 'text-slate-500'}`}>{c}</button>)}
          </div>
          <div className="inline-flex rounded-xl border border-slate-200 p-0.5 text-xs dark:border-slate-700">
            {(['INR', 'USD'] as const).map((cur) => <button key={cur} type="button" onClick={() => setCurrency(cur)} className={`rounded-lg px-3 py-1 font-semibold ${currency === cur ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'text-slate-500'}`}>{cur === 'INR' ? '₹ INR' : '$ USD'}</button>)}
          </div>
          <button type="button" onClick={buyExtraOps} className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"><Plus className="h-3.5 w-3.5" /> Add 10k Ops Pack</button>
        </div>
      </div>

      {/* Usage Meters */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Operations Quota', value: `${activeWorkspace.operationsUsed.toLocaleString()} / ${activeWorkspace.operationsLimit.toLocaleString()}`, pct: opsPct, cls: opsPct >= 80 ? 'bg-amber-500' : 'bg-indigo-600' },
          { label: 'Data Transfer', value: `${(activeWorkspace.dataTransferMb / 1024).toFixed(2)} / ${(activeWorkspace.dataTransferLimitMb / 1024).toFixed(0)} GB`, pct: dataPct, cls: 'bg-sky-500' },
          { label: 'Active Scenarios Limit', value: 'Unlimited', pct: 35, cls: 'bg-emerald-500' },
          { label: 'Data Store Storage', value: '2.0 / 50 MB', pct: 4, cls: 'bg-violet-500' },
        ].map((m) => (
          <div key={m.label} className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-[11px] font-semibold text-slate-400">{m.label}</p>
            <p className="mt-1 text-sm font-bold">{m.value}</p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className={`h-full rounded-full ${m.cls}`} style={{ width: `${m.pct}%` }} /></div>
          </div>
        ))}
      </div>

      {/* Plan Cards */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {PLANS.map((p) => {
          const isCur = activeWorkspace.plan === p.id;
          const mult = cycle === 'Annual' ? 0.8 : 1;
          return (
            <div key={p.id} className={`flex flex-col justify-between rounded-2xl border p-5 ${isCur ? 'border-2 border-indigo-500 bg-indigo-50/30 dark:bg-indigo-950/20' : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'}`}>
              <div>
                <div className="flex items-center justify-between"><h3 className="text-sm font-bold">{p.id}</h3>{isCur && <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[9px] font-bold text-white">Current</span>}</div>
                <p className="mt-2 text-2xl font-black">{fmt(Math.round(p.priceInr * mult), Math.round(p.priceUsd * mult))}<span className="text-xs font-normal text-slate-400">/mo</span></p>
                <p className="mt-1 text-[11px] font-semibold text-indigo-500">{p.ops}</p>
                <ul className="mt-3 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                  {p.features.map((f) => <li key={f} className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-emerald-500" /> {f}</li>)}
                </ul>
              </div>
              <button type="button" disabled={isCur} onClick={() => switchPlan(p.id)} className={`mt-4 w-full rounded-xl py-2 text-xs font-semibold ${isCur ? 'bg-slate-200 text-slate-500 dark:bg-slate-800' : 'bg-indigo-600 text-white hover:bg-indigo-700'}`}>
                {isCur ? 'Active Plan' : `Switch to ${p.id}`}
              </button>
            </div>
          );
        })}
      </div>

      {/* Payment Methods (UPI / Card / Bank Transfer) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-bold"><Sparkles className="h-4 w-4 text-indigo-500" /> Payment Methods</h3>
        <div className="grid gap-3 sm:grid-cols-3">
          {([
            { id: 'upi', title: 'UPI Autopay / QR', sub: 'GPay, PhonePe, Paytm, BHIM', icon: Smartphone },
            { id: 'card', title: 'Saved Card (•••• 4242)', sub: 'Visa / Mastercard / RuPay', icon: CreditCard },
            { id: 'bank', title: 'Bank Transfer (NEFT/IMPS)', sub: 'Annual Enterprise Invoices', icon: Landmark },
          ] as const).map((pm) => {
            const Icon = pm.icon;
            return (
              <button key={pm.id} type="button" onClick={() => { setPaymentMethod(pm.id); pushToast('info', 'Payment Method Selected', pm.title); }} className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition ${paymentMethod === pm.id ? 'border-2 border-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/20' : 'border-slate-200 dark:border-slate-800'}`}>
                <Icon className="mt-0.5 h-5 w-5 text-indigo-500" />
                <div><p className="text-xs font-bold">{pm.title}</p><p className="text-[11px] text-slate-400">{pm.sub}</p></div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Invoices Table with GST Breakdown */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 px-5 py-3 dark:border-slate-800"><h3 className="text-sm font-bold">Billing &amp; Invoices (incl. 18% GST preview)</h3></div>
        <table className="w-full min-w-[680px] text-left text-xs">
          <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
            <tr><th className="px-4 py-3">Invoice ID</th><th className="px-4 py-3">Date</th><th className="px-4 py-3">Plan</th><th className="px-4 py-3">Base</th><th className="px-4 py-3">GST / Tax</th><th className="px-4 py-3">Total</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">PDF</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {invoices.map((inv) => {
              const base = currency === 'INR' ? inv.amountInr : inv.amountUsd;
              const tax = Math.round((base * inv.taxPct) / 100);
              return (
                <tr key={inv.id}>
                  <td className="px-4 py-3 font-mono font-bold">{inv.id}</td>
                  <td className="px-4 py-3 text-slate-500">{inv.date}</td>
                  <td className="px-4 py-3">{inv.plan}</td>
                  <td className="px-4 py-3 font-mono">{currency === 'INR' ? `₹${base}` : `$${base}`}</td>
                  <td className="px-4 py-3 font-mono text-slate-500">{currency === 'INR' ? `₹${tax}` : `$${tax}`} ({inv.taxPct}%)</td>
                  <td className="px-4 py-3 font-mono font-bold">{currency === 'INR' ? `₹${base + tax}` : `$${base + tax}`}</td>
                  <td className="px-4 py-3"><span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-600">{inv.status}</span></td>
                  <td className="px-4 py-3"><button type="button" onClick={() => downloadInvoicePdf(inv)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[10px] font-semibold hover:border-indigo-500 dark:border-slate-700"><Download className="h-3 w-3" /> PDF</button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
