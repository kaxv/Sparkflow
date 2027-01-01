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
import type { BillingPlan, BillingTransaction } from '@/lib/types';

export interface BillingQuotaSummary {
  planId?: string | null;
  planName: string;
  opsUsed: number;
  opsQuota: number;
  bonusOps: number;
  remainingCredits?: number | null;
  maxWorkflows?: number | null;
  isUnlimited: boolean;
}

export interface RazorpayClientConfig {
  enabled: boolean;
  mode: string;
  keyId?: string;
  currency?: string;
  creditPackOps: number;
  creditPackPriceInr: number;
}

export interface BillingClientProps {
  userId?: string;
  initialQuota?: Partial<BillingQuotaSummary> | null;
  initialPlans?: BillingPlan[] | null;
  initialTransactions?: BillingTransaction[] | null;
  initialRazorpay?: Partial<RazorpayClientConfig> | null;
  initialRazorpayConfig?: Partial<RazorpayClientConfig> | null;
  userEmail?: string;
  userName?: string;
}

type PaymentRequest =
  | { kind: 'plan'; planId: string }
  | { kind: 'credit_pack' };

interface RazorpayOrderResponse {
  ok?: boolean;
  error?: string;
  order_id?: string;
  amount_paise?: number;
  currency?: string;
  key_id?: string;
  description?: string;
}

const DEFAULT_QUOTA: BillingQuotaSummary = {
  planId: null,
  planName: 'Free Tier',
  opsUsed: 0,
  opsQuota: 0,
  bonusOps: 0,
  remainingCredits: 0,
  maxWorkflows: 2,
  isUnlimited: false,
};

const DEFAULT_RAZORPAY: RazorpayClientConfig = {
  enabled: false,
  mode: 'test',
  keyId: '',
  currency: 'INR',
  creditPackOps: 1000,
  creditPackPriceInr: 199,
};

function normalizeQuota(raw?: Partial<BillingQuotaSummary> | null): BillingQuotaSummary {
  return {
    planId: raw?.planId ?? null,
    planName: raw?.planName || 'Free Tier',
    opsUsed: Number(raw?.opsUsed ?? 0) || 0,
    opsQuota: Number(raw?.opsQuota ?? 0) || 0,
    bonusOps: Number(raw?.bonusOps ?? 0) || 0,
    remainingCredits:
      raw?.remainingCredits === undefined || raw?.remainingCredits === null
        ? null
        : Number(raw.remainingCredits) || 0,
    maxWorkflows:
      raw?.maxWorkflows === undefined || raw?.maxWorkflows === null
        ? 2
        : Number(raw.maxWorkflows) || 2,
    isUnlimited: Boolean(raw?.isUnlimited),
  };
}

function normalizeRazorpay(raw?: Partial<RazorpayClientConfig> | null): RazorpayClientConfig {
  return {
    enabled: Boolean(raw?.enabled),
    mode: String(raw?.mode || 'test'),
    keyId: String(raw?.keyId || ''),
    currency: String(raw?.currency || 'INR'),
    creditPackOps: Number(raw?.creditPackOps ?? 1000) || 1000,
    creditPackPriceInr: Number(raw?.creditPackPriceInr ?? 199) || 199,
  };
}

