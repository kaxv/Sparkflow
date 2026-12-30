'use client';
import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { AdminCoupon } from '@/lib/admin-types';
import { useAdmin } from './AdminProvider';
import { CustomMultiSelect, CustomSelect } from '@/components/CustomSelect';

export function AdminCouponsClient() {
  const { coupons, updateAdminState, recordAudit, pushToast } = useAdmin();
  const [code, setCode] = useState('');
  const [type, setType] = useState<'percent' | 'flat'>('percent');
  const [val, setVal] = useState('20');
  const [limit, setLimit] = useState('50');
  const [expires, setExpires] = useState('2027-06-30');
  const [plans, setPlans] = useState<string[]>(['Pro', 'Team']);

  function addCoupon(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) return;
    const rec: AdminCoupon = {
      id: `cpn_${Date.now()}`,
      code: code.trim().toUpperCase().replace(/\s+/g, ''),
      discountType: type,
      discountValue: Number(val) || 10,
      allowedPlans: plans.length > 0 ? plans : ['All'],
      usedCount: 0,
      usageLimit: Number(limit) || 50,
      expiresAt: expires,
      isActive: true,
    };
    updateAdminState((p) => ({ ...p, coupons: [rec, ...p.coupons] }));
    recordAudit('coupon.created', rec.code, null, { type: rec.discountType, value: rec.discountValue });
    pushToast('success', 'Promo Code Created', rec.code);
    setCode('');
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      <form onSubmit={addCoupon} className="grid gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
        <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="PROMO2027" className="rounded-xl border px-3 py-1.5 font-mono text-xs uppercase sm:col-span-2 dark:border-slate-700 dark:bg-slate-950" />
        <div className="sm:col-span-2"><CustomSelect compact value={type} onChange={(v) => setType(v as 'percent' | 'flat')} options={[{ value: 'percent', label: 'Percent (%)' }, { value: 'flat', label: 'Flat (₹)' }]} /></div>
        <input type="number" value={val} onChange={(e) => setVal(e.target.value)} placeholder="Value" className="rounded-xl border px-3 py-1.5 font-mono text-xs sm:col-span-1 dark:border-slate-700 dark:bg-slate-950" />
        <input type="number" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="Cap" className="rounded-xl border px-3 py-1.5 font-mono text-xs sm:col-span-1 dark:border-slate-700 dark:bg-slate-950" />
        <div className="sm:col-span-2"><CustomMultiSelect values={plans} onChange={setPlans} options={['Starter', 'Pro', 'Team', 'Enterprise']} placeholder="Plans" /></div>
        <input type="date" value={expires} onChange={(e) => setExpires(e.target.value)} className="rounded-xl border px-2 py-1.5 text-xs sm:col-span-2 dark:border-slate-700 dark:bg-slate-950" />
        <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 sm:col-span-2"><Plus className="h-3.5 w-3.5" /> Create</button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full min-w-[740px] text-left text-xs">
          <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
            <tr><th className="px-4 py-3">Code</th><th className="px-4 py-3">Discount</th><th className="px-4 py-3">Allowed Plans</th><th className="px-4 py-3">Usage</th><th className="px-4 py-3">Expires</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Actions</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {coupons.map((c) => {
              const pct = Math.min(100, Math.round((c.usedCount / Math.max(1, c.usageLimit)) * 100));
              return (
                <tr key={c.id}>
                  <td className="px-4 py-2.5 font-mono font-bold text-indigo-600 dark:text-indigo-300">{c.code}</td>
                  <td className="px-4 py-2.5 font-bold">{c.discountType === 'percent' ? `${c.discountValue}% OFF` : `₹${c.discountValue} OFF`}</td>
                  <td className="px-4 py-2.5"><div className="flex flex-wrap gap-1">{c.allowedPlans.map((p) => <span key={p} className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] dark:bg-slate-800">{p}</span>)}</div></td>
                  <td className="px-4 py-2.5 w-36"><p className="font-mono text-[10px]">{c.usedCount} / {c.usageLimit}</p><div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className="h-full rounded-full bg-amber-500" style={{ width: `${pct}%` }} /></div></td>
                  <td className="px-4 py-2.5 font-mono text-[11px]">{c.expiresAt}</td>
                  <td className="px-4 py-2.5"><button type="button" onClick={() => updateAdminState((p) => ({ ...p, coupons: p.coupons.map((x) => (x.id === c.id ? { ...x, isActive: !x.isActive } : x)) }))} className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${c.isActive ? 'bg-emerald-500/15 text-emerald-600' : 'bg-slate-500/15 text-slate-400'}`}>{c.isActive ? 'Active' : 'Inactive'}</button></td>
                  <td className="px-4 py-2.5 text-right"><button type="button" onClick={() => updateAdminState((p) => ({ ...p, coupons: p.coupons.filter((x) => x.id !== c.id) }))} className="text-rose-500"><Trash2 className="h-3.5 w-3.5" /></button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
