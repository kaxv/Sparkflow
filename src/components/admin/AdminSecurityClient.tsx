'use client';
import { useState } from 'react';
import { Save, ShieldAlert } from 'lucide-react';
import { useAdmin } from './AdminProvider';

export function AdminSecurityClient() {
  const { securityConfig, updateAdminState, recordAudit, pushToast } = useAdmin();
  const [ssrfOn, setSsrfOn] = useState(securityConfig.ssrfBlockPrivateIps);
  const [cidrsText, setCidrsText] = useState(securityConfig.ssrfBlockedCidrs.join('\n'));
  const [ipText, setIpText] = useState(securityConfig.ipBlocklist.join('\n'));
  const [domainsText, setDomainsText] = useState(securityConfig.emailDomainBlocklist.join('\n'));
  const [throttle, setThrottle] = useState(String(securityConfig.webhookThrottlePerMin));
  const [maxLoop, setMaxLoop] = useState(String(securityConfig.runawayLoopMaxSteps));
  const [maxFail, setMaxFail] = useState(String(securityConfig.maxConsecutiveFailuresGlobal));

  function save(e: React.FormEvent) {
    e.preventDefault();
    const next = {
      ssrfBlockPrivateIps: ssrfOn,
      ssrfBlockedCidrs: cidrsText.split('\n').map((s) => s.trim()).filter(Boolean),
      ipBlocklist: ipText.split('\n').map((s) => s.trim()).filter(Boolean),
      emailDomainBlocklist: domainsText.split('\n').map((s) => s.trim()).filter(Boolean),
      webhookThrottlePerMin: Number(throttle) || 120,
      runawayLoopMaxSteps: Number(maxLoop) || 40,
      maxConsecutiveFailuresGlobal: Number(maxFail) || 3,
    };
    updateAdminState((p) => ({ ...p, securityConfig: next }));
    recordAudit('security.rules_updated', 'security_config', null, { ssrfOn, webhookThrottle: next.webhookThrottlePerMin });
    pushToast('success', 'Security & Abuse Rules Saved');
  }

  return (
    <form onSubmit={save} className="max-w-3xl space-y-5 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center gap-2"><ShieldAlert className="h-5 w-5 text-rose-500" /><h2 className="text-base font-bold">Security, SSRF &amp; Abuse Protection</h2></div>
      <button type="button" onClick={() => setSsrfOn((v) => !v)} className="flex items-center gap-2 text-xs font-semibold">
        <span className={`h-5 w-9 rounded-full p-0.5 transition ${ssrfOn ? 'bg-emerald-500' : 'bg-slate-400'}`}><span className={`block h-4 w-4 rounded-full bg-white transition-transform ${ssrfOn ? 'translate-x-4' : 'translate-x-0'}`} /></span>
        Block private / internal IP ranges in outbound HTTP modules (SSRF guard)
      </button>
      <div className="grid gap-4 sm:grid-cols-3 text-xs">
        <div><label className="font-semibold">Webhook Throttle (req/min)</label><input type="number" value={throttle} onChange={(e) => setThrottle(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-950" /></div>
        <div><label className="font-semibold">Runaway Loop Max Steps</label><input type="number" value={maxLoop} onChange={(e) => setMaxLoop(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-950" /></div>
        <div><label className="font-semibold">Auto-Pause Failure Cap</label><input type="number" value={maxFail} onChange={(e) => setMaxFail(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-950" /></div>
      </div>
      <div className="grid gap-4 md:grid-cols-3 text-xs">
        <div><label className="font-semibold">SSRF Blocked CIDRs</label><textarea rows={5} value={cidrsText} onChange={(e) => setCidrsText(e.target.value)} className="mt-1 w-full rounded-xl border bg-slate-50 p-2.5 font-mono text-[11px] dark:border-slate-700 dark:bg-slate-950" /></div>
        <div><label className="font-semibold">IP Blocklist</label><textarea rows={5} value={ipText} onChange={(e) => setIpText(e.target.value)} className="mt-1 w-full rounded-xl border bg-slate-50 p-2.5 font-mono text-[11px] dark:border-slate-700 dark:bg-slate-950" /></div>
        <div><label className="font-semibold">Blocked Signup Domains</label><textarea rows={5} value={domainsText} onChange={(e) => setDomainsText(e.target.value)} className="mt-1 w-full rounded-xl border bg-slate-50 p-2.5 font-mono text-[11px] dark:border-slate-700 dark:bg-slate-950" /></div>
      </div>
      <button type="submit" className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-5 py-2 text-xs font-bold text-slate-950"><Save className="h-3.5 w-3.5" /> Save Security Rules</button>
    </form>
  );
}
