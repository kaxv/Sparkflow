'use client';
import { useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, KeyRound, PauseCircle, PlayCircle, RefreshCw, Server, XCircle } from 'lucide-react';
import { AdminConfirmDialog } from './AdminConfirmDialog';
import { useAdmin } from './AdminProvider';

export function AdminHealthClient() {
  const { health, refreshHealth, globalCronPaused, setGlobalCronPaused, recordAudit, pushToast, hasPerm } = useAdmin();
  const [loading, setLoading] = useState(false);
  const [incidentOn, setIncidentOn] = useState(false);
  const [incidentNote, setIncidentNote] = useState('');
  const [confirmCron, setConfirmCron] = useState(false);

  const canControl = hasPerm('health.control');

  async function doRefresh() {
    setLoading(true);
    await refreshHealth();
    setLoading(false);
    pushToast('info', 'System Health Refreshed');
  }

  async function toggleGlobalCron() {
    const next = !globalCronPaused;
    const res = await fetch('/api/admin/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ global_cron_paused: next }),
    });
    if (res.ok) {
      setGlobalCronPaused(next);
      recordAudit(next ? 'cron.global_paused' : 'cron.global_resumed', 'system_settings/global', { global_cron_paused: globalCronPaused }, { global_cron_paused: next });
      pushToast(next ? 'warning' : 'success', next ? 'Global Cron Triggers PAUSED' : 'Global Cron Triggers RESUMED');
    } else {
      pushToast('error', 'Failed to toggle global cron');
    }
    setConfirmCron(false);
  }

  async function saveIncident() {
    const res = await fetch('/api/admin/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active_incident: incidentOn, active_incident_note: incidentNote }),
    });
    if (res.ok) {
      recordAudit('incident.updated', 'system_settings/global', null, { active_incident: incidentOn, note: incidentNote });
      pushToast('success', 'Incident Status Saved');
    }
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-sm font-bold flex items-center gap-2"><Activity className="h-4 w-4 text-emerald-500" /> System Health, Queues &amp; Read-Only Secret Check</h2>
          <p className="text-xs text-slate-500">
            Last checked: {health?.checkedAt ? new Date(health.checkedAt).toLocaleString() : 'Loading...'} · Runtime: <b>{health?.runtime.workerRuntime ?? 'Cloudflare Workers'}</b>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void doRefresh()} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold hover:border-amber-500 dark:border-slate-700">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Run Health Check
          </button>
          <button
            type="button"
            disabled={!canControl}
            onClick={() => setConfirmCron(true)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white disabled:opacity-40 ${globalCronPaused ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'}`}
          >
            {globalCronPaused ? <PlayCircle className="h-3.5 w-3.5" /> : <PauseCircle className="h-3.5 w-3.5" />}
            {globalCronPaused ? 'Resume Global Cron' : 'Pause Global Cron'}
          </button>
        </div>
      </div>

      {/* Live Infra Status Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Webhook Listener Uptime', value: health?.runtime.webhookListenerStatus ?? 'Checking...', ok: health?.runtime.webhookListenerStatus !== 'Degraded', sub: '24/7 HTTP catch endpoints' },
          { label: 'Firestore REST Health', value: health?.firestore.ok ? `Healthy (${health.firestore.latencyMs}ms)` : 'Error', ok: Boolean(health?.firestore.ok), sub: health?.firestore.error || 'Project query check passed' },
          { label: 'Cron Scheduler Lag', value: globalCronPaused ? 'PAUSED' : `${health?.runtime.cronSchedulerLagSec ?? 1}s`, ok: !globalCronPaused && (health?.runtime.cronSchedulerLagSec ?? 1) < 15, sub: 'Emergency switch above' },
          { label: 'Subrequest / Queue Depth', value: `${health?.metrics.subrequestWarnings ?? 0} warn · ${health?.runtime.queueDepth ?? 0} paused`, ok: (health?.metrics.subrequestWarnings ?? 0) === 0, sub: 'Cloudflare Workers runtime counter' },
        ].map((c) => (
          <div key={c.label} className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400">
              <span>{c.label}</span>
              <Server className={`h-4 w-4 ${c.ok ? 'text-emerald-500' : 'text-rose-500'}`} />
            </div>
            <p className={`mt-1.5 text-lg font-black ${c.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>{c.value}</p>
            <p className="mt-1 truncate text-[10px] text-slate-400">{c.sub}</p>
          </div>
        ))}
      </div>

      {/* READ-ONLY SECRET & ENV PRESENCE CHECK (NEVER reveals raw values!) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-amber-500" />
          <h3 className="text-sm font-bold">Read-Only Env &amp; Secret Presence Checklist</h3>
        </div>
        <p className="mt-0.5 text-xs text-slate-500">
          Strictly boolean check — raw values, hashes, or key lengths are <b>never</b> read or transmitted to the browser. Quickly catches HTTP 500 misconfigurations on <code>/login</code> or <code>/dashboard</code>.
        </p>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {(health?.secrets ?? []).map((s) => (
            <div key={s.key} className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 ${s.loaded ? 'border-emerald-500/30 bg-emerald-500/5' : s.required ? 'border-rose-500/40 bg-rose-500/10' : 'border-slate-200 dark:border-slate-800'}`}>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <code className="font-mono text-xs font-bold">{s.key}</code>
                  {s.required && <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-600 dark:text-amber-300">Required</span>}
                </div>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{s.note}</p>
              </div>
              <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold ${s.loaded ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300' : 'bg-rose-500/20 text-rose-600 dark:text-rose-300'}`}>
                {s.loaded ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                {s.loaded ? 'Loaded' : 'Missing'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Connector-Level Diagnostics (Telegram, Social, HTTP, AI) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-sm font-bold flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-amber-500" /> Connector-Level Failure Diagnostics</h3>
        <p className="text-xs text-slate-500">Grouped across recent failed execution logs to isolate platform issues vs. third-party API errors.</p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
              <tr><th className="px-4 py-2.5">Connector</th><th className="px-4 py-2.5">Failures</th><th className="px-4 py-2.5">Sample Error</th><th className="px-4 py-2.5">Suggested Fix</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(health?.connectorDiagnostics ?? []).map((d) => (
                <tr key={d.connector}>
                  <td className="px-4 py-2.5 font-bold uppercase">{d.connector}</td>
                  <td className="px-4 py-2.5 font-mono font-bold text-rose-500">{d.failures}</td>
                  <td className="max-w-xs truncate px-4 py-2.5 font-mono text-[11px] text-slate-500">{d.sampleError}</td>
                  <td className="px-4 py-2.5 text-[11px] text-emerald-600 dark:text-emerald-400">{d.hint}</td>
                </tr>
              ))}
              {(health?.connectorDiagnostics ?? []).length === 0 && (
                <tr><td colSpan={4} className="px-4 py-8 text-center text-emerald-600">No grouped connector failures detected in recent logs.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Active Incident Notice */}
      <div className="max-w-2xl space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold">Active Incident Banner Toggle</h3>
            <p className="text-xs text-slate-500">Show degraded status notice when an upstream API outage occurs.</p>
          </div>
          <button type="button" disabled={!canControl} onClick={() => setIncidentOn((v) => !v)} className={`h-5 w-9 rounded-full p-0.5 transition disabled:opacity-40 ${incidentOn ? 'bg-rose-500' : 'bg-slate-300 dark:bg-slate-700'}`}>
            <span className={`block h-4 w-4 rounded-full bg-white transition-transform ${incidentOn ? 'translate-x-4' : 'translate-x-0'}`} />
          </button>
        </div>
        <input value={incidentNote} onChange={(e) => setIncidentNote(e.target.value)} placeholder="e.g., Meta Graph API v21.0 experiencing delayed Reel publishing..." className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
        <button type="button" disabled={!canControl} onClick={() => void saveIncident()} className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 disabled:opacity-40">
          Update Incident Status
        </button>
      </div>

      <AdminConfirmDialog
        open={confirmCron}
        title={globalCronPaused ? 'Resume Global Cron Triggers?' : 'Pause ALL Global Cron Triggers?'}
        message={globalCronPaused ? 'Scheduled scenarios across all workspaces will start firing again.' : 'Emergency stop: scheduled triggers across the entire platform will stop firing until resumed.'}
        requireText={globalCronPaused ? undefined : 'PAUSE CRON'}
        destructive={!globalCronPaused}
        confirmLabel={globalCronPaused ? 'Resume Cron' : 'Pause Global Cron'}
        onConfirm={() => void toggleGlobalCron()}
        onCancel={() => setConfirmCron(false)}
      />
    </div>
  );
}