function getRazorpayConstructor():
  | (new (options: Record<string, unknown>) => { open: () => void })
  | undefined {
  if (typeof window === 'undefined') return undefined;
  return (
    window as unknown as {
      Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
    }
  ).Razorpay;
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') return resolve(false);
    if (getRazorpayConstructor()) return resolve(true);
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(true), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function BillingClient({
  userId,
  initialQuota,
  initialPlans,
  initialTransactions,
  initialRazorpay,
  initialRazorpayConfig,
  userEmail = '',
  userName = '',
}: BillingClientProps) {
  const [quota, setQuota] = useState<BillingQuotaSummary>(() => normalizeQuota(initialQuota));
  const [plans, setPlans] = useState<BillingPlan[]>(() =>
    Array.isArray(initialPlans) ? initialPlans : []
  );
  const [transactions, setTransactions] = useState<BillingTransaction[]>(() =>
    Array.isArray(initialTransactions) ? initialTransactions : []
  );
  const [razorpay, setRazorpay] = useState<RazorpayClientConfig>(() =>
    normalizeRazorpay(initialRazorpay ?? initialRazorpayConfig)
  );

  const [cycle, setCycle] = useState<'monthly' | 'annual'>('monthly');
  const [couponCode, setCouponCode] = useState('');
  const [payingId, setPayingId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const showToast = useCallback((kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const refreshBilling = useCallback(async () => {
    setRefreshing(true);
    try {
      const query = userId ? `?userId=${encodeURIComponent(userId)}` : '';
      const [cfgRes, txRes] = await Promise.all([
        fetch('/api/admin/billing-config', { cache: 'no-store' }).catch(() => null),
        fetch(`/api/billing/summary${query}`, { cache: 'no-store' }).catch(() => null),
      ]);

      if (cfgRes && cfgRes.ok) {
        const cfgText = await cfgRes.text();
        const cfgData = cfgText ? (JSON.parse(cfgText) as Record<string, unknown>) : {};
        setRazorpay((prev) => ({
          ...prev,
          enabled:
            cfgData.razorpay_enabled !== undefined
              ? Boolean(cfgData.razorpay_enabled)
              : prev.enabled,
          mode: typeof cfgData.razorpay_mode === 'string' ? cfgData.razorpay_mode : prev.mode,
          keyId: typeof cfgData.razorpay_key_id === 'string' ? cfgData.razorpay_key_id : prev.keyId,
          currency: typeof cfgData.currency === 'string' ? cfgData.currency : prev.currency,
          creditPackOps:
            Number(cfgData.credit_pack_ops ?? prev.creditPackOps) || prev.creditPackOps,
          creditPackPriceInr:
            Number(cfgData.credit_pack_price_inr ?? prev.creditPackPriceInr) ||
            prev.creditPackPriceInr,
        }));
      }

      if (txRes && txRes.ok) {
        const txText = await txRes.text();
        const txData = txText ? (JSON.parse(txText) as Record<string, unknown>) : {};
        if (txData.quota && typeof txData.quota === 'object') {
          setQuota(normalizeQuota(txData.quota as Partial<BillingQuotaSummary>));
        }
        if (Array.isArray(txData.plans)) {
          setPlans(txData.plans as BillingPlan[]);
        }
        if (Array.isArray(txData.transactions)) {
          setTransactions(txData.transactions as BillingTransaction[]);
        }
      }
      showToast('ok', 'Billing data refreshed.');
    } catch {
      showToast('err', 'Could not refresh billing data.');
    } finally {
      setRefreshing(false);
    }
  }, [showToast, userId]);

  const startPayment = useCallback(
    async (req: PaymentRequest) => {
      const targetId = req.kind === 'plan' ? req.planId : 'credit_pack';
      setPayingId(targetId);
      try {
        const res = await fetch('/api/billing/create-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...(userId ? { user_id: userId } : {}),
            kind: req.kind,
            plan_id: req.kind === 'plan' ? req.planId : undefined,
            cycle,
            coupon_code: couponCode.trim() || undefined,
          }),
        });
        const rawText = await res.text();
        const order = rawText ? (JSON.parse(rawText) as RazorpayOrderResponse) : {};
        if (!res.ok || !order.order_id) {
          showToast('err', order.error || 'Could not initiate payment order.');
          return;
        }

        const loaded = await loadRazorpayScript();
        const RazorpayCtor = getRazorpayConstructor();
        if (!loaded || !RazorpayCtor) {
          showToast('err', 'Razorpay checkout script failed to load.');
          return;
        }

        const checkout = new RazorpayCtor({
          key: order.key_id || razorpay.keyId || '',
          amount: order.amount_paise,
          currency: order.currency || razorpay.currency || 'INR',
          name: 'Sparkflow',
          description: order.description || 'Sparkflow Credits / Plan',
          order_id: order.order_id,
          prefill: {
            name: userName || undefined,
            email: userEmail || undefined,
          },
          handler: async (response: Record<string, unknown>) => {
            const verifyRes = await fetch('/api/billing/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                ...response,
                ...(userId ? { user_id: userId } : {}),
              }),
            });
            if (verifyRes.ok) {
              showToast('ok', 'Payment verified and credits updated.');
              await refreshBilling();
            } else {
              showToast('err', 'Payment verification failed.');
            }
          },
        });
        checkout.open();
      } catch {
        showToast('err', 'Payment flow failed.');
      } finally {
        setPayingId(null);
      }
    },
    [
      couponCode,
      cycle,
      razorpay.currency,
      razorpay.keyId,
      refreshBilling,
      showToast,
      userEmail,
      userId,
      userName,
    ]
  );

  function printInvoice(tx: BillingTransaction) {
    const rec = tx as Record<string, unknown>;
    const baseAmt = Number(rec.base_amount_inr ?? rec.amount_inr ?? 0) || 0;
    const taxPct = Number(rec.tax_pct ?? 0) || 0;
    const tax = Math.round((baseAmt * taxPct) / 100);
    const discount = Number(rec.discount_inr ?? 0) || 0;
    const totalPaid = Number(rec.amount_inr ?? baseAmt) || 0;
    const credits = Number(rec.credits_to_grant ?? 0) || 0;
    const statusText = String(tx.status || 'paid').toUpperCase();
    const customerName = String(rec.user_name || userName || 'Customer');
    const customerEmail = String(rec.user_email || userEmail || '');
    const itemLabel = String(rec.plan_or_addon || rec.plan_name || 'Plan / Credits');

    const html = `<html><head><title>${tx.id}</title><style>body{font-family:sans-serif;padding:40px}table{width:100%;border-collapse:collapse;margin-top:20px}th,td{border:1px solid #ccc;padding:10px;text-align:left}</style></head><body><h1>Sparkflow Tax Invoice</h1><p><b>Order ID:</b> ${tx.id} | <b>Customer:</b> ${customerName} (${customerEmail}) | <b>Status:</b> ${statusText}</p><table><tr><th>Description</th><th>Credits</th><th>Base</th><th>Discount</th><th>Total Paid</th></tr><tr><td>${itemLabel}</td><td>+${credits.toLocaleString('en-IN')}</td><td>₹${baseAmt}</td><td>₹${discount}</td><td><b>₹${totalPaid}</b> (GST ~₹${tax})</td></tr></table><script>window.print()</script></body></html>`;
    const win = window.open('', '_blank');
    if (win) {
      win.document.write(html);
      win.document.close();
    } else {
      showToast('err', 'Popup blocked — allow popups to print PDF.');
    }
  }

  const safeQuota = quota ?? DEFAULT_QUOTA;
  const safeRazorpay = razorpay ?? DEFAULT_RAZORPAY;
  const totalPool = Number(safeQuota.opsQuota || 0) + Number(safeQuota.bonusOps || 0);
  const pct = safeQuota.isUnlimited
    ? 100
    : Math.min(
        100,
        Math.round((Number(safeQuota.opsUsed || 0) / Math.max(1, totalPool)) * 100)
      );
  const remainingCredits =
    safeQuota.remainingCredits ?? Math.max(0, totalPool - Number(safeQuota.opsUsed || 0));

  return (
    <div className="mx-auto max-w-[1440px] space-y-6">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-indigo-500/30 bg-white p-6 shadow-sm dark:bg-slate-900">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-500">
            Live Subscription &amp; Credits (Admin Controlled)
          </p>
          <h2 className="mt-1 flex items-center gap-2 text-2xl font-black">
            {safeQuota.planName}
            {safeQuota.isUnlimited && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-3 py-0.5 text-xs font-extrabold text-amber-600 dark:text-amber-300">
                <InfinityIcon className="h-3.5 w-3.5" /> Admin Infinite
              </span>
            )}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {safeQuota.isUnlimited
              ? `${Number(safeQuota.opsUsed || 0).toLocaleString('en-IN')} runs executed · No limits apply.`
              : `Remaining: ${remainingCredits.toLocaleString('en-IN')} ops · Bonus: ${Number(safeQuota.bonusOps || 0).toLocaleString('en-IN')} · Max Scenarios: ${safeQuota.maxWorkflows ?? 2}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={refreshing}
            onClick={() => void refreshBilling()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold hover:border-indigo-500 disabled:opacity-50 dark:border-slate-700"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} /> Refresh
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

          {!safeQuota.isUnlimited && safeRazorpay.enabled && (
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
              Buy +{Number(safeRazorpay.creditPackOps || 0).toLocaleString('en-IN')} Ops (₹
              {Number(safeRazorpay.creditPackPriceInr || 0).toLocaleString('en-IN')})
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
            {safeQuota.isUnlimited
              ? `${Number(safeQuota.opsUsed || 0).toLocaleString('en-IN')} / ∞`
              : `${Number(safeQuota.opsUsed || 0).toLocaleString('en-IN')} / ${totalPool.toLocaleString('en-IN')}`}
          </p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className={`h-full rounded-full ${
                safeQuota.isUnlimited
                  ? 'bg-amber-500'
                  : pct >= 85
                    ? 'bg-rose-500'
                    : 'bg-indigo-600'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-[11px] font-semibold text-slate-400">Bonus / Purchased Credits</p>
          <p className="mt-1 text-base font-black text-emerald-600 dark:text-emerald-400">
            {safeQuota.isUnlimited
              ? '∞ Unlimited'
              : Number(safeQuota.bonusOps || 0).toLocaleString('en-IN')}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-[11px] font-semibold text-slate-400">Razorpay Gateway Status</p>
          <p
            className={`mt-1 inline-flex items-center gap-1.5 text-sm font-bold ${
              safeRazorpay.enabled
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-amber-500'
            }`}
          >
            <CreditCard className="h-4 w-4" />
            {safeRazorpay.enabled
              ? `Live via Admin (${String(safeRazorpay.mode || 'test').toUpperCase()})`
              : 'Not configured by Admin yet'}
          </p>
        </div>
      </div>

      {/* Coupon Bar */}
      {!safeQuota.isUnlimited && plans.length > 0 && (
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
            const rec = p as Record<string, unknown>;
            const isCurrent = !safeQuota.isUnlimited && safeQuota.planId === p.id;
            const monthlyPrice = Number(rec.price_monthly_inr ?? 0) || 0;
            const annualPrice = Number(rec.price_annual_inr ?? monthlyPrice) || 0;
            const price = cycle === 'annual' ? annualPrice : monthlyPrice;
            const opsQuota = Number(rec.ops_quota ?? 0) || 0;
            const scenariosLimit = Number(rec.active_scenarios_limit ?? 2) || 2;
            const featuresObj =
              rec.features && typeof rec.features === 'object' && !Array.isArray(rec.features)
                ? (rec.features as Record<string, unknown>)
                : {};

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
                    <h3 className="text-sm font-bold">{p.name || p.id}</h3>
                    {isCurrent && (
                      <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[9px] font-bold text-white">
                        Current
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-2xl font-black">
                    ₹{price.toLocaleString('en-IN')}
                    <span className="text-xs font-normal text-slate-400">/mo</span>
                  </p>
                  {typeof rec.description === 'string' && rec.description && (
                    <p className="mt-1 text-[11px] text-slate-500">{rec.description}</p>
                  )}
                  <p className="mt-2 text-xs font-semibold text-indigo-500">
                    {opsQuota.toLocaleString('en-IN')} ops · {scenariosLimit} scenarios
                  </p>
                  <ul className="mt-3 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                    {Object.entries(featuresObj).map(([k, on]) => {
                      const enabled = Boolean(on);
                      return (
                        <li
                          key={k}
                          className={`flex items-center gap-1.5 ${enabled ? '' : 'line-through opacity-40'}`}
                        >
                          <Check
                            className={`h-3.5 w-3.5 ${
                              enabled ? 'text-emerald-500' : 'text-slate-400'
                            }`}
                          />
                          {k.replace(/([A-Z])/g, ' $1')}
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {safeQuota.isUnlimited ? (
                  <div className="mt-4 rounded-xl bg-amber-500/15 py-2 text-center text-xs font-bold text-amber-600 dark:text-amber-300">
                    Included (Admin ∞)
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={payingId === p.id || !safeRazorpay.enabled || price <= 0}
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
          <h3 className="text-sm font-bold">
            Real Payment History &amp; Invoices ({transactions.length})
          </h3>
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
            {transactions.map((tx) => {
              const rec = tx as Record<string, unknown>;
              const status = String(tx.status || 'pending');
              return (
                <tr key={tx.id}>
                  <td className="px-4 py-3 font-mono font-bold">{tx.id}</td>
                  <td className="px-4 py-3">{String(rec.plan_or_addon || rec.plan_name || '—')}</td>
                  <td className="px-4 py-3 font-mono text-emerald-600 dark:text-emerald-400">
                    +{Number(rec.credits_to_grant ?? 0).toLocaleString('en-IN')}
                  </td>
                  <td className="px-4 py-3 font-mono font-bold">
                    ₹{Number(rec.amount_inr ?? 0).toLocaleString('en-IN')}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        status === 'paid'
                          ? 'bg-emerald-500/15 text-emerald-600'
                          : status === 'pending'
                            ? 'bg-amber-500/15 text-amber-600'
                            : 'bg-rose-500/15 text-rose-500'
                      }`}
                    >
                      {status}
                    </span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-[11px] text-slate-400">
                    {tx.created_at ? new Date(tx.created_at).toLocaleString('en-IN') : '—'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {status === 'paid' && (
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
              );
            })}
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
