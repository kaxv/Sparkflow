'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  CreditCard,
  Download,
  Infinity as InfinityIcon,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Tag,
} from 'lucide-react';
import type { BillingPlan, BillingTransaction, Profile } from '@/lib/types';

function loadRazorpayCheckoutScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') return resolve(false);
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export interface BillingQuota {
  isUnlimited: boolean;
  planId: string | null;
  planName: string;
  billingCycle: string;
  planExpiresAt: string | null;
  opsUsed: number;
  opsLimit: number | null;
  bonusOps: number;
  totalPool: number | null;
  remainingCredits: number | null;
  maxWorkflows: number | null;
}

export interface PublicRazorpayConfig {
  enabled: boolean;
  mode: 'test' | 'live';
  keyId: string;
  currency: 'INR';
  creditPackOps: number;
  creditPackPriceInr: number;
}

export function BillingClient({
  userId,
  initialQuota,
  initialPlans,
  initialTransactions,
  initialRazorpay,
}: {
  userId: string;
  initialQuota: BillingQuota;
  initialPlans: BillingPlan[];
  initialTransactions: BillingTransaction[];
  initialRazorpay: PublicRazorpayConfig;
}) {
  const [quota, setQuota] = useState<BillingQuota>(initialQuota);
  const [plans, setPlans] = useState<BillingPlan[]>(initialPlans);
  const [transactions, setTransactions] = useState<BillingTransaction[]>(initialTransactions);
  const [razorpay, setRazorpay] = useState<PublicRazorpayConfig>(initialRazorpay);

  const [cycle, setCycle] = useState<'monthly' | 'annual'>('monthly');
  const [couponCode, setCouponCode] = useState('');
  const [payingId, setPayingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const showToast = (kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text });
    setTimeout(() => setToast(null), 3200);
  };

  const refreshBilling = useCallback(async () => {
    const res = await fetch('/api/billing/plans');
    if (!res.ok) return;
    const d = (await res.json()) as {
      quota: BillingQuota;
      plans: BillingPlan[];
      transactions: BillingTransaction[];
      razorpay: PublicRazorpayConfig;
    };
    setQuota(d.quota);
    setPlans(d.plans);
    setTransactions(d.transactions);
    setRazorpay(d.razorpay);
  }, []);

  // Real-time Firestore listeners (zero dummy data, no page refresh needed)
  useEffect(() => {
    if (!userId) return;
    let active = true;
    const unsubs: (() => void)[] = [];

    void (async () => {
      try {
        const [{ collection, doc, onSnapshot, query, where }, { getFirebaseDb }] = await Promise.all([
          import('firebase/firestore'),
          import('@/lib/firebase/client'),
        ]);
        if (!active) return;
        const db = getFirebaseDb();

        // Live profile credits listener
        unsubs.push(
          onSnapshot(
            doc(db, 'profiles', userId),
            (snap) => {
              if (!active || !snap.exists()) return;
              const p = snap.data() as Profile;
              const unlim = p.role === 'admin' || p.is_unlimited === true;
              const used = Math.max(0, Number(p.operations_used || 0));
              const bonus = Math.max(0, Number(p.bonus_operations || 0));
              const lim = unlim ? null : Math.max(0, Number(p.operations_limit ?? 1000));
              const total = unlim ? null : (lim ?? 0) + bonus;
              setQuota({
                isUnlimited: unlim,
                planId: p.plan_id ?? null,
                planName: unlim ? 'Admin Unlimited' : p.plan_name || 'Free',
                billingCycle: p.billing_cycle ?? 'none',
                planExpiresAt: p.plan_expires_at ?? null,
                opsUsed: used,
                opsLimit: lim,
                bonusOps: bonus,
                totalPool: total,
                remainingCredits: unlim ? null : Math.max(0, (total ?? 0) - used),
                maxWorkflows: unlim ? null : (p.max_workflows ?? 2),
              });
            },
            () => {}
          )
        );

        // Live Admin-managed plans listener
        unsubs.push(
          onSnapshot(
            collection(db, 'plans'),
            (snap) => {
              if (!active) return;
              const rows: BillingPlan[] = [];
              snap.forEach((d) =>
                rows.push({ ...(d.data() as Omit<BillingPlan, 'id'>), id: d.id })
              );
              setPlans(
                rows
                  .filter((p) => p.is_active !== false)
                  .sort((a, b) => Number(a.sort_order ?? 100) - Number(b.sort_order ?? 100))
              );
            },
            () => {}
          )
        );

        // Live user transactions listener
        unsubs.push(
          onSnapshot(
            query(collection(db, 'transactions'), where('user_id', '==', userId)),
            (snap) => {
              if (!active) return;
              const rows: BillingTransaction[] = [];
              snap.forEach((d) =>
                rows.push({ ...(d.data() as Omit<BillingTransaction, 'id'>), id: d.id })
              );
              rows.sort(
                (a, b) =>
                  new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
              );
              setTransactions(rows);
            },
            () => {}
          )
        );
      } catch {}
    })();

    return () => {
      active = false;
      for (const u of unsubs) u();
    };
  }, [userId]);

  async function startPayment(params: { kind: 'plan' | 'credit_pack'; planId?: string }) {
    if (!razorpay.enabled || !razorpay.keyId) {
      showToast('err', 'Admin ne abhi Razorpay Gateway configure/enable nahi kiya hai.');
      return;
    }

    const keyTag = params.kind === 'credit_pack' ? 'credit_pack' : params.planId || 'plan';
    setPayingId(keyTag);

    try {
      const loaded = await loadRazorpayCheckoutScript();
      if (!loaded || !window.Razorpay) {
        showToast('err', 'Razorpay checkout script load nahi ho paya.');
        setPayingId(null);
        return;
      }

      const ordRes = await fetch('/api/billing/razorpay/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: params.kind,
          planId: params.planId,
          billingCycle: cycle,
          couponCode: couponCode.trim() || undefined,
        }),
      });
      const order = (await ordRes.json().catch(() => ({}))) as {
        orderId?: string;
        amountPaise?: number;
        currency?: string;
        keyId?: string;
        description?: string;
        error?: string;
      };

      if (!ordRes.ok || !order.orderId || !order.keyId) {
        showToast('err', order.error || 'Could not create Razorpay order.');
        setPayingId(null);
        return;
      }

      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: order.amountPaise || 100,
        currency: order.currency || 'INR',
        name: 'Sparkflow',
        description: order.description || 'Credits Top-Up',
        order_id: order.orderId,
        theme: { color: '#4f46e5' },
        handler: async (resp) => {
          const vRes = await fetch('/api/billing/razorpay/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(resp),
          });
          const vData = (await vRes.json().catch(() => ({}))) as {
            ok?: boolean;
            creditsGranted?: number;
            error?: string;
          };
          if (vRes.ok && vData.ok) {
            showToast(
              'ok',
              `Payment Verified! +${Number(vData.creditsGranted || 0).toLocaleString('en-IN')} credits added.`
            );
            setCouponCode('');
            await refreshBilling();
          } else {
            showToast('err', vData.error || 'Payment verification failed.');
          }
          setPayingId(null);
        },
        modal: {
          ondismiss: () => setPayingId(null),
        },
      });

      rzp.on('payment.failed', (resp) => {
        showToast('err', resp.error?.description || 'Payment failed / cancelled.');
        setPayingId(null);
      });
      rzp.open();
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Payment error');
      setPayingId(null);
    }
  }

  function printInvoice(tx: BillingTransaction) {
    const tax = Math.round((tx.base_amount_inr * tx.tax_pct) / 100);
      function printInvoice(tx: BillingTransaction) {
    const tax = Math.round((Number(tx.base_amount_inr || 0) * Number(tx.tax_pct || 0)) / 100);
    const statusText = String(tx.status || 'paid').toUpperCase();
    const html = `<html><head><title>${tx.id}</title><style>body{font-family:sans-serif;padding:40px}table{width:100%;border-collapse:collapse;margin-top:20px}th,td{border:1px solid #ccc;padding:10px;text-align:left}</style></head><body><h1>Sparkflow Tax Invoice</h1><p><b>Order ID:</b> ${tx.id} | <b>Customer:</b> ${tx.user_name} (${tx.user_email}) | <b>Status:</b> ${statusText}</p><table><tr><th>Description</th><th>Credits</th><th>Base</th><th>Discount</th><th>Total Paid</th></tr><tr><td>${tx.plan_or_addon}</td><td>+${Number(tx.credits_to_grant || 0).toLocaleString('en-IN')}</td><td>₹${tx.base_amount_inr}</td><td>₹${tx.discount_inr || 0}</td><td><b>₹${tx.amount_inr}</b> (GST ~₹${tax})</td></tr></table><script>window.print()</script></body></html>`;
    const win = window.open('', '_blank');
    if (win) {
      win.document.write(html);
    }
  }

    const win = window.open('', '_blank');
    if (win) {
      win.document.write(html);
      win.document.close();
    } else {
      showToast('err', 'Popup blocked — allow popups to print PDF.');
    }
  }

  const totalPool = quota.totalPool ?? 0;
  const pct = quota.isUnlimited
    ? 100
    : Math.min(100, Math.round((quota.opsUsed / Math.max(1, totalPool)) * 100));

  return (
    <div className="mx-auto max-w-[1440px] space-y-6">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-indigo-500/30 bg-white p-6 shadow-sm dark:bg-slate-900">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-500">
            Live Subscription &amp; Credits (Admin Controlled)
          </p>
          <h2 className="mt-1 flex items-center gap-2 text-2xl font-black">
            {quota.planName}
            {quota.isUnlimited && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-3 py-0.5 text-xs font-extrabold text-amber-600 dark:text-amber-300">
                <InfinityIcon className="h-3.5 w-3.5" /> Admin Infinite
              </span>
            )}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {quota.isUnlimited
              ? `${quota.opsUsed.toLocaleString('en-IN')} runs executed · No limits apply.`
              : `Remaining: ${(quota.remainingCredits ?? 0).toLocaleString('en-IN')} ops · Bonus: ${quota.bonusOps.toLocaleString('en-IN')} · Max Scenarios: ${quota.maxWorkflows ?? 2}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void refreshBilling()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold hover:border-indigo-500 dark:border-slate-700"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>

          <div className="inline-flex rounded-xl border border-slate-200 p-0.5 text-xs dark:border-slate-700">
            {(['monthly', 'annual'] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCycle(c)}
                className={`rounded-lg px-3 py-1.5 font-semibold capitalize ${
                  cycle === c ? 'bg-indigo-600 text-white' : 'text-slate-500'
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          {!quota.isUnlimited && razorpay.enabled && (
            <button
              type="button"
              disabled={payingId === 'credit_pack'}
              onClick={() => void startPayment({ kind: 'credit_pack' })}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {payingId === 'credit_pack' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              Buy +{razorpay.creditPackOps.toLocaleString('en-IN')} Ops (₹{razorpay.creditPackPriceInr})
            </button>
          )}
        </div>
      </div>

      {toast && (
        <div
          className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold ${
            toast.kind === 'ok'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-500'
          }`}
        >
          <CheckCircle2 className="h-3.5 w-3.5" /> {toast.text}
        </div>
      )}

      {/* Live Usage Meters */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-[11px] font-semibold text-slate-400">Operations Used / Pool</p>
          <p className="mt-1 text-base font-black">
            {quota.isUnlimited
              ? `${quota.opsUsed.toLocaleString('en-IN')} / ∞`
              : `${quota.opsUsed.toLocaleString('en-IN')} / ${totalPool.toLocaleString('en-IN')}`}
          </p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className={`h-full rounded-full ${
                quota.isUnlimited ? 'bg-amber-500' : pct >= 85 ? 'bg-rose-500' : 'bg-indigo-600'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-[11px] font-semibold text-slate-400">Bonus / Purchased Credits</p>
          <p className="mt-1 text-base font-black text-emerald-600 dark:text-emerald-400">
            {quota.isUnlimited ? '∞ Unlimited' : quota.bonusOps.toLocaleString('en-IN')}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-[11px] font-semibold text-slate-400">Razorpay Gateway Status</p>
          <p
            className={`mt-1 inline-flex items-center gap-1.5 text-sm font-bold ${
              razorpay.enabled ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-500'
            }`}
          >
            <CreditCard className="h-4 w-4" />
            {razorpay.enabled
              ? `Live via Admin (${razorpay.mode.toUpperCase()})`
              : 'Not configured by Admin yet'}
          </p>
        </div>
      </div>

      {/* Coupon Bar */}
      {!quota.isUnlimited && plans.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3.5 text-xs dark:border-slate-800 dark:bg-slate-900">
          <Tag className="h-4 w-4 text-indigo-500" />
          <span className="font-semibold">Promo / Coupon Code:</span>
          <input
            value={couponCode}
            onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
            placeholder="ENTER CODE"
            className="w-48 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs uppercase outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
      )}

      {/* Real Admin-Published Plans */}
      {plans.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900">
          <Sparkles className="mx-auto mb-2 h-7 w-7 text-slate-400 opacity-50" />
          Abhi Admin ne koi plan publish nahi kiya hai. Admin `/admin/plans` me plans add karega to yahan turant live dikhne lagenge.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {plans.map((p) => {
            const isCurrent = !quota.isUnlimited && quota.planId === p.id;
            const price = cycle === 'annual' ? p.price_annual_inr : p.price_monthly_inr;
            return (
              <div
                key={p.id}
                className={`flex flex-col justify-between rounded-2xl border p-5 ${
                  isCurrent
                    ? 'border-2 border-indigo-500 bg-indigo-50/30 dark:bg-indigo-950/20'
                    : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold">{p.name}</h3>
                    {isCurrent && (
                      <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[9px] font-bold text-white">
                        Current
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-2xl font-black">
                    ₹{Number(price).toLocaleString('en-IN')}
                    <span className="text-xs font-normal text-slate-400">/mo</span>
                  </p>
                  {p.description && <p className="mt-1 text-[11px] text-slate-500">{p.description}</p>}
                  <p className="mt-2 text-xs font-semibold text-indigo-500">
                    {Number(p.ops_quota).toLocaleString('en-IN')} ops · {p.active_scenarios_limit} scenarios
                  </p>
                  <ul className="mt-3 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                    {Object.entries(p.features || {}).map(([k, on]) => (
                      <li key={k} className={`flex items-center gap-1.5 ${on ? '' : 'line-through opacity-40'}`}>
                        <Check className={`h-3.5 w-3.5 ${on ? 'text-emerald-500' : 'text-slate-400'}`} />
                        {k.replace(/([A-Z])/g, ' $1')}
                      </li>
                    ))}
                  </ul>
                </div>

                {quota.isUnlimited ? (
                  <div className="mt-4 rounded-xl bg-amber-500/15 py-2 text-center text-xs font-bold text-amber-600 dark:text-amber-300">
                    Included (Admin ∞)
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={payingId === p.id || !razorpay.enabled || price <= 0}
                    onClick={() => void startPayment({ kind: 'plan', planId: p.id })}
                    className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
                  >
                    {payingId === p.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {price <= 0
                      ? 'Free Tier'
                      : `Pay with Razorpay (₹${(cycle === 'annual' ? price * 12 : price).toLocaleString('en-IN')})`}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Real Firestore Transactions & Invoices */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 px-5 py-3 dark:border-slate-800">
          <h3 className="text-sm font-bold">Real Payment History &amp; Invoices ({transactions.length})</h3>
        </div>
        <table className="w-full min-w-[680px] text-left text-xs">
          <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
            <tr>
              <th className="px-4 py-3">Order / TXN ID</th>
              <th className="px-4 py-3">Item</th>
              <th className="px-4 py-3">Credits</th>
              <th className="px-4 py-3">Amount</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3 text-right">Invoice</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {transactions.map((tx) => (
              <tr key={tx.id}>
                <td className="px-4 py-3 font-mono font-bold">{tx.id}</td>
                <td className="px-4 py-3">{tx.plan_or_addon}</td>
                <td className="px-4 py-3 font-mono text-emerald-600 dark:text-emerald-400">
                  +{Number(tx.credits_to_grant || 0).toLocaleString('en-IN')}
                </td>
                <td className="px-4 py-3 font-mono font-bold">
                  ₹{Number(tx.amount_inr || 0).toLocaleString('en-IN')}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      tx.status === 'paid'
                        ? 'bg-emerald-500/15 text-emerald-600'
                        : tx.status === 'pending'
                          ? 'bg-amber-500/15 text-amber-600'
                          : 'bg-rose-500/15 text-rose-500'
                    }`}
                  >
                    {tx.status}
                  </span>
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-[11px] text-slate-400">
                  {tx.created_at ? new Date(tx.created_at).toLocaleString('en-IN') : '—'}
                </td>
                <td className="px-4 py-3 text-right">
                  {tx.status === 'paid' && (
                    <button
                      type="button"
                      onClick={() => printInvoice(tx)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[10px] font-semibold hover:border-indigo-500 dark:border-slate-700"
                    >
                      <Download className="h-3 w-3" /> PDF
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {transactions.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                  Abhi koi payment ya credit transaction record nahi hua hai.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
