'use client';

import { useCallback, useEffect, useState } from 'react';
import { Download, Loader2, Plus, Printer, RefreshCw, Ticket } from 'lucide-react';
import { useAdmin } from './AdminProvider';
import { AdminModal, exportCsv, fmtDateSafe, numField, strField } from './AdminUiHelpers';

const EMPTY = { user_email: '', user_name: '', plan_or_addon: '', amount_inr: '0', method: 'UPI', status: 'paid', tax_pct: '18' };

export function AdminTransactionsClient() {
  const { pushToast } = useAdmin();
  const [items, setItems] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [invoice, setInvoice] = useState<Record<string, unknown> | null>(null);
  const [form, setForm] = useState(EMPTY);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/transactions', { cache: 'no-store' });
      if (!res.ok) return;
      const d = (await res.json()) as { items?: Record<string, unknown>[] };
      setItems(Array.isArray(d.items) ? d.items : []);
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function save() {
    if (!form.plan_or_addon.trim()) { pushToast('error', 'Plan / item name required'); return; }
    const res = await fetch('/api/admin/transactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, amount_inr: Number(form.amount_inr || 0), tax_pct: Number(form.tax_pct || 0) }),
    });
    if (!res.ok) { pushToast('error', 'Failed to record transaction'); return; }
    pushToast('success', 'Transaction recorded');
    setModalOpen(false);
    setForm(EMPTY);
    void load();
  }

  async function setStatus(id: string, status: string) {
    const res = await fetch('/api/admin/transactions', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status }),
    });
    if (!res.ok) { pushToast('error', 'Status update failed'); return; }
    setItems((prev) => prev.map((t) => (strField(t, 'id') === id ? { ...t, status } : t)));
    pushToast('success', `Marked ${status}`);
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <h1 className="flex items-center gap-2 text-base font-extrabold"><Ticket className="h-5 w-5 text-emerald-500" /> Transactions &amp; Invoices ({items.length})</h1>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setModalOpen(true)} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white"><Plus className="h-3.5 w-3.5" /> Record Transaction</button>
          <button type="button" onClick={() => exportCsv('sparkflow_transactions.csv', items)} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700"><Download className="h-3.5 w-3.5" /> CSV</button>
          <button type="button" onClick={() => void load()} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700"><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {loading ? <div className="flex justify-center p-10 text-sm text-slate-500"><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading transactions...</div> : (
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
              <tr><th className="px-4 py-2.5">Date</th><th className="px-4 py-2.5">User / Plan</th><th className="px-4 py-2.5">Method</th><th className="px-4 py-2.5">Amount</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5">Invoice</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((t) => {
                const id = strField(t, 'id');
                const st = strField(t, 'status', 'pending').toLowerCase();
                return (
                  <tr key={id}>
                    <td className="px-4 py-2.5 whitespace-nowrap text-[11px] text-slate-400">{fmtDateSafe(t.created_at ?? t.createdAt)}</td>
                    <td className="px-4 py-2.5"><p className="font-semibold">{strField(t, 'plan_or_addon', strField(t, 'planOrAddon', '—'))}</p><p className="text-[10px] text-slate-400">{strField(t, 'user_email', strField(t, 'userEmail'))}</p></td>
                    <td className="px-4 py-2.5 text-[11px]">{strField(t, 'method', 'UPI')}</td>
                    <td className="px-4 py-2.5 font-mono font-bold">₹{numField(t, 'amount_inr', numField(t, 'amountInr', 0)).toLocaleString('en-IN')}</td>
                    <td className="px-4 py-2.5">
                      <select value={st} onChange={(e) => void setStatus(id, e.target.value)} className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-bold uppercase dark:border-slate-700 dark:bg-slate-950">
                        <option value="paid">paid</option><option value="pending">pending</option><option value="failed">failed</option><option value="refunded">refunded</option>
                      </select>
                    </td>
                    <td className="px-4 py-2.5"><button type="button" onClick={() => setInvoice(t)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold dark:border-slate-700"><Printer className="h-3 w-3" /> View</button></td>
                  </tr>
                );
              })}
              {items.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">No transactions yet.</td></tr>}
            </tbody>
          </table>
        )}
      </div>

      <AdminModal open={modalOpen} title="Record Manual Transaction / Bonus Credit" onClose={() => setModalOpen(false)}>
        <div className="grid gap-3 text-xs sm:grid-cols-2">
          <div><label className="mb-1 block font-semibold">User Email</label><input value={form.user_email} onChange={(e) => setForm((f) => ({ ...f, user_email: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Plan / Addon *</label><input value={form.plan_or_addon} onChange={(e) => setForm((f) => ({ ...f, plan_or_addon: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Amount (INR ₹)</label><input type="number" value={form.amount_inr} onChange={(e) => setForm((f) => ({ ...f, amount_inr: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Method</label><select value={form.method} onChange={(e) => setForm((f) => ({ ...f, method: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"><option>UPI</option><option>Card</option><option>NEFT/IMPS</option><option>PayPal</option><option>Bonus Credit</option></select></div>
          <div><label className="mb-1 block font-semibold">Status</label><select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"><option value="paid">paid</option><option value="pending">pending</option><option value="failed">failed</option><option value="refunded">refunded</option></select></div>
          <div><label className="mb-1 block font-semibold">GST / Tax %</label><input type="number" value={form.tax_pct} onChange={(e) => setForm((f) => ({ ...f, tax_pct: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
        </div>
        <div className="mt-4 flex justify-end gap-2"><button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700">Cancel</button><button type="button" onClick={() => void save()} className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white">Save Transaction</button></div>
      </AdminModal>

      <AdminModal open={Boolean(invoice)} title={`Invoice — ${strField(invoice, 'id')}`} onClose={() => setInvoice(null)}>
        {invoice && (
          <div className="space-y-3 text-xs">
            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700 space-y-1">
              <p className="text-sm font-black">Sparkflow Tax Invoice</p>
              <p><b>Invoice ID:</b> {strField(invoice, 'id')}</p>
              <p><b>Date:</b> {fmtDateSafe(invoice.created_at ?? invoice.createdAt)}</p>
              <p><b>Customer:</b> {strField(invoice, 'user_email', strField(invoice, 'userEmail', '—'))}</p>
              <p><b>Item:</b> {strField(invoice, 'plan_or_addon', strField(invoice, 'planOrAddon', '—'))}</p>
              <p><b>Amount (INR):</b> ₹{numField(invoice, 'amount_inr', numField(invoice, 'amountInr', 0)).toLocaleString('en-IN')} (GST {numField(invoice, 'tax_pct', 18)}%)</p>
              <p><b>Status:</b> <span className="uppercase font-bold">{strField(invoice, 'status')}</span></p>
            </div>
            <div className="flex justify-end"><button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white"><Printer className="h-3.5 w-3.5" /> Print / Save PDF</button></div>
          </div>
        )}
      </AdminModal>
    </div>
  );
}
