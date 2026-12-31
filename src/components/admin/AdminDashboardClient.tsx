'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  ShieldCheck,
  Users,
  Workflow as WorkflowIcon,
  Wrench,
} from 'lucide-react';
import type {
  BillingTransaction,
  ExecutionLog,
  Profile,
  SystemSettings,
  Workflow,
} from '@/lib/types';
import { useAdmin } from './AdminProvider';

export interface AdminOverviewStats {
  totalUsers: number;
  blockedUsers: number;
  totalWorkflows: number;
  activeWorkflows: number;
  autoPausedWorkflows: number;
  totalLogs: number;
  successRuns: number;
  failedRuns: number;
  paidRevenueInr: number;
  globalCronPaused: boolean;
  maintenanceMode: boolean;
  razorpayEnabled: boolean;
}

const EMPTY_STATS: AdminOverviewStats = {
  totalUsers: 0,
  blockedUsers: 0,
  totalWorkflows: 0,
  activeWorkflows: 0,
  autoPausedWorkflows: 0,
  totalLogs: 0,
  successRuns: 0,
  failedRuns: 0,
  paidRevenueInr: 0,
  globalCronPaused: false,
  maintenanceMode: false,
  razorpayEnabled: false,
};

function formatDateSafe(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('en-IN');
}

