'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Activity, AlertOctagon, CheckCircle2, Database, KeyRound, Loader2,
  PauseCircle, PlayCircle, RefreshCw, Save, ShieldCheck, Wrench, XCircle,
} from 'lucide-react';
import type { AdminCollectionStatus } from '@/lib/admin-types';
import { useAdmin } from './AdminProvider';
import { asRec, fmtDateSafe, strField } from './AdminUiHelpers';

interface QueueItem { id: string; label: string; count: number; detail: string; status: string; }
interface SecretItem { key: string; label: string; required: boolean; loaded: boolean; note: string; }
interface ConnectorDiag { connector: string; failures: number; sampleError: string; hint: string; }

export function SystemHealthClient() {
  const adminCtx = useAdmin();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [savingFlag, setSavingFlag] = useState<string | null>(null);
  const [initBusy, setInitBusy] = useState(false);
  const [incidentNote, setIncidentNote] = useState('');
  const [health, setHealth] = useState({
    firestoreLatencyMs: 0,
    firestoreStatus: 'healthy',
    globalCronPaused: false,
    maintenanceMode: false,
    activeIncident: false,
    activeIncidentNote: '',
    autoPausedWorkflows: 0,
    queues: [] as QueueItem[],
    secrets: [] as SecretItem[],
    connectorDiagnostics: [] as ConnectorDiag[],
    recentErrors: [] as Record<string, unknown>[],
    collections: [] as AdminCollectionStatus[],
  });

  const loadHealth = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const res = await fetch('/api/admin/health', { cache: 'no-store' });
      if (!res.ok) return;
      const d = asRec(await res.json());
      setHealth({
        firestoreLatencyMs: Number(d.firestoreLatencyMs ?? 0) || 0,
        firestoreStatus: strField(d, 'firestoreStatus', 'healthy'),
        globalCronPaused: Boolean(d.globalCronPaused),
        maintenanceMode: Boolean(d.maintenanceMode),
        activeIncident: Boolean(d.activeIncident),
        activeIncidentNote: strField(d, 'activeIncidentNote', ''),
        autoPausedWorkflows: Number(d.autoPausedWorkflows ?? 0) || 0,
        queues: Array.isArray(d.queues) ? (d.queues as QueueItem[]) : [],
        secrets: Array.isArray(d.secrets) ? (d.secrets as SecretItem[]) : [],
        connectorDiagnostics: Array.isArray(d.connectorDiagnostics) ? (d.connectorDiagnostics as ConnectorDiag[]) : [],
        recentErrors: Array.isArray(d.recentErrors) ? (d.recentErrors as Record<string, unknown>[]) : [],
        collections: Array.isArray(d.collections) ? (d.collections as AdminCollectionStatus[]) : [],
      });
      setIncidentNote(strField(d, 'activeIncidentNote', ''));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadHealth(false);
  }, [loadHealth]);

  async function updateFlags(patch: Record<string, unknown>, key: string) {
    setSavingFlag(key);
    try {
      const res = await fetch('/api/admin/health', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (!res.ok) { adminCtx.pushToast('error', 'Update failed'); return; }
      setHealth((prev) => ({
        ...prev,
        ...(typeof patch.global_cron_paused === 'boolean' ? { globalCronPaused: patch.global_cron_paused } : {}),
        ...(typeof patch.maintenance_mode === 'boolean' ? { maintenanceMode: patch.maintenance_mode } : {}),
        ...(typeof patch.active_incident === 'boolean' ? { activeIncident: patch.active_incident } : {}),
        ...(typeof patch.active_incident_note === 'string' ? { activeIncidentNote: patch.active_incident_note } : {}),
      }));
      if (typeof patch.global_cron_paused === 'boolean') adminCtx.setGlobalCronPaused(patch.global_cron_paused);
      if (typeof patch.maintenance_mode === 'boolean') adminCtx.setMaintenanceMode(patch.maintenance_mode);
      adminCtx.pushToast('success', 'System health updated');
    } finally {
      setSavingFlag(null);
    }
  }

  async function initAllCollections() {
    setInitBusy(true);
    try {
      const res = await fetch('/api/admin/init-collections', { method: 'POST' });
      const data = asRec(await res.json().catch(() => ({})));
      if (!res.ok) { adminCtx.pushToast('error', 'Sync Failed', String(data.error || '')); return; }
      const cols = Array.isArray(data.collections) ? (data.collections as AdminCollectionStatus[]) : [];
      const created = Array.isArray(data.created) ? data.created.length : 0;
      setHealth((prev) => ({ ...prev, collections: cols }));
      adminCtx.pushToast('success', 'Collections Initialized', created > 0 ? `${created} created automatically.` : 'All collections ready.');
    } finally {
      setInitBusy(false);
    }
  }

  if (loading) {
    return <div className="flex min-h-[50vh] items-center justify-center text-sm text-slate-500"><Loader2 className="mr-2 h-4 w-4 animate-spin text-emerald-500" /> Checking System Health &amp; Collections...</div>;
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h1 className="flex items-center gap-2 text-base font-extrabold"><Activity className="h-5 w-5 text-emerald-500" /> System Health, Queues &amp; Firestore Collections</h1>
          <p className="text-xs text-slate-500">Latency: <b>{health.firestoreLatencyMs} ms</b> · Status: <b className={health.firestoreStatus === 'healthy' ? 'text-emerald-500' : 'text-rose-500'}>{health.firestoreStatus}</b> · Auto-paused: <b>{health.autoPausedWorkflows ?? 0}</b></p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={initBusy} onClick={() => void initAllCollections()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-60">
            <Database className={`h-3.5 w-3.5 ${initBusy ? 'animate-pulse' : ''}`} />
            {initBusy ? 'Creating Missing...' : 'Verify / Create All Collections'}
          </button>
          <button type="button" onClick={() => void loadHealth(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700">
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {health.queues.map((q) => (
          <div key={q.id} className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>{q.label}</span>
              <span className={`h-2.5 w-2.5 rounded-full ${q.status === 'healthy' ? 'bg-emerald-500' : q.status === 'warning' ? 'bg-amber-500' : 'bg-rose-500'}`} />
            </div>
            <p className="mt-1 font-mono text-2xl font-black">{q.count}</p>
            <p className="text-[11px] text-slate-400">{q.detail}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-sm font-bold"><ShieldCheck className="h-4 w-4 text-indigo-500" /> Kill Switches</h2>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={savingFlag === 'cron'} onClick={() => void updateFlags({ global_cron_paused: !health.globalCronPaused }, 'cron')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${health.globalCronPaused ? 'bg-amber-500 text-slate-950' : 'border border-slate-200 dark:border-slate-700'}`}>
              {health.globalCronPaused ? <PlayCircle className="h-3.5 w-3.5" /> : <PauseCircle className="h-3.5 w-3.5" />}
              {health.globalCronPaused ? 'Resume Global Cron' : 'Pause Global Cron'}
            </button>
            <button type="button" disabled={savingFlag === 'maintenance'} onClick={() => void updateFlags({ maintenance_mode: !health.maintenanceMode }, 'maintenance')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${health.maintenanceMode ? 'bg-rose-600 text-white' : 'border border-slate-200 dark:border-slate-700'}`}>
              <Wrench className="h-3.5 w-3.5" />
              {health.maintenanceMode ? 'Maintenance Mode: ON' : 'Maintenance Mode: OFF'}
            </button>
          </div>
        </div>
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold"><AlertOctagon className="h-4 w-4 text-rose-500" /> Active Incident Banner</h2>
            <button type="button" disabled={savingFlag === 'incident'} onClick={() => void updateFlags({ active_incident: !health.activeIncident }, 'incident')}
              className={`rounded-full px-3 py-1 text-[10px] font-bold ${health.activeIncident ? 'bg-rose-500/15 text-rose-500' : 'bg-emerald-500/15 text-emerald-600'}`}>
              {health.activeIncident ? 'Incident Active' : 'All Clear'}
            </button>
          </div>
          <div className="flex gap-2">
            <input value={incidentNote} onChange={(e) => setIncidentNote(e.target.value)} placeholder="Status message shown to operators"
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
          <h2 className="flex items-center gap-2 text-sm font-bold"><Database className="h-4 w-4 text-emerald-500" /> Firestore Collections Auto-Manager ({health.collections.length})</h2>
          <span className="text-[11px] text-slate-400">Admin &amp; config collections auto-create automatically when missing</span>
        </div>
        <table className="w-full min-w-[680px] text-left text-xs">
          <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
            <tr><th className="px-4 py-2.5">Collection</th><th className="px-4 py-2.5">Section</th><th className="px-4 py-2.5">Mode</th><th className="px-4 py-2.5">Real Docs</th><th className="px-4 py-2.5">Status</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {health.collections.map((c) => (
              <tr key={c.name}>
                <td className="px-4 py-2 font-mono text-[11px] font-semibold">{c.name}</td>
                <td className="px-4 py-2 text-[11px]">{c.section}</td>
                <td className="px-4 py-2"><span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] dark:bg-slate-800">{c.mode}</span></td>
                <td className="px-4 py-2 font-mono text-[11px]">{c.realDocCount}</td>
                <td className="px-4 py-2">
                  {c.autoCreated ? (
                    <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-600">Auto-Created</span>
                  ) : c.exists ? (
                    <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-600">Ready</span>
                  ) : (
                    <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-600">Created on 1st Write</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3 text-sm font-bold dark:border-slate-800">
            <KeyRound className="h-4 w-4 text-amber-500" /> Runtime Environment Secrets (Presence Only)
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {health.secrets.map((s) => (
              <div key={s.key} className="flex items-center justify-between gap-2 px-4 py-2.5 text-xs">
                <div>
                  <p className="font-mono text-[11px] font-bold">{s.key}</p>
                  <p className="text-[10px] text-slate-400">{s.label} — {s.note}</p>
                </div>
                {s.loaded ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-600"><CheckCircle2 className="h-3 w-3" /> Loaded</span>
                ) : (
                  <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${s.required ? 'bg-rose-500/15 text-rose-500' : 'bg-amber-500/15 text-amber-600'}`}><XCircle className="h-3 w-3" /> {s.required ? 'Missing' : 'Optional'}</span>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-100 px-4 py-3 text-sm font-bold dark:border-slate-800">
            Connector Failure Diagnostics ({health.connectorDiagnostics.length})
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {health.connectorDiagnostics.map((d) => (
              <div key={d.connector} className="space-y-1 px-4 py-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold uppercase">{d.connector}</span>
                  <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-500">{d.failures} fail(s)</span>
                </div>
                <p className="truncate font-mono text-[11px] text-slate-500">{d.sampleError}</p>
                <p className="text-[11px] text-emerald-600 dark:text-emerald-400">Hint: {d.hint}</p>
              </div>
            ))}
            {health.connectorDiagnostics.length === 0 && <p className="p-8 text-center text-xs text-slate-400">No recent connector failures.</p>}
          </div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 px-4 py-3 text-sm font-bold dark:border-slate-800">Recent Failed &amp; Warning Runs ({health.recentErrors.length})</div>
        <table className="w-full min-w-[680px] text-left text-xs">
          <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
            <tr><th className="px-4 py-2.5">Time</th><th className="px-4 py-2.5">Scenario</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5">Error</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {health.recentErrors.map((err, i) => (
              <tr key={strField(err, 'id', String(i))}>
                <td className="px-4 py-2.5 whitespace-nowrap text-[11px] text-slate-400">{fmtDateSafe(err.created_at)}</td>
                <td className="px-4 py-2.5 font-semibold">{strField(err, 'workflow_name', '—')}</td>
                <td className="px-4 py-2.5"><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${strField(err, 'status') === 'failed' ? 'bg-rose-500/15 text-rose-500' : 'bg-amber-500/15 text-amber-600'}`}>{strField(err, 'status', '—')}</span></td>
                <td className="max-w-md truncate px-4 py-2.5 font-mono text-[11px] text-slate-500">{strField(err, 'error_message', '—')}</td>
              </tr>
            ))}
            {health.recentErrors.length === 0 && <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-400">No failed or warning executions.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
