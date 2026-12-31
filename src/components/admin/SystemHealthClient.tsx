'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  CheckCircle2,
  Database,
  Loader2,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Save,
  Wrench,
} from 'lucide-react';
import type { SystemHealthPayload } from '@/app/api/admin/health/route';
import type { ExecutionLog, ManagedWebhook, SystemSettings, Workflow } from '@/lib/types';
import { useAdmin } from './AdminProvider';

export function SystemHealthClient({ initialData }: { initialData: SystemHealthPayload }) {
  const { recordAudit, pushToast } = useAdmin();
  const [data, setData] = useState<SystemHealthPayload>(initialData);
  const [incidentNote, setIncidentNote] = useState(initialData.activeIncidentNote);
  const [refreshing, setRefreshing] = useState(false);
  const [savingFlag, setSavingFlag] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch('/api/admin/health');
      if (!res.ok) return;
      const fresh = (await res.json()) as SystemHealthPayload;
      setData(fresh);
      setIncidentNote(fresh.activeIncidentNote);
    } finally {
      setRefreshing(false);
    }
  }, []);

  // Real-time Firestore onSnapshot listeners
  useEffect(() => {
    let active = true;
    const unsubs: (() => void)[] = [];

    void (async () => {
      try {
        const [{ collection, doc, limit, onSnapshot, orderBy, query }, { getFirebaseDb }] =
          await Promise.all([import('firebase/firestore'), import('@/lib/firebase/client')]);
        if (!active) return;
        const db = getFirebaseDb();

        let latestLogs: ExecutionLog[] = initialData.recentErrors;
        let latestWorkflows: Workflow[] = [];
        let latestWebhooks: ManagedWebhook[] = [];

        const recomputeQueues = () => {
          if (!active) return;
          const runningRuns = latestLogs.filter((l) => l.status === 'running').length;
          const failedRuns = latestLogs.filter((l) => l.status === 'failed').length;
          const warningRuns = latestLogs.filter((l) => l.status === 'warning').length;
          const activeListeningWebhooks = latestWebhooks.filter((w) => w.is_detecting).length;
          const pausedWithError = latestWorkflows.filter(
            (w) => !w.is_active && Boolean(w.paused_reason)
          ).length;
          const activeWorkflows = latestWorkflows.filter((w) => w.is_active).length;

          setData((prev) => ({
            ...prev,
            queues: [
              {
                id: 'running_executions',
                label: 'Running Executions',
                count: runningRuns,
                detail: `${activeWorkflows} active scenario(s)`,
                status: runningRuns > 50 ? 'warning' : 'healthy',
              },
              {
                id: 'failed_executions',
                label: 'Failed Runs (Last 200)',
                count: failedRuns,
                detail: `${warningRuns} warning(s)`,
                status: failedRuns > 25 ? 'critical' : failedRuns > 0 ? 'warning' : 'healthy',
              },
              {
                id: 'auto_paused_scenarios',
                label: 'Auto-Paused Scenarios',
                count: pausedWithError,
                detail: 'Stopped due to error threshold',
                status: pausedWithError > 0 ? 'warning' : 'healthy',
              },
              {
                id: 'webhook_listeners',
                label: 'Active Webhook Listeners',
                count: activeListeningWebhooks,
                detail: `${latestWebhooks.length} total managed webhook(s)`,
                status: 'healthy',
              },
            ],
            recentErrors: latestLogs
              .filter((l) => l.status === 'failed' || l.status === 'warning')
              .slice(0, 30),
            checkedAt: new Date().toISOString(),
          }));
        };

        unsubs.push(
          onSnapshot(
            query(collection(db, 'execution_logs'), orderBy('created_at', 'desc'), limit(200)),
            (snap) => {
              latestLogs = snap.docs.map((d) => ({ ...(d.data() as ExecutionLog), id: d.id }));
              recomputeQueues();
            },
            () => {}
          )
        );

        unsubs.push(
          onSnapshot(
            collection(db, 'workflows'),
            (snap) => {
              latestWorkflows = snap.docs.map((d) => ({ ...(d.data() as Workflow), id: d.id }));
              recomputeQueues();
            },
            () => {}
          )
        );

        unsubs.push(
          onSnapshot(
            collection(db, 'webhooks'),
            (snap) => {
              latestWebhooks = snap.docs.map((d) => ({ ...(d.data() as ManagedWebhook), id: d.id }));
              recomputeQueues();
            },
            () => {}
          )
        );

        unsubs.push(
          onSnapshot(
            doc(db, 'system_settings', 'global'),
            (snap) => {
              if (!active || !snap.exists()) return;
              const sys = snap.data() as Partial<SystemSettings>;
              setData((prev) => ({
                ...prev,
                globalCronPaused: Boolean(sys.global_cron_paused),
                maintenanceMode: Boolean(sys.maintenance_mode),
                activeIncident: Boolean(sys.active_incident),
                activeIncidentNote: String(sys.active_incident_note || ''),
              }));
              setIncidentNote(String(sys.active_incident_note || ''));
            },
            () => {}
          )
        );
      } catch {}
    })();

    return () => {
      active = false;
      for (const u of unsubs) u();
    };
  }, [initialData.recentErrors]);

  async function updateFlags(
    patch: Partial<
      Pick<
        SystemSettings,
        'global_cron_paused' | 'maintenance_mode' | 'active_incident' | 'active_incident_note'
      >
    >,
    key: string
  ) {
    setSavingFlag(key);
    try {
      const res = await fetch('/api/admin/health', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        pushToast('error', 'Failed to update system health setting');
        return;
      }
      setData((prev) => ({
        ...prev,
        globalCronPaused:
          typeof patch.global_cron_paused === 'boolean'
            ? patch.global_cron_paused
            : prev.globalCronPaused,
        maintenanceMode:
          typeof patch.maintenance_mode === 'boolean'
            ? patch.maintenance_mode
            : prev.maintenanceMode,
        activeIncident:
          typeof patch.active_incident === 'boolean' ? patch.active_incident : prev.activeIncident,
        activeIncidentNote:
          typeof patch.active_incident_note === 'string'
            ? patch.active_incident_note
            : prev.activeIncidentNote,
      }));
      recordAudit('system_health.updated', 'system_settings/global', null, patch);
      pushToast('success', 'System health settings updated');
    } finally {
      setSavingFlag(null);
    }
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h1 className="flex items-center gap-2 text-base font-extrabold">
            <Activity className="h-5 w-5 text-emerald-500" /> System Health &amp; Queues
          </h1>
          <p className="text-xs text-slate-500">
            Live Firestore latency: <b>{data.firestoreLatencyMs} ms</b> · Status:{' '}
            <b className={data.firestoreStatus === 'healthy' ? 'text-emerald-500' : 'text-rose-500'}>
              {data.firestoreStatus}
            </b>{' '}
            · Updated {new Date(data.checkedAt).toLocaleTimeString('en-IN')}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refresh()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold hover:border-indigo-500 dark:border-slate-700"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} /> Check Now
        </button>
      </div>

      {/* Live Queue Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {data.queues.map((q) => (
          <div
            key={q.id}
            className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>{q.label}</span>
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  q.status === 'healthy'
                    ? 'bg-emerald-500'
                    : q.status === 'warning'
                      ? 'bg-amber-500'
                      : 'bg-rose-500'
                }`}
              />
            </div>
            <p className="mt-1.5 font-mono text-2xl font-black">{q.count}</p>
            <p className="mt-0.5 text-[11px] text-slate-400">{q.detail}</p>
          </div>
        ))}
      </div>

      {/* Controls: Cron / Maintenance / Incident Banner */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <Database className="h-4 w-4 text-indigo-500" /> Runtime Kill Switches
          </h2>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={savingFlag === 'cron'}
              onClick={() =>
                void updateFlags({ global_cron_paused: !data.globalCronPaused }, 'cron')
              }
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
                data.globalCronPaused
                  ? 'bg-amber-500 text-slate-950'
                  : 'border border-slate-200 hover:border-amber-500 dark:border-slate-700'
              }`}
            >
              {savingFlag === 'cron' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : data.globalCronPaused ? (
                <PlayCircle className="h-3.5 w-3.5" />
              ) : (
                <PauseCircle className="h-3.5 w-3.5" />
              )}
              {data.globalCronPaused ? 'Resume Global Cron' : 'Pause Global Cron'}
            </button>

            <button
              type="button"
              disabled={savingFlag === 'maintenance'}
              onClick={() =>
                void updateFlags({ maintenance_mode: !data.maintenanceMode }, 'maintenance')
              }
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
                data.maintenanceMode
                  ? 'bg-rose-600 text-white'
                  : 'border border-slate-200 hover:border-rose-500 dark:border-slate-700'
              }`}
            >
              <Wrench className="h-3.5 w-3.5" />
              {data.maintenanceMode ? 'Maintenance Mode: ON' : 'Maintenance Mode: OFF'}
            </button>
          </div>
        </div>

        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <AlertOctagon className="h-4 w-4 text-rose-500" /> Active Incident Notice
            </h2>
            <button
              type="button"
              disabled={savingFlag === 'incident'}
              onClick={() =>
                void updateFlags({ active_incident: !data.activeIncident }, 'incident')
              }
              className={`rounded-full px-3 py-1 text-[10px] font-bold ${
                data.activeIncident
                  ? 'bg-rose-500/15 text-rose-500'
                  : 'bg-emerald-500/15 text-emerald-600'
              }`}
            >
              {data.activeIncident ? 'Incident Active' : 'All Clear'}
            </button>
          </div>
          <div className="flex gap-2">
            <input
              value={incidentNote}
              onChange={(e) => setIncidentNote(e.target.value)}
              placeholder="Optional incident status message"
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="button"
              disabled={savingFlag === 'note'}
              onClick={() => void updateFlags({ active_incident_note: incidentNote }, 'note')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" /> Save
            </button>
          </div>
        </div>
      </div>

      {/* Recent Failed / Warning Executions */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
          <h2 className="text-sm font-bold">
            Recent Failed &amp; Warning Runs ({data.recentErrors.length})
          </h2>
          {data.recentErrors.length === 0 && (
            <span className="inline-flex items-center gap-1 text-xs text-emerald-500">
              <CheckCircle2 className="h-3.5 w-3.5" /> No errors
            </span>
          )}
        </div>
        <table className="w-full min-w-[680px] text-left text-xs">
          <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
            <tr>
              <th className="px-4 py-2.5">Time</th>
              <th className="px-4 py-2.5">Scenario</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Error Message</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.recentErrors.map((err) => (
              <tr key={err.id}>
                <td className="px-4 py-2.5 whitespace-nowrap text-[11px] text-slate-400">
                  {err.created_at ? new Date(err.created_at).toLocaleString('en-IN') : '—'}
                </td>
                <td className="px-4 py-2.5 font-semibold">{err.workflow_name}</td>
                <td className="px-4 py-2.5">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      err.status === 'failed'
                        ? 'bg-rose-500/15 text-rose-500'
                        : 'bg-amber-500/15 text-amber-600'
                    }`}
                  >
                    {err.status}
                  </span>
                </td>
                <td className="max-w-md truncate px-4 py-2.5 font-mono text-[11px] text-slate-500">
                  {err.error_message || '—'}
                </td>
              </tr>
            ))}
            {data.recentErrors.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-slate-400">
                  No failed or warning executions in the last 200 logs.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
