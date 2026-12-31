'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Activity, AlertOctagon, CheckCircle2, Database, Loader2,
  PauseCircle, PlayCircle, RefreshCw, Save, Wrench,
} from 'lucide-react';
import type { SystemHealthPayload } from '@/app/api/admin/health/route';
import type { SystemSettings } from '@/lib/types';
import { useAdmin } from './AdminProvider';

const EMPTY_HEALTH: SystemHealthPayload = {
  firestoreLatencyMs: 0,
  firestoreStatus: 'healthy',
  globalCronPaused: false,
  maintenanceMode: false,
  activeIncident: false,
  activeIncidentNote: '',
  autoPausedWorkflows: 0,
  queues: [],
  recentErrors: [],
  checkedAt: new Date(0).toISOString(),
};

export function SystemHealthClient() {
  const adminCtx = useAdmin();
  const [data, setData] = useState<SystemHealthPayload>(EMPTY_HEALTH);
  const [incidentNote, setIncidentNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [savingFlag, setSavingFlag] = useState<string | null>(null);

  const loadHealth = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const res = await fetch('/api/admin/health', { cache: 'no-store' });
      if (!res.ok) return;
      const fresh = (await res.json()) as Partial<SystemHealthPayload>;
      const merged: SystemHealthPayload = {
        ...EMPTY_HEALTH,
        ...fresh,
        queues: Array.isArray(fresh.queues) ? fresh.queues : [],
        recentErrors: Array.isArray(fresh.recentErrors) ? fresh.recentErrors : [],
      };
      setData(merged);
      setIncidentNote(merged.activeIncidentNote);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadHealth(false);
    const id = setInterval(() => void loadHealth(false), 15000);
    return () => clearInterval(id);
  }, [loadHealth]);

  async function updateFlags(
    patch: Partial<Pick<SystemSettings, 'global_cron_paused' | 'maintenance_mode' | 'active_incident' | 'active_incident_note'>>,
    key: string
  ) {
    setSavingFlag(key);
    try {
      const res = await fetch('/api/admin/health', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (!res.ok) { adminCtx?.pushToast?.('error', 'Failed to update setting'); return; }
      setData((prev) => ({ ...(prev ?? EMPTY_HEALTH), ...patch }));
      adminCtx?.recordAudit?.('system_health.updated', 'system_settings/global', null, patch);
      adminCtx?.pushToast?.('success', 'System health settings updated');
    } finally {
      setSavingFlag(null);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-sm text-slate-500">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-emerald-500" /> Checking System Health...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h1 className="flex items-center gap-2 text-base font-extrabold">
            <Activity className="h-5 w-5 text-emerald-500" /> System Health &amp; Queues
          </h1>
          <p className="text-xs text-slate-500">
            Latency: <b>{data.firestoreLatencyMs} ms</b> · Status: <b className={data.firestoreStatus === 'healthy' ? 'text-emerald-500' : 'text-rose-500'}>{data.firestoreStatus}</b> · Auto-paused: <b>{data.autoPausedWorkflows ?? 0}</b>
          </p>
        </div>
        <button type="button" onClick={() => void loadHealth(true)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700">
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} /> Check Now
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {data.queues.map((q) => (
          <div key={q.id} className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>{q.label}</span>
              <span className={`h-2.5 w-2.5 rounded-full ${q.status === 'healthy' ? 'bg-emerald-500' : q.status === 'warning' ? 'bg-amber-500' : 'bg-rose-500'}`} />
            </div>
            <p className="mt-1.5 font-mono text-2xl font-black">{q.count}</p>
            <p className="mt-0.5 text-[11px] text-slate-400">{q.detail}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-sm font-bold"><Database className="h-4 w-4 text-indigo-500" /> Runtime Kill Switches</h2>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={savingFlag === 'cron'} onClick={() => void updateFlags({ global_cron_paused: !data.globalCronPaused }, 'cron')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${data.globalCronPaused ? 'bg-amber-500 text-slate-950' : 'border border-slate-200 dark:border-slate-700'}`}>
              {data.globalCronPaused ? <PlayCircle className="h-3.5 w-3.5" /> : <PauseCircle className="h-3.5 w-3.5" />}
              {data.globalCronPaused ? 'Resume Global Cron' : 'Pause Global Cron'}
            </button>
            <button type="button" disabled={savingFlag === 'maintenance'} onClick={() => void updateFlags({ maintenance_mode: !data.maintenanceMode }, 'maintenance')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${data.maintenanceMode ? 'bg-rose-600 text-white' : 'border border-slate-200 dark:border-slate-700'}`}>
              <Wrench className="h-3.5 w-3.5" />
              {data.maintenanceMode ? 'Maintenance Mode: ON' : 'Maintenance Mode: OFF'}
            </button>
          </div>
        </div>
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold"><AlertOctagon className="h-4 w-4 text-rose-500" /> Active Incident Notice</h2>
            <button type="button" disabled={savingFlag === 'incident'} onClick={() => void updateFlags({ active_incident: !data.activeIncident }, 'incident')}
              className={`rounded-full px-3 py-1 text-[10px] font-bold ${data.activeIncident ? 'bg-rose-500/15 text-rose-500' : 'bg-emerald-500/15 text-emerald-600'}`}>
              {data.activeIncident ? 'Incident Active' : 'All Clear'}
            </button>
          </div>
          <div className="flex gap-2">
            <input value={incidentNote} onChange={(e) => setIncidentNote(e.target.value)} placeholder="Incident status message"
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
            <button type="button" disabled={savingFlag === 'note'} onClick={() => void updateFlags({ active_incident_note: incidentNote }, 'note')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white">
              <Save className="h-3.5 w-3.5" /> Save
            </button>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
          <h2 className="text-sm font-bold">Recent Failed &amp; Warning Runs ({data.recentErrors.length})</h2>
          {data.recentErrors.length === 0 && <span className="inline-flex items-center gap-1 text-xs text-emerald-500"><CheckCircle2 className="h-3.5 w-3.5" /> No errors</span>}
        </div>
        <table className="w-full min-w-[680px] text-left text-xs">
          <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
            <tr><th className="px-4 py-2.5">Time</th><th className="px-4 py-2.5">Scenario</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5">Error</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.recentErrors.map((err) => (
              <tr key={err.id}>
                <td className="px-4 py-2.5 whitespace-nowrap text-[11px] text-slate-400">{err.created_at ? new Date(err.created_at).toLocaleString('en-IN') : '—'}</td>
                <td className="px-4 py-2.5 font-semibold">{err.workflow_name}</td>
                <td className="px-4 py-2.5"><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${err.status === 'failed' ? 'bg-rose-500/15 text-rose-500' : 'bg-amber-500/15 text-amber-600'}`}>{err.status}</span></td>
                <td className="max-w-md truncate px-4 py-2.5 font-mono text-[11px] text-slate-500">{err.error_message || '—'}</td>
              </tr>
            ))}
            {data.recentErrors.length === 0 && <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-400">No failed or warning executions.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
