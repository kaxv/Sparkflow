'use client';
import { useState } from 'react';
import { Download, Gift, RotateCcw, Search } from 'lucide-react';
import type { AdminTransaction } from '@/lib/admin-types';
import { AdminConfirmDialog } from './AdminConfirmDialog';
import { useAdmin } from './AdminProvider';
import { CustomSelect } from '@/components/CustomSelect';

export function AdminTransactionsClient() {
  const { transactions, updateAdminState, recordAudit, pushToast, hasPerm } = useAdmin();
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [refundTarget, setRefundTarget] = useState<AdminTransaction | null>(null);
  const [grantEmail, setGrantEmail] = useState('');
  const [grantOps, setGrantOps] = useState('5000');

  const canRefund = hasPerm('transactions.refund');

  const visible = transactions.filter((t) => {
    if (statusFilter !== 'all' && t.status !== statusFilter) return false;
    const s = q.trim().toLowerCase();
    return !s || t.id.toLowerCase().includes(s) || t.userEmail.toLowerCase().includes(s) || t.userName.toLowerCase().includes(s);
  });

  function printInvoice(t: AdminTransaction) {
    const tax = Math.round((t.amountInr * t.taxPct) / 100);
    const html = `<html><head><title>${t.id}</title><style>body{font-family:sans-serif;padding:40px}table{width:100%;border-collapse:collapse;margin-top:20px}th,td{border:1px solid #ccc;padding:10px;text-align:left}</style></head><body><h1>Sparkflow Tax Invoice</h1><p><b>ID:</b> ${t.id} | <b>Customer:</b> ${t.userName} (${t.userEmail}) | <b>Date:</b> ${t.createdAt}</p><table><tr><th>Description</th><th>Base</th><th>GST (${t.taxPct}%)</th><th>Total</th></tr><tr><td>${t.planOrAddon}</td><td>₹${t.amountInr}</td><td>₹${tax}</td><td><b>₹${t.amountInr + tax}</b></td></tr></table><script>window.print()</script></body></html>`;
    const win = window.open('', '_blank');
    if (win) { win.document.write(html); win.document.close(); }
    else pushToast('info', 'Popup blocked — allow popups to print PDF invoice.');
  }

  function grantBonus(e: React.FormEvent) {
    e.preventDefault();
    if (!grantEmail.trim()) return;
    const tx: AdminTransaction = {
      id: `CRD-${Date.now().toString().slice(-5)}`,
      userEmail: grantEmail.trim(),
      userName: grantEmail.split('@')[0],
      planOrAddon: `+${Number(grantOps || 5000).toLocaleString()} Bonus Ops`,
      amountInr: 0,
      amountUsd: 0,
      taxPct: 0,
      method: 'Bonus Credit',
      status: 'Paid',
      createdAt: `${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST`,
    };
    updateAdminState((p) => ({ ...p, transactions: [tx, ...p.transactions] }));
    recordAudit('billing.bonus_ops_granted', `user:${tx.userEmail}`, null, { ops: Number(grantOps) });
    pushToast('success', 'Bonus Operations Granted', `${grantOps} ops → ${grantEmail}`);
    setGrantEmail('');
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <form onSubmit={grantBonus} className="flex flex-wrap items-center gap-2 rounded-2xl border border-indigo-500/30 bg-indigo-500/5 p-4">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-700 dark:text-indigo-300"><Gift className="h-4 w-4" /> Grant Bonus Operations:</span>
        <input type="email" value={grantEmail} onChange={(e) => setGrantEmail(e.target.value)} placeholder="user@example.com" className="flex-1 min-w-[180px] rounded-xl border bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950" />
        <input type="number" min={500} step={500} value={grantOps} onChange={(e) => setGrantOps(e.target.value)} className="w-28 rounded-xl border bg-white px-3 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950" />
        <button type="submit" className="rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white">Grant Credit</button>
      </form>

      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search Transaction ID, email, or name..." className="w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900" />
        </div>
        <CustomSelect compact className="w-40" value={statusFilter} onChange={setStatusFilter} options={['all', 'Paid', 'Failed', 'Refunded', 'Pending']} />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full min-w-[820px] text-left text-xs">
          <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
            <tr><th className="px-4 py-3">TXN ID</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Plan / Add-on</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">Method</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Date</th><th className="px-4 py-3 text-right">Actions</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {visible.map((t) => (
              <tr key={t.id}>
                <td className="px-4 py-2.5 font-mono font-bold">{t.id}</td>
                <td className="px-4 py-2.5"><p className="font-semibold">{t.userName}</p><p className="text-[10px] text-slate-400">{t.userEmail}</p></td>
                <td className="px-4 py-2.5">{t.planOrAddon}</td>
                <td className="px-4 py-2.5 font-mono font-bold">₹{t.amountInr.toLocaleString('en-IN')}</td>
                <td className="px-4 py-2.5">{t.method}</td>
                <td className="px-4 py-2.5"><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${t.status === 'Paid' ? 'bg-emerald-500/15 text-emerald-600' : t.status === 'Failed' ? 'bg-rose-500/15 text-rose-500' : 'bg-amber-500/15 text-amber-600'}`}>{t.status}</span></td>
                <td className="px-4 py-2.5 whitespace-nowrap text-[11px] text-slate-400">{t.createdAt}</td>
                <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-1">
                  <button type="button" onClick={() => printInvoice(t)} className="rounded border p-1.5 dark:border-slate-700" title="Invoice PDF"><Download className="h-3.5 w-3.5" /></button>
                  {t.status === 'Paid' && t.amountInr > 0 && (
                    <button type="button" disabled={!canRefund} onClick={() => setRefundTarget(t)} className="rounded border p-1.5 text-rose-500 disabled:opacity-30 dark:border-slate-700" title="Issue Refund"><RotateCcw className="h-3.5 w-3.5" /></button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <AdminConfirmDialog
        open={Boolean(refundTarget)}
        title={`Refund ₹${refundTarget?.amountInr.toLocaleString('en-IN')}?`}
        message={`Issue a full refund for transaction ${refundTarget?.id} (${refundTarget?.userEmail}).`}
        requireText="REFUND"
        confirmLabel="Issue Refund"
        onConfirm={() => {
          if (!refundTarget) return;
          updateAdminState((p) => ({ ...p, transactions: p.transactions.map((x) => (x.id === refundTarget.id ? { ...x, status: 'Refunded' } : x)) }));
          recordAudit('transaction.refunded', refundTarget.id, { status: 'Paid' }, { status: 'Refunded', amountInr: refundTarget.amountInr });
          pushToast('warning', `Refunded ${refundTarget.id}`);
          setRefundTarget(null);
        }}
        onCancel={() => setRefundTarget(null)}
      />
    </div>
  );
}
