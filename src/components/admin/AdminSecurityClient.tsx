'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2, Save, ShieldAlert } from 'lucide-react';
import { useAdmin } from './AdminProvider';
import { CollectionBadge } from './AdminUiHelpers';

export function AdminSecurityClient() {
  const { pushToast } = useAdmin();
  const [config, setConfig] = useState<Record<string, unknown>>({
    ssrfBlockPrivateIps: true,
    ssrfBlockedCidrs: ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16', '127.0.0.0/8'],
    ipBlocklist: [],
    emailDomainBlocklist: [],
    webhookThrottlePerMin: 120,
    runawayLoopMaxSteps: 50,
    maxConsecutiveFailuresGlobal: 10,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/security', { cache: 'no-store' });
      if (!res.ok) return;
      const d = (await res.json()) as { config?: Record<string, unknown> };
      if (d.config) setConfig(d.config);
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function save() {
    setSaving(true);
    try {
      const res = await fetch('/api/admin/security', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      if (!res.ok) { pushToast('error', 'Failed to save security rules'); return; }
      pushToast('success', 'Security & Rate Limit rules saved');
    } finally { setSaving(false); }
  }

  if (loading) return <div className="flex min-h-[40vh] items-center justify-center text-sm text-slate-500"><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading security config...</div>;

  const toLines = (v: unknown) => (Array.isArray(v) ? v.join('\n') : String(v ?? ''));
  const fromLines = (s: string) => s.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="flex items-center gap-2 text-base font-extrabold"><ShieldAlert className="h-5 w-5 text-rose-500" /> Security &amp; Rate Limits</h1>
          <CollectionBadge name="admin_security/config" />
        </div>
        <div className="mt-4 space-y-4 text-xs">
          <label className="inline-flex items-center gap-2 font-semibold">
            <input type="checkbox" checked={Boolean(config.ssrfBlockPrivateIps)} onChange={(e) => setConfig((c) => ({ ...c, ssrfBlockPrivateIps: e.target.checked }))} />
            Block Private/Internal IPs (SSRF Protection)
          </label>
          <div className="grid gap-3 sm:grid-cols-3">
            <div><label className="mb-1 block font-semibold">Webhook Throttle / Min</label><input type="number" value={String(config.webhookThrottlePerMin ?? 120)} onChange={(e) => setConfig((c) => ({ ...c, webhookThrottlePerMin: Number(e.target.value || 1) }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
            <div><label className="mb-1 block font-semibold">Runaway Loop Max Steps</label><input type="number" value={String(config.runawayLoopMaxSteps ?? 50)} onChange={(e) => setConfig((c) => ({ ...c, runawayLoopMaxSteps: Number(e.target.value || 1) }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
            <div><label className="mb-1 block font-semibold">Global Auto-Pause Failures</label><input type="number" value={String(config.maxConsecutiveFailuresGlobal ?? 10)} onChange={(e) => setConfig((c) => ({ ...c, maxConsecutiveFailuresGlobal: Number(e.target.value || 1) }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          </div>
          <div><label className="mb-1 block font-semibold">SSRF Blocked CIDRs (one per line)</label><textarea rows={3} value={toLines(config.ssrfBlockedCidrs)} onChange={(e) => setConfig((c) => ({ ...c, ssrfBlockedCidrs: fromLines(e.target.value) }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[11px] dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">IP Blocklist (one per line)</label><textarea rows={3} value={toLines(config.ipBlocklist)} onChange={(e) => setConfig((c) => ({ ...c, ipBlocklist: fromLines(e.target.value) }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[11px] dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Disposable Email Domain Blocklist (one per line)</label><textarea rows={3} value={toLines(config.emailDomainBlocklist)} onChange={(e) => setConfig((c) => ({ ...c, emailDomainBlocklist: fromLines(e.target.value) }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[11px] dark:border-slate-700 dark:bg-slate-950" /></div>
          <div className="flex justify-end"><button type="button" disabled={saving} onClick={() => void save()} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white"><Save className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save Security Policy'}</button></div>
        </div>
      </div>
    </div>
  );
}
