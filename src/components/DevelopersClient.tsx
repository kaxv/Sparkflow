'use client';
import { useState } from 'react';
import { Activity, Copy, KeyRound, Plus, Save, Trash2, X } from 'lucide-react';
import type { ApiTokenRecord } from '@/lib/workspace-types';
import { CustomMultiSelect } from './CustomSelect';
import { useWorkspace } from './WorkspaceProvider';

const SCOPE_OPTIONS = [
  { value: 'scenarios:read', label: 'scenarios:read' },
  { value: 'scenarios:write', label: 'scenarios:write' },
  { value: 'scenarios:run', label: 'scenarios:run' },
  { value: 'webhooks:read', label: 'webhooks:read' },
  { value: 'webhooks:manage', label: 'webhooks:manage' },
  { value: 'logs:read', label: 'logs:read' },
];

export function DevelopersClient() {
  const { apiTokens, orgSettings, updateState, pushToast, canEdit } = useWorkspace();
  const [createOpen, setCreateOpen] = useState(false);
  const [label, setLabel] = useState('');
  const [scopes, setScopes] = useState<string[]>(['scenarios:read', 'scenarios:run']);
  const [expiry, setExpiry] = useState('2027-12-31');
  const [plainToken, setPlainToken] = useState<string | null>(null);
  const [webhookUrl, setWebhookUrl] = useState(orgSettings.webhookNotifyUrl || '');

  function createToken(e: React.FormEvent) {
    e.preventDefault();
    if (!label.trim() || scopes.length === 0) { pushToast('error', 'Label and at least 1 scope required'); return; }
    const raw = `sf_live_${Math.random().toString(36).slice(2, 14)}${Math.random().toString(36).slice(2, 10)}`;
    const rec: ApiTokenRecord = {
      id: `tok_${Date.now()}`, label: label.trim(), prefix: `${raw.slice(0, 12)}••••`,
      scopes, expiry: expiry || 'Never', lastUsed: 'Never', status: 'Active',
    };
    updateState((p) => ({ ...p, apiTokens: [rec, ...p.apiTokens] }));
    setPlainToken(raw); setLabel('');
    pushToast('success', 'API Token Created', 'Copy it now — it will only be shown once.');
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      {/* Rate Limit Widget */}
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: 'API Requests (last 1m)', val: '42 / 300', pct: 14, cls: 'bg-emerald-500' },
          { label: 'Webhook Ingestion Burst', val: '18 / 120 / sec', pct: 15, cls: 'bg-indigo-500' },
          { label: 'Concurrent Scenario Runs', val: '3 / 20', pct: 15, cls: 'bg-sky-500' },
        ].map((r) => (
          <div key={r.label} className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500"><span>{r.label}</span><Activity className="h-3.5 w-3.5 text-emerald-500" /></div>
            <p className="mt-1 font-mono text-lg font-bold">{r.val}</p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className={`h-full rounded-full ${r.cls}`} style={{ width: `${r.pct}%` }} /></div>
          </div>
        ))}
      </div>

      {/* API Tokens Table */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><h2 className="text-sm font-bold">Personal &amp; Organisation API Tokens</h2><p className="text-xs text-slate-500">Use scoped tokens to trigger scenarios and inspect logs via REST.</p></div>
          {canEdit && <button type="button" onClick={() => { setPlainToken(null); setCreateOpen(true); }} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"><Plus className="h-3.5 w-3.5" /> Generate token</button>}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead className="border-b border-slate-100 text-[10px] uppercase text-slate-400 dark:border-slate-800">
              <tr><th className="py-2.5 pr-4">Label</th><th className="py-2.5 pr-4">Prefix</th><th className="py-2.5 pr-4">Scopes</th><th className="py-2.5 pr-4">Expiry</th><th className="py-2.5 pr-4">Last Used</th><th className="py-2.5">Status / Action</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {apiTokens.map((t) => (
                <tr key={t.id}>
                  <td className="py-3 pr-4 font-bold">{t.label}</td>
                  <td className="py-3 pr-4 font-mono text-[11px] text-slate-500">{t.prefix}</td>
                  <td className="py-3 pr-4"><div className="flex flex-wrap gap-1">{t.scopes.map((s) => <span key={s} className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[9px] dark:bg-slate-800">{s}</span>)}</div></td>
                  <td className="py-3 pr-4 text-slate-500">{t.expiry}</td>
                  <td className="py-3 pr-4 text-slate-500">{t.lastUsed}</td>
                  <td className="py-3 flex items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${t.status === 'Active' ? 'bg-emerald-500/15 text-emerald-600' : 'bg-rose-500/15 text-rose-500'}`}>{t.status}</span>
                    {canEdit && t.status === 'Active' && (
                      <button type="button" onClick={() => { updateState((p) => ({ ...p, apiTokens: p.apiTokens.map((x) => (x.id === t.id ? { ...x, status: 'Revoked' } : x)) })); pushToast('info', 'Token Revoked', t.label); }} className="rounded-lg border border-slate-200 p-1 text-rose-500 dark:border-slate-700" title="Revoke"><Trash2 className="h-3 w-3" /></button>
                    )}
                  </td>
                </tr>
              ))}
              {apiTokens.length === 0 && <tr><td colSpan={6} className="py-8 text-center text-slate-400"><KeyRound className="mx-auto mb-2 h-6 w-6 opacity-40" />No API tokens created yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {/* Platform-Level Webhook Notifications */}
      <div className="max-w-2xl space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-sm font-bold">Platform Webhook Notifications</h3>
        <p className="text-xs text-slate-500">Receive signed JSON events when scenarios auto-pause, connections expire, or quota passes 80%.</p>
        <div className="flex flex-wrap gap-2">
          <input value={webhookUrl} onChange={(e) => setWebhookUrl(e.target.value)} placeholder="https://your-server.com/sparkflow-events" className="min-w-[220px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950" />
          <button type="button" onClick={() => { updateState((p) => ({ ...p, orgSettings: { ...p.orgSettings, webhookNotifyUrl: webhookUrl.trim() } })); pushToast('success', 'Notification Endpoint Saved'); }} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"><Save className="h-3.5 w-3.5" /> Save</button>
        </div>
      </div>

      {createOpen && (
        <div className="fixed inset-0 z-[105] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md space-y-4 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
            <div className="flex justify-between"><h3 className="text-sm font-bold">Generate API Token</h3><button type="button" onClick={() => setCreateOpen(false)}><X className="h-4 w-4 text-slate-400" /></button></div>
            {plainToken ? (
              <div className="space-y-3">
                <p className="text-xs text-amber-600">Copy your token now — it cannot be revealed again.</p>
                <div className="flex gap-2">
                  <input readOnly value={plainToken} className="flex-1 rounded-xl border border-emerald-500/40 bg-emerald-500/5 px-3 py-2 font-mono text-xs dark:bg-slate-950" />
                  <button type="button" onClick={() => { navigator.clipboard.writeText(plainToken); pushToast('success', 'Copied'); }} className="rounded-xl bg-emerald-600 px-3 py-2 text-white"><Copy className="h-3.5 w-3.5" /></button>
                </div>
                <button type="button" onClick={() => setCreateOpen(false)} className="w-full rounded-xl bg-indigo-600 py-2 text-xs font-semibold text-white">Done</button>
              </div>
            ) : (
              <form onSubmit={createToken} className="space-y-3">
                <input autoFocus value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Token Label (e.g., CI Runner) *" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
                <div><label className="mb-1 block text-xs font-semibold">Scopes</label><CustomMultiSelect values={scopes} onChange={setScopes} options={SCOPE_OPTIONS} /></div>
                <div><label className="mb-1 block text-xs font-semibold">Expiry Date</label><input type="date" value={expiry} onChange={(e) => setExpiry(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" /></div>
                <div className="flex justify-end gap-2"><button type="button" onClick={() => setCreateOpen(false)} className="rounded-xl border px-3 py-1.5 text-xs dark:border-slate-700">Cancel</button><button type="submit" className="rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white">Generate</button></div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
