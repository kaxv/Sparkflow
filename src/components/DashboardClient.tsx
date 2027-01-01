'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import {
  Activity, AlertTriangle, CheckCircle2, Clock, HardDrive,
  Infinity as InfinityIcon, Layers, Plus, RefreshCw, TrendingUp, XCircle,
} from 'lucide-react';
import type { MonthlyDashboardStats } from '@/lib/monthly-usage';
import type { ExecutionLog, Workflow } from '@/lib/types';
import { useWorkspace } from './WorkspaceProvider';

function formatMb(bytes: number): string {
  const mb = (bytes || 0) / (1024 * 1024);
  if (mb < 0.01 && bytes > 0) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${mb.toFixed(2)} MB`;
}

export function DashboardClient({
  userId,
  initialWorkflows,
  initialLogs,
  initialStats,
}: {
  userId: string;
  initialWorkflows: Workflow[];
  initialLogs: ExecutionLog[];
  initialStats: MonthlyDashboardStats;
}) {
  const { isAdmin, activeWorkspace, openCreateScenarioModal } = useWorkspace();
const quota = {
  isUnlimited: isAdmin,
  opsUsed: activeWorkspace.operationsUsed ?? 0,
  remainingCredits: isAdmin
    ? null
    : Math.max(0, (activeWorkspace.operationsLimit ?? 0) - (activeWorkspace.operationsUsed ?? 0)),
};
  const [stats, setStats] = useState<MonthlyDashboardStats>(initialStats);
  const [logs, setLogs] = useState<ExecutionLog[]>(initialLogs);
  const [refreshing, setRefreshing] = useState(false);

  async function refreshRealtime() {
    setRefreshing(true);
    try {
      const res = await fetch('/api/dashboard/realtime');
      if (res.ok) setStats((await res.json()) as MonthlyDashboardStats);
    } finally {
      setRefreshing(false);
    }
  }

  // Real-time Firestore listener for live dashboard updates
  useEffect(() => {
    let active = true;
    const unsubs: (() => void)[] = [];
    void (async () => {
      try {
        const [{ collection, onSnapshot, query, where }, { getFirebaseDb }] = await Promise.all([
          import('firebase/firestore'),
          import('@/lib/firebase/client'),
        ]);
        if (!active) return;
        const db = getFirebaseDb();
        const logsQ = query(collection(db, 'execution_logs'), where('user_id', '==', userId));
        unsubs.push(
          onSnapshot(logsQ, (snap) => {
            if (!active) return;
           const rows: ExecutionLog[] = [];
snap.forEach((d) => {
  const raw = (d.data() || {}) as Partial<ExecutionLog>;
  rows.push({
    ...raw,
    id: d.id,
    workflow_id: raw.workflow_id ?? null,
    user_id: raw.user_id ?? '',
    workflow_name: raw.workflow_name ?? 'Unknown Workflow',
    status: raw.status ?? 'failed',
    file_size_bytes: Number(raw.file_size_bytes ?? 0) || 0,
    error_message: raw.error_message ?? null,
    fb_video_id: raw.fb_video_id ?? null,
    duration_ms: raw.duration_ms ?? null,
    created_at: raw.created_at ?? new Date(0).toISOString(),
  });
});

            setLogs(rows.slice(0, 50));
            void refreshRealtime();
          }, () => {})
        );
      } catch {
        // Fallback polling if client Firestore rules restrict reads
      }
    })();
    return () => {
      active = false;
      for (const u of unsubs) u();
    };
  }, [userId]);

  const series = useMemo(() => {
    const map = new Map<string, { mb: number; runs: number; failed: number }>();
    const monthPrefix = stats.monthKey;
    for (const l of logs) {
      if (!l.created_at || !l.created_at.startsWith(monthPrefix)) continue;
      const day = l.created_at.slice(0, 10);
      const cur = map.get(day) ?? { mb: 0, runs: 0, failed: 0 };
      cur.mb += (l.file_size_bytes || 0) / (1024 * 1024);
      cur.runs += 1;
      if (l.status === 'failed') cur.failed += 1;
      map.set(day, cur);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [logs, stats.monthKey]);

  const pausedErrors = initialWorkflows.filter((w) => !w.is_active && w.paused_reason);

  return (
    <div className="mx-auto max-w-[1440px] space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            100% Real-Time Firestore Data · Month: {stats.monthKey}
          </p>
          <h2 className="mt-0.5 text-lg font-extrabold tracking-tight sm:text-xl">Live Automation Dashboard</h2>
          <p className="text-xs text-slate-500">Previous months&apos; logs auto-delete automatically on monthly reset.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void refreshRealtime()}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold hover:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} /> Refresh Live Data
          </button>
          <button
            type="button"
            onClick={() => openCreateScenarioModal()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" /> New Scenario
          </button>
        </div>
      </div>

      {/* Real-Time KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase text-slate-400">
            <span>Data Transfer ({stats.monthKey})</span>
            <HardDrive className="h-4 w-4 text-sky-500" />
          </div>
          <p className="mt-2 text-2xl font-black">{stats.totalTransferMb.toFixed(2)} MB</p>
          <p className="mt-1 text-[11px] text-slate-500">Sum of all scenarios this month</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase text-slate-400">
            <span>Active Automations</span>
            <Layers className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-2xl font-black">
            {stats.activeAutomations}{' '}
            <span className="text-sm font-normal text-slate-400">/ {stats.totalAutomations}</span>
          </p>
          <p className="mt-1 text-[11px] text-slate-500">{stats.pausedAutomations} paused / draft</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase text-slate-400">
            <span>Failed Runs (This Month)</span>
            <XCircle className={`h-4 w-4 ${stats.failedRunsThisMonth > 0 ? 'text-rose-500' : 'text-emerald-500'}`} />
          </div>
          <p className={`mt-2 text-2xl font-black ${stats.failedRunsThisMonth > 0 ? 'text-rose-500' : ''}`}>
            {stats.failedRunsThisMonth}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {stats.successRunsThisMonth} succeeded of {stats.totalRunsThisMonth} runs
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase text-slate-400">
            <span>Credits / Operations</span>
            {quota.isUnlimited ? <InfinityIcon className="h-4 w-4 text-amber-500" /> : <Activity className="h-4 w-4 text-indigo-500" />}
          </div>
          <p className="mt-2 text-2xl font-black">
            {quota.isUnlimited ? '∞ Unlimited' : quota.opsUsed.toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {quota.isUnlimited ? 'Admin infinite credits' : `${(quota.remainingCredits ?? 0).toLocaleString('en-IN')} remaining`}
          </p>
        </div>
      </div>

      {/* Per-Scenario Real MB Breakdown */}
      <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
          <h3 className="flex items-center gap-2 text-sm font-bold">
            <TrendingUp className="h-4 w-4 text-indigo-500" /> Scenario-wise Data Transfer ({stats.monthKey})
          </h3>
          <span className="text-[11px] text-slate-400">{stats.perScenario.length} scenario(s)</span>
        </div>
        <table className="w-full min-w-[640px] text-left text-xs">
          <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
            <tr>
              <th className="px-4 py-3">Scenario Name</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Runs (Month)</th>
              <th className="px-4 py-3">Failed</th>
              <th className="px-4 py-3">Data Transferred (MB)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {stats.perScenario.map((s) => (
              <tr key={s.workflowId}>
                <td className="px-4 py-3 font-semibold">
                  <Link href={`/scenarios/${s.workflowId}/edit`} className="hover:text-indigo-500 hover:underline">{s.name}</Link>
                </td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${s.isActive ? 'bg-emerald-500/15 text-emerald-600' : 'bg-slate-500/15 text-slate-500'}`}>
                    {s.isActive ? 'Active' : 'Paused'}
                  </span>
                </td>
                <td className="px-4 py-3 font-mono">{s.runsThisMonth}</td>
                <td className={`px-4 py-3 font-mono ${s.failedThisMonth > 0 ? 'font-bold text-rose-500' : ''}`}>{s.failedThisMonth}</td>
                <td className="px-4 py-3 font-mono font-bold text-sky-600 dark:text-sky-400">{s.transferMbThisMonth.toFixed(2)} MB</td>
              </tr>
            ))}
            {stats.perScenario.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-400">Abhi koi automation scenario create nahi hua hai.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Live Daily Summary + Recent Runs */}
      <div className="grid gap-5 xl:grid-cols-12">
        <div className="xl:col-span-8 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
            <h3 className="text-sm font-bold">Recent Real Execution Logs</h3>
            <Link href="/history" className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400">View all</Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
                <tr><th className="px-4 py-2.5">Scenario</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5">Size</th><th className="px-4 py-2.5">Time</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {logs.slice(0, 10).map((l) => (
                  <tr key={l.id}>
                    <td className="px-4 py-2.5 font-semibold">{l.workflow_name}</td>
                    <td className="px-4 py-2.5">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold capitalize ${l.status === 'success' ? 'bg-emerald-500/15 text-emerald-600' : 'bg-rose-500/15 text-rose-500'}`}>
                        {l.status === 'success' ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />} {l.status}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px]">{formatMb(l.file_size_bytes)}</td>
                    <td className="px-4 py-2.5 text-[11px] text-slate-400">{new Date(l.created_at).toLocaleString('en-IN')}</td>
                  </tr>
                ))}
                {logs.length === 0 && (
                  <tr><td colSpan={4} className="px-4 py-10 text-center text-slate-400"><Clock className="mx-auto mb-2 h-6 w-6 opacity-40" />No logs for {stats.monthKey} yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="xl:col-span-4 space-y-3 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h3 className="flex items-center gap-2 text-sm font-bold"><AlertTriangle className="h-4 w-4 text-amber-500" /> Auto-Paused & Daily Summary</h3>
          {series.slice(-5).map(([day, v]) => (
            <div key={day} className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 text-xs dark:border-slate-800">
              <span className="font-mono text-slate-500">{day}</span>
              <span className="font-semibold">{v.runs} runs · {v.mb.toFixed(2)} MB</span>
            </div>
          ))}
          {pausedErrors.map((wf) => (
            <Link key={wf.id} href={`/scenarios/${wf.id}/edit`} className="block rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs">
              <p className="font-bold text-rose-600 dark:text-rose-300">{wf.name}</p>
              <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-500">{wf.paused_reason}</p>
            </Link>
          ))}
          {series.length === 0 && pausedErrors.length === 0 && (
            <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-400 dark:border-slate-800">
              No daily transfer records yet.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
