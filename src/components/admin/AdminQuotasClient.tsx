'use client';
import { useState } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import type { AdminQuotaRule } from '@/lib/admin-types';
import { useAdmin } from './AdminProvider';
import { CustomSelect } from '@/components/CustomSelect';

export function AdminQuotasClient() {
  const { quotas, updateAdminState, recordAudit, pushToast } = useAdmin();
  const [globalFailThreshold, setGlobalFailThreshold] = useState('3');
  const [newScopeType, setNewScopeType] = useState<'plan' | 'user' | 'workspace'>('user');
  const [newScopeName, setNewScopeName] = useState('');
  const [newMonthlyOps, setNewMonthlyOps] = useState('25000');
  const [newThreshold, setNewThreshold] = useState('5');

  async function saveGlobalDefault() {
    const val = Math.max(1, Math.min(20, Number(globalFailThreshold) || 3));
    const res = await fetch('/api/admin/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ auto_pause_threshold: val }),
    });
    if (res.ok) {
      recordAudit('quota.global_auto_pause', 'system_settings/global', null, { auto_pause_threshold: val });
      pushToast('success', 'Global Auto-Pause Rule Saved', `Threshold: ${val} consecutive failures`);
    }
  }

  function addOverride(e: React.FormEvent) {
    e.preventDefault();
    if (!newScopeName.trim()) return;
    const rule: AdminQuotaRule = {
      id: `q_${Date.now()}`,
      scopeType: newScopeType,
      scopeName: newScopeName.trim(),
      monthlyOps: Number(newMonthlyOps) || 25000,
      activeScenarios: 50,
      maxConnections: 50,
      webhookRatePerMin: 240,
      dataTransferGb: 10,
      autoPauseThreshold: Number(newThreshold) || 5,
      alertChannel: 'both',
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    updateAdminState((p) => ({ ...p, quotas: [...p.quotas, rule] }));
    recordAudit('quota.override_created', `${rule.scopeType}:${rule.scopeName}`, null, { monthlyOps: rule.monthlyOps, autoPauseThreshold: rule.autoPauseThreshold });
    setNewScopeName('');
    pushToast('success', 'Quota Override Added', rule.scopeName);
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-amber-500/40 bg-amber-500/5 p-5">
        <div>
          <h2 className="text-sm font-bold">Global Default Auto-Pause Threshold</h2>
          <p className="text-xs text-slate-500">Number of consecutive failures before Sparkflow pauses a live scenario automatically.</p>
        </div>
        <div className="flex items-center gap-2">
          <input type="number" min={1} max={20} value={globalFailThreshold} onChange={(e) => setGlobalFailThreshold(e.target.value)} className="w-24 rounded-xl border bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950" />
          <button type="button" onClick={() => void saveGlobalDefault()} className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950"><Save className="h-3.5 w-3.5" /> Save Global</button>
        </div>
      </div>

      <form onSubmit={addOverride} className="grid gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
        <div className="sm:col-span-2"><CustomSelect compact value={newScopeType} onChange={(v) => setNewScopeType(v as 'plan' | 'user' | 'workspace')} options={[{ value: 'user', label: 'User Email/UID' }, { value: 'workspace', label: 'Workspace' }, { value: 'plan', label: 'Plan Tier' }]} /></div>
        <input value={newScopeName} onChange={(e) => setNewScopeName(e.target.value)} placeholder="Target (e.g. ananya@example.com)" className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs sm:col-span-4 dark:border-slate-700 dark:bg-slate-950" />
        <input type="number" value={newMonthlyOps} onChange={(e) => setNewMonthlyOps(e.target.value)} placeholder="Ops/month" className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs sm:col-span-2 dark:border-slate-700 dark:bg-slate-950" />
        <input type="number" value={newThreshold} onChange={(e) => setNewThreshold(e.target.value)} placeholder="Fail cap" className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs sm:col-span-2 dark:border-slate-700 dark:bg-slate-950" />
        <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white sm:col-span-2"><Plus className="h-3.5 w-3.5" /> Add Override</button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full min-w-[820px] text-left text-xs">
          <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
            <tr><th className="px-4 py-3">Scope</th><th className="px-4 py-3">Target</th><th className="px-4 py-3">Ops / Month</th><th className="px-4 py-3">Scenarios</th><th className="px-4 py-3">Connections</th><th className="px-4 py-3">Webhook req/m</th><th className="px-4 py-3">Data GB</th><th className="px-4 py-3">Auto-Pause</th><th className="px-4 py-3">Alert</th><th className="px-4 py-3"></th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {quotas.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-2.5"><span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase dark:bg-slate-800">{r.scopeType}</span></td>
                <td className="px-4 py-2.5 font-bold">{r.scopeName}</td>
                <td className="px-4 py-2.5 font-mono">{r.monthlyOps.toLocaleString()}</td>
                <td className="px-4 py-2.5 font-mono">{r.activeScenarios}</td>
                <td className="px-4 py-2.5 font-mono">{r.maxConnections}</td>
                <td className="px-4 py-2.5 font-mono">{r.webhookRatePerMin}</td>
                <td className="px-4 py-2.5 font-mono">{r.dataTransferGb}</td>
                <td className="px-4 py-2.5 font-mono font-bold text-amber-500">{r.autoPauseThreshold} fails</td>
                <td className="px-4 py-2.5 uppercase text-[10px] font-semibold">{r.alertChannel}</td>
                <td className="px-4 py-2.5 text-right">
                  {r.scopeType !== 'plan' && (
                    <button type="button" onClick={() => updateAdminState((p) => ({ ...p, quotas: p.quotas.filter((x) => x.id !== r.id) }))} className="text-rose-500"><Trash2 className="h-3.5 w-3.5" /></button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
