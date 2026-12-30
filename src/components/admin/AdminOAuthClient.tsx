'use client';
import { useState } from 'react';
import { CheckCircle2, Copy, KeyRound, RefreshCw } from 'lucide-react';
import type { AdminOAuthProvider } from '@/lib/admin-types';
import { useAdmin } from './AdminProvider';

export function AdminOAuthClient() {
  const { oauthProviders, updateAdminState, recordAudit, pushToast } = useAdmin();
  const [testingId, setTestingId] = useState<string | null>(null);

  function testProvider(p: AdminOAuthProvider) {
    setTestingId(p.id);
    setTimeout(() => {
      setTestingId(null);
      updateAdminState((prev) => ({
        ...prev,
        oauthProviders: prev.oauthProviders.map((x) =>
          x.id === p.id ? { ...x, lastTested: 'Just now', status: x.clientId ? 'Connected' : 'Missing' } : x
        ),
      }));
      recordAudit('oauth.tested', `oauth:${p.id}`, null, { result: p.clientId ? 'ok' : 'missing_client_id' });
      pushToast(p.clientId ? 'success' : 'warning', p.clientId ? `${p.provider} OAuth OK` : `${p.provider} missing Client ID`);
    }, 500);
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4 text-xs text-amber-800 dark:text-amber-300">
        <b>Zero-Exposure Policy:</b> Unmasked OAuth Client Secrets and webhook signing secrets are never stored in browser state or displayed here. Configure real values via Cloudflare Workers Secrets or server-side KMS.
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {oauthProviders.map((p) => (
          <div key={p.id} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-amber-400 dark:bg-slate-800"><KeyRound className="h-5 w-5" /></span>
                <div>
                  <h3 className="text-sm font-bold">{p.provider}</h3>
                  <p className="text-[11px] text-slate-400">Expires: {p.expiresAt} · Last tested: {p.lastTested}</p>
                </div>
              </div>
              <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${p.status === 'Connected' ? 'bg-emerald-500/15 text-emerald-600' : p.status === 'Expiring' ? 'bg-amber-500/15 text-amber-600' : 'bg-rose-500/15 text-rose-500'}`}>
                {p.status}
              </span>
            </div>

            <div className="space-y-2 text-[11px]">
              <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-950">
                <p className="text-[10px] text-slate-400">Client ID</p>
                <p className="truncate font-mono font-semibold">{p.clientId || 'Not configured'}</p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-950">
                  <p className="text-[10px] text-slate-400">Client Secret (Masked)</p>
                  <p className="font-mono">{p.clientSecretMasked}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-950">
                  <p className="text-[10px] text-slate-400">Signing Secret (Masked)</p>
                  <p className="font-mono">{p.webhookSigningSecretMasked}</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-2.5 py-1.5 dark:border-slate-800">
                <span className="flex-1 truncate font-mono text-[10px] text-slate-500">{p.redirectUri}</span>
                <button type="button" onClick={() => { navigator.clipboard.writeText(p.redirectUri); pushToast('success', 'Redirect URI Copied'); }} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800"><Copy className="h-3 w-3" /></button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1">
              {p.scopes.map((sc) => <span key={sc} className="rounded bg-indigo-500/10 px-2 py-0.5 font-mono text-[9px] font-semibold text-indigo-600 dark:text-indigo-300">{sc}</span>)}
            </div>

            <div className="flex justify-end pt-1">
              <button type="button" onClick={() => testProvider(p)} disabled={testingId === p.id} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:border-amber-500 dark:border-slate-700">
                {testingId === p.id ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />} Test Connection
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
