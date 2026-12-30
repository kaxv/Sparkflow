'use client';
import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { AdminFeatureFlag } from '@/lib/admin-types';
import { useAdmin } from './AdminProvider';
import { CustomSelect } from '@/components/CustomSelect';

export function AdminFeatureFlagsClient() {
  const { featureFlags, updateAdminState, recordAudit, pushToast } = useAdmin();
  const [key, setKey] = useState('');
  const [desc, setDesc] = useState('');

  function addFlag(e: React.FormEvent) {
    e.preventDefault();
    if (!key.trim()) return;
    const cleanKey = key.trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_');
    const rec: AdminFeatureFlag = {
      id: `ff_${Date.now()}`, key: cleanKey, description: desc.trim() || 'Feature rollout flag',
      environment: 'staging', rolloutPct: 10, allowlist: [], updatedAt: new Date().toISOString().slice(0, 10),
    };
    updateAdminState((p) => ({ ...p, featureFlags: [rec, ...p.featureFlags] }));
    recordAudit('flag.created', cleanKey, null, { rolloutPct: 10 });
    pushToast('success', 'Feature Flag Added', cleanKey);
    setKey(''); setDesc('');
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      <form onSubmit={addFlag} className="grid gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
        <input value={key} onChange={(e) => setKey(e.target.value)} placeholder="new_module_beta" className="rounded-xl border px-3 py-1.5 font-mono text-xs sm:col-span-4 dark:border-slate-700 dark:bg-slate-950" />
        <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Short description of feature..." className="rounded-xl border px-3 py-1.5 text-xs sm:col-span-6 dark:border-slate-700 dark:bg-slate-950" />
        <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 sm:col-span-2"><Plus className="h-3.5 w-3.5" /> Add Flag</button>
      </form>

      <div className="grid gap-4 md:grid-cols-2">
        {featureFlags.map((f) => (
          <div key={f.id} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-2">
              <div><code className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-300">{f.key}</code><p className="mt-0.5 text-[11px] text-slate-500">{f.description}</p></div>
              <button type="button" onClick={() => updateAdminState((p) => ({ ...p, featureFlags: p.featureFlags.filter((x) => x.id !== f.id) }))} className="text-rose-500"><Trash2 className="h-3.5 w-3.5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3 items-center text-xs">
              <CustomSelect compact value={f.environment} onChange={(v) => updateAdminState((p) => ({ ...p, featureFlags: p.featureFlags.map((x) => (x.id === f.id ? { ...x, environment: v as AdminFeatureFlag['environment'] } : x)) }))} options={['production', 'staging', 'off']} />
              <div>
                <label className="flex justify-between text-[10px] font-semibold"><span>Rollout</span><span>{f.rolloutPct}%</span></label>
                <input type="range" min={0} max={100} value={f.rolloutPct} onChange={(e) => updateAdminState((p) => ({ ...p, featureFlags: p.featureFlags.map((x) => (x.id === f.id ? { ...x, rolloutPct: Number(e.target.value) } : x)) }))} className="w-full accent-amber-500" />
              </div>
            </div>
            <input
              value={f.allowlist.join(', ')}
              onChange={(e) => updateAdminState((p) => ({ ...p, featureFlags: p.featureFlags.map((x) => (x.id === f.id ? { ...x, allowlist: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) } : x)) }))}
              placeholder="Allowlist emails / UIDs (comma separated)"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
