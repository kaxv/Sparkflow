'use client';
import { useEffect, useState } from 'react';
import { CreditCard, Save } from 'lucide-react';

export function AdminRazorpayCard() {
  const [enabled, setEnabled] = useState(false);
  const [mode, setMode] = useState<'test' | 'live'>('test');
  const [keyId, setKeyId] = useState('');
  const [keySecret, setKeySecret] = useState('');
  const [webhookSecret, setWebhookSecret] = useState('');
  const [packOps, setPackOps] = useState('10000');
  const [packPrice, setPackPrice] = useState('399');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    fetch('/api/admin/billing-config')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        setEnabled(Boolean(d.razorpay_enabled));
        setMode(d.razorpay_mode === 'live' ? 'live' : 'test');
        setKeyId(d.razorpay_key_id || '');
        setKeySecret(d.razorpay_key_secret || '');
        setWebhookSecret(d.razorpay_webhook_secret || '');
        setPackOps(String(d.credit_pack_ops ?? 10000));
        setPackPrice(String(d.credit_pack_price_inr ?? 399));
      })
      .catch(() => {});
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/admin/billing-config', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        razorpay_enabled: enabled,
        razorpay_mode: mode,
        razorpay_key_id: keyId,
        razorpay_key_secret: keySecret,
        razorpay_webhook_secret: webhookSecret,
        credit_pack_ops: Number(packOps) || 10000,
        credit_pack_price_inr: Number(packPrice) || 399,
      }),
    });
    setMsg(res.ok ? 'Razorpay settings saved!' : 'Failed (Admin only).');
  }

  return (
    <form onSubmit={(e) => void save(e)} className="max-w-2xl space-y-4 rounded-2xl border bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-bold"><CreditCard className="h-4 w-4 text-amber-500" /> Razorpay Payment Gateway</h2>
        <label className="flex items-center gap-2 text-xs font-semibold">
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
          Enable Razorpay
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 text-xs">
        <select value={mode} onChange={(e) => setMode(e.target.value as 'test' | 'live')} className="rounded-xl border px-3 py-2 dark:border-slate-700 dark:bg-slate-950">
          <option value="test">Test Mode</option>
          <option value="live">Live Mode</option>
        </select>
        <input value={keyId} onChange={(e) => setKeyId(e.target.value)} placeholder="Razorpay Key ID (rzp_test_... / rzp_live_...)" className="rounded-xl border px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-950" />
        <input value={keySecret} onChange={(e) => setKeySecret(e.target.value)} placeholder="Razorpay Key Secret" className="rounded-xl border px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-950" />
        <input value={webhookSecret} onChange={(e) => setWebhookSecret(e.target.value)} placeholder="Webhook Secret" className="rounded-xl border px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-950" />
        <input type="number" value={packOps} onChange={(e) => setPackOps(e.target.value)} placeholder="Top-up Pack Ops (e.g. 10000)" className="rounded-xl border px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-950" />
        <input type="number" value={packPrice} onChange={(e) => setPackPrice(e.target.value)} placeholder="Top-up Pack Price ₹ (e.g. 399)" className="rounded-xl border px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-950" />
      </div>
      <div className="flex items-center gap-3">
        <button className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950"><Save className="h-3.5 w-3.5" /> Save Razorpay</button>
        {msg && <span className="text-xs text-emerald-500">{msg}</span>}
      </div>
    </form>
  );
}
