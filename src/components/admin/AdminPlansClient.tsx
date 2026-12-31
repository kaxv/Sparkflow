'use client';

import { useCallback, useEffect, useState } from 'react';
import { CreditCard, Loader2, RefreshCw } from 'lucide-react';

export function AdminPlansClient() {
  const [plans, setPlans] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/plans', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { plans?: Record<string, unknown>[] };
      setPlans(Array.isArray(data.plans) ? data.plans : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <h1 className="flex items-center gap-2 text-base font-extrabold"><CreditCard className="h-5 w-5 text-amber-500" /> Plans ({plans.length})</h1>
        <button type="button" onClick={() => void load()} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold dark:border-slate-700">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>
      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-10 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900"><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading plans...</div>
      ) : plans.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-400 dark:border-slate-800 dark:bg-slate-900">No plans found in Firestore collection <code>plans</code>.</div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {plans.map((p, idx) => (
            <div key={String(p.id ?? idx)} className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-sm font-bold">{String(p.name ?? p.id ?? 'Plan')}</p>
              <p className="mt-1 font-mono text-lg font-black">₹{Number(p.price_inr ?? 0).toLocaleString('en-IN')}</p>
              <pre className="mt-2 max-h-32 overflow-auto rounded-lg bg-slate-950 p-2 font-mono text-[10px] text-emerald-300">{JSON.stringify(p, null, 2)}</pre>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