export function AdminDashboardClient({
  initialStats,
  initialLogs,
  initialTransactions,
}: {
  initialStats?: Partial<AdminOverviewStats> | null;
  initialLogs?: ExecutionLog[] | null;
  initialTransactions?: BillingTransaction[] | null;
}) {
  const { recordAudit, pushToast } = useAdmin();
  const safeInitialStats: AdminOverviewStats = { ...EMPTY_STATS, ...(initialStats ?? {}) };
  const safeInitialLogs = Array.isArray(initialLogs) ? initialLogs : [];
  const safeInitialTransactions = Array.isArray(initialTransactions) ? initialTransactions : [];

  const [stats, setStats] = useState<AdminOverviewStats>(safeInitialStats);
  const [logs, setLogs] = useState<ExecutionLog[]>(safeInitialLogs);
  const [transactions, setTransactions] = useState<BillingTransaction[]>(safeInitialTransactions);
  const [busyToggle, setBusyToggle] = useState<'cron' | 'maintenance' | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const refreshOverview = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch('/api/admin/overview');
      if (!res.ok) return;
      const data = (await res.json()) as {
        stats?: Partial<AdminOverviewStats>;
        recentLogs?: ExecutionLog[];
        recentTransactions?: BillingTransaction[];
      };
      setStats((prev) => ({ ...EMPTY_STATS, ...prev, ...(data.stats ?? {}) }));
      setLogs(Array.isArray(data.recentLogs) ? data.recentLogs : []);
      setTransactions(Array.isArray(data.recentTransactions) ? data.recentTransactions : []);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const unsubs: (() => void)[] = [];

    void (async () => {
      try {
        const [{ collection, doc, limit, onSnapshot, orderBy, query }, { getFirebaseDb }] =
          await Promise.all([import('firebase/firestore'), import('@/lib/firebase/client')]);
        if (!active) return;
        const db = getFirebaseDb();

        let latestProfiles: Profile[] = [];
        let latestWorkflows: Workflow[] = [];
        let latestLogs: ExecutionLog[] = safeInitialLogs;
        let latestTx: BillingTransaction[] = safeInitialTransactions;
        let latestSys: Partial<SystemSettings> | null = null;

        const recompute = () => {
          if (!active) return;
          const paidRevenueInr = latestTx
            .filter((t) => t?.status === 'paid')
            .reduce(
              (sum, t) => sum + (Number.isFinite(Number(t?.amount_inr)) ? Number(t.amount_inr) : 0),
              0
            );
          const autoPausedWorkflows = latestWorkflows.filter(
            (w) => !w?.is_active && Boolean(w?.paused_reason)
          ).length;

          setStats((prev) => {
            const base = { ...EMPTY_STATS, ...(prev ?? {}) };
            return {
              totalUsers: latestProfiles.length || base.totalUsers,
              blockedUsers: latestProfiles.filter(
                (p) =>
                  p?.is_blocked ||
                  p?.account_status === 'banned' ||
                  p?.account_status === 'suspended'
              ).length,
              totalWorkflows: latestWorkflows.length || base.totalWorkflows,
              activeWorkflows: latestWorkflows.filter((w) => Boolean(w?.is_active)).length,
              autoPausedWorkflows,
              totalLogs: latestLogs.length,
              successRuns: latestLogs.filter((l) => l?.status === 'success').length,
              failedRuns: latestLogs.filter((l) => l?.status === 'failed').length,
              paidRevenueInr,
              globalCronPaused: Boolean(latestSys?.global_cron_paused ?? base.globalCronPaused),
              maintenanceMode: Boolean(latestSys?.maintenance_mode ?? base.maintenanceMode),
              razorpayEnabled:
                latestSys !== null
                  ? Boolean(latestSys.razorpay_enabled && latestSys.razorpay_key_id)
                  : base.razorpayEnabled,
            };
          });
        };

        unsubs.push(
          onSnapshot(
            collection(db, 'profiles'),
            (snap) => {
              latestProfiles = snap.docs.map((d) => ({ ...(d.data() as Profile), id: d.id }));
              recompute();
            },
            () => {}
          )
        );

        unsubs.push(
          onSnapshot(
            collection(db, 'workflows'),
            (snap) => {
              latestWorkflows = snap.docs.map((d) => ({ ...(d.data() as Workflow), id: d.id }));
              recompute();
            },
            () => {}
          )
        );

        unsubs.push(
          onSnapshot(
            query(collection(db, 'execution_logs'), orderBy('created_at', 'desc'), limit(200)),
            (snap) => {
              latestLogs = snap.docs.map((d) => ({ ...(d.data() as ExecutionLog), id: d.id }));
              setLogs(latestLogs.slice(0, 25));
              recompute();
            },
            () => {}
          )
        );

        unsubs.push(
          onSnapshot(
            query(collection(db, 'transactions'), orderBy('created_at', 'desc'), limit(200)),
            (snap) => {
              latestTx = snap.docs.map((d) => ({ ...(d.data() as BillingTransaction), id: d.id }));
              setTransactions(latestTx.slice(0, 25));
              recompute();
            },
            () => {}
          )
        );

        unsubs.push(
          onSnapshot(
            doc(db, 'system_settings', 'global'),
            (snap) => {
              if (!active || !snap.exists()) return;
              latestSys = snap.data() as Partial<SystemSettings>;
              recompute();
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
  }, [safeInitialLogs, safeInitialTransactions]);

  async function toggleGlobalFlag(kind: 'cron' | 'maintenance') {
    setBusyToggle(kind);
    const current = { ...EMPTY_STATS, ...(stats ?? {}) };
    const nextVal = kind === 'cron' ? !current.globalCronPaused : !current.maintenanceMode;
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          kind === 'cron' ? { global_cron_paused: nextVal } : { maintenance_mode: nextVal }
        ),
      });
      if (!res.ok) {
        pushToast('error', 'Failed to update system flag');
        return;
      }
      setStats((prev) => ({
        ...EMPTY_STATS,
        ...(prev ?? {}),
        ...(kind === 'cron'
          ? { globalCronPaused: nextVal }
          : { maintenanceMode: nextVal }),
      }));
      recordAudit(
        kind === 'cron' ? 'system.cron_toggled' : 'system.maintenance_toggled',
        'system_settings/global',
        null,
        { [kind]: nextVal }
      );
      pushToast(
        'success',
        kind === 'cron'
          ? nextVal
            ? 'Global Cron Paused'
            : 'Global Cron Resumed'
          : nextVal
            ? 'Maintenance Mode Enabled'
            : 'Maintenance Mode Disabled'
      );
    } finally {
      setBusyToggle(null);
    }
  }

  const currentStats = { ...EMPTY_STATS, ...(stats ?? {}) };
  const successRate =
    currentStats.totalLogs > 0
      ? Math.round((currentStats.successRuns / currentStats.totalLogs) * 100)
      : 0;

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h1 className="flex items-center gap-2 text-base font-extrabold">
            <ShieldCheck className="h-5 w-5 text-amber-500" /> Admin Control Overview
          </h1>
          <p className="text-xs text-slate-500">
            Real-time Firestore telemetry · Auto-paused scenarios: <b>{currentStats.autoPausedWorkflows}</b>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busyToggle === 'cron'}
            onClick={() => void toggleGlobalFlag('cron')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold ${
              currentStats.globalCronPaused
                ? 'bg-amber-500 text-slate-950'
                : 'border border-slate-200 text-slate-700 hover:border-amber-500 dark:border-slate-700 dark:text-slate-200'
            }`}
          >
            {currentStats.globalCronPaused ? (
              <PlayCircle className="h-3.5 w-3.5" />
            ) : (
              <PauseCircle className="h-3.5 w-3.5" />
            )}
            {currentStats.globalCronPaused ? 'Resume Cron' : 'Pause All Cron'}
          </button>

          <button
            type="button"
            disabled={busyToggle === 'maintenance'}
            onClick={() => void toggleGlobalFlag('maintenance')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold ${
              currentStats.maintenanceMode
                ? 'bg-rose-600 text-white'
                : 'border border-slate-200 text-slate-700 hover:border-rose-500 dark:border-slate-700 dark:text-slate-200'
            }`}
          >
            <Wrench className="h-3.5 w-3.5" />
            {currentStats.maintenanceMode ? 'Maintenance: ON' : 'Maintenance: OFF'}
          </button>

          <button
            type="button"
            onClick={() => void refreshOverview()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold hover:border-indigo-500 dark:border-slate-700"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Users</span>
            <Users className="h-4 w-4 text-indigo-500" />
          </div>
          <p className="mt-1.5 font-mono text-2xl font-black">{currentStats.totalUsers}</p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {currentStats.blockedUsers} suspended / banned
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Active Scenarios</span>
            <WorkflowIcon className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-1.5 font-mono text-2xl font-black">
            {currentStats.activeWorkflows}{' '}
            <span className="text-sm font-normal text-slate-400">
              / {currentStats.totalWorkflows}
            </span>
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {currentStats.autoPausedWorkflows} auto-paused
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Execution Health</span>
            <Activity className="h-4 w-4 text-sky-500" />
          </div>
          <p className="mt-1.5 font-mono text-2xl font-black">{successRate}%</p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {currentStats.successRuns} ok · {currentStats.failedRuns} failed (last{' '}
            {currentStats.totalLogs})
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Paid Revenue (INR)</span>
            <CreditCard className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-1.5 font-mono text-2xl font-black">
            ₹{currentStats.paidRevenueInr.toLocaleString('en-IN')}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            Razorpay: {currentStats.razorpayEnabled ? 'Configured' : 'Not configured'}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          ['/admin/users', 'Manage Users'],
          ['/admin/plans', 'Manage Plans'],
          ['/admin/modules', 'Module Catalog'],
          ['/admin/health', 'System Health & Queues'],
          ['/admin/settings', 'System & Razorpay Settings'],
          ['/admin/audit', 'Audit Trail'],
        ].map(([href, label]) => (
          <Link
            key={href}
            href={href}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold hover:border-indigo-500 hover:text-indigo-600 dark:border-slate-800 dark:bg-slate-900 dark:hover:text-indigo-300"
          >
            {label}
          </Link>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
            <h2 className="text-sm font-bold">Live Execution Stream ({logs.length})</h2>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <table className="w-full min-w-[520px] text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
              <tr>
                <th className="px-4 py-2.5">Scenario</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-2.5 font-semibold">{l.workflow_name}</td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        l.status === 'success'
                          ? 'bg-emerald-500/15 text-emerald-600'
                          : l.status === 'failed'
                            ? 'bg-rose-500/15 text-rose-500'
                            : 'bg-slate-500/15 text-slate-500'
                      }`}
                    >
                      {l.status}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap text-[11px] text-slate-400">
                    {formatDateSafe(l.created_at)}
                  </td>
                </tr>
              ))}
              {logs.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-4 py-8 text-center text-slate-400">
                    No execution logs yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
            <h2 className="text-sm font-bold">Recent Transactions ({transactions.length})</h2>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </div>
          <table className="w-full min-w-[520px] text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
              <tr>
                <th className="px-4 py-2.5">User / Item</th>
                <th className="px-4 py-2.5">Amount</th>
                <th className="px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {transactions.map((t) => (
                <tr key={t.id}>
                  <td className="px-4 py-2.5">
                    <p className="font-semibold">{t.plan_or_addon}</p>
                    <p className="text-[10px] text-slate-400">{t.user_email || t.user_id}</p>
                  </td>
                  <td className="px-4 py-2.5 font-mono font-bold">
                    ₹{Number(t.amount_inr || 0).toLocaleString('en-IN')}
                  </td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        t.status === 'paid'
                          ? 'bg-emerald-500/15 text-emerald-600'
                          : t.status === 'pending'
                            ? 'bg-amber-500/15 text-amber-600'
                            : 'bg-rose-500/15 text-rose-500'
                      }`}
                    >
                      {t.status}
                    </span>
                  </td>
                </tr>
              ))}
              {transactions.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-4 py-8 text-center text-slate-400">
                    No transactions recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
