'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import {
  Activity, AlertTriangle, Blocks, CheckCircle2, CreditCard, Database,
  Flag, LifeBuoy, Loader2, Megaphone, MessageSquarePlus, PauseCircle,
  PlayCircle, RefreshCw, ShieldCheck, Users, Workflow as WorkflowIcon, Wrench,
} from 'lucide-react';
import { useAdmin } from './AdminProvider';
import { ADMIN_NAV_GROUPS } from './AdminShell';
import { asRec, fmtDateSafe, strField } from './AdminUiHelpers';

export interface AdminOverviewStats {
  totalUsers: number;
  blockedUsers: number;
  totalWorkflows: number;
  activeWorkflows: number;
  autoPausedWorkflows: number;
  totalModules: number;
  totalLogs: number;
  successRuns: number;
  failedRuns: number;
  paidRevenueInr: number;
  openTickets: number;
  pendingRequests: number;
  activeBroadcasts: number;
  activeFlags: number;
  globalCronPaused: boolean;
  maintenanceMode: boolean;
  razorpayEnabled: boolean;
  siteName: string;
}

const EMPTY_STATS: AdminOverviewStats = {
  totalUsers: 0,
  blockedUsers: 0,
  totalWorkflows: 0,
  activeWorkflows: 0,
  autoPausedWorkflows: 0,
  totalModules: 0,
  totalLogs: 0,
  successRuns: 0,
  failedRuns: 0,
  paidRevenueInr: 0,
  openTickets: 0,
  pendingRequests: 0,
  activeBroadcasts: 0,
  activeFlags: 0,
  globalCronPaused: false,
  maintenanceMode: false,
  razorpayEnabled: false,
  siteName: 'Sparkflow',
};

export function AdminDashboardClient() {
  const adminCtx = useAdmin();
  const [stats, setStats] = useState<AdminOverviewStats>(EMPTY_STATS);
  const [logs, setLogs] = useState<Record<string, unknown>[]>([]);
  const [transactions, setTransactions] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyToggle, setBusyToggle] = useState<'cron' | 'maintenance' | 'init' | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadOverview = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const res = await fetch('/api/admin/overview', { cache: 'no-store' });
      if (!res.ok) return;
      const data = asRec(await res.json());
      const st = asRec(data.stats);
      setStats({ ...EMPTY_STATS, ...(st as Partial<AdminOverviewStats>) });
      setLogs(Array.isArray(data.recentLogs) ? (data.recentLogs as Record<string, unknown>[]) : []);
      setTransactions(Array.isArray(data.recentTransactions) ? (data.recentTransactions as Record<string, unknown>[]) : []);
    } catch {
      // safe fallback
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview(false);
    const id = setInterval(() => void loadOverview(false), 25000);
    return () => clearInterval(id);
  }, [loadOverview]);

  async function toggleFlag(kind: 'cron' | 'maintenance') {
    setBusyToggle(kind);
    const nextVal = kind === 'cron' ? !stats.globalCronPaused : !stats.maintenanceMode;
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(kind === 'cron' ? { global_cron_paused: nextVal } : { maintenance_mode: nextVal }),
      });
      if (!res.ok) {
        adminCtx.pushToast('error', 'Update Failed', 'Could not update system flag');
        return;
      }
      setStats((prev) => ({
        ...EMPTY_STATS,
        ...(prev ?? {}),
        ...(kind === 'cron' ? { globalCronPaused: nextVal } : { maintenanceMode: nextVal }),
      }));
      if (kind === 'cron') adminCtx.setGlobalCronPaused(nextVal);
      if (kind === 'maintenance') adminCtx.setMaintenanceMode(nextVal);
      adminCtx.recordAudit(
        kind === 'cron' ? 'system.cron_toggled' : 'system.maintenance_toggled',
        'system_settings/global',
        null,
        { [kind]: nextVal }
      );
      adminCtx.pushToast(
        'success',
        kind === 'cron'
          ? nextVal ? 'Global Cron Paused' : 'Global Cron Resumed'
          : nextVal ? 'Maintenance Mode Enabled' : 'Maintenance Mode Disabled'
      );
    } finally {
      setBusyToggle(null);
    }
  }

  async function handleInitCollections() {
    setBusyToggle('init');
    try {
      const res = await fetch('/api/admin/init-collections', { method: 'POST' });
      const data = asRec(await res.json().catch(() => ({})));
      if (!res.ok) {
        adminCtx.pushToast('error', 'Init Failed', String(data.error || 'Error initializing Firestore collections'));
        return;
      }
      const created = Array.isArray(data.created) ? data.created.length : 0;
      adminCtx.pushToast(
        'success',
        'Firestore Collections Verified',
        created > 0 ? `Auto-created ${created} missing collection(s).` : 'All collections are ready.'
      );
      void loadOverview(true);
    } finally {
      setBusyToggle(null);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-sm text-slate-500">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-500" /> Loading Admin Overview...
      </div>
    );
  }

  const successRate = stats.totalLogs > 0 ? Math.round((stats.successRuns / stats.totalLogs) * 100) : 0;

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h1 className="flex items-center gap-2 text-base font-extrabold">
            <ShieldCheck className="h-5 w-5 text-amber-500" /> Super Admin Dashboard
          </h1>
          <p className="text-xs text-slate-500">
            Live Firestore data (zero dummy records) · Auto-paused scenarios: <b>{stats.autoPausedWorkflows ?? 0}</b>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busyToggle === 'init'}
            onClick={() => void handleInitCollections()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
          >
            <Database className={`h-3.5 w-3.5 ${busyToggle === 'init' ? 'animate-pulse' : ''}`} />
            Init Missing Collections
          </button>
          <button
            type="button"
            disabled={busyToggle === 'cron'}
            onClick={() => void toggleFlag('cron')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold ${
              stats.globalCronPaused ? 'bg-amber-500 text-slate-950' : 'border border-slate-200 dark:border-slate-700'
            }`}
          >
            {stats.globalCronPaused ? <PlayCircle className="h-3.5 w-3.5" /> : <PauseCircle className="h-3.5 w-3.5" />}
            {stats.globalCronPaused ? 'Resume Cron' : 'Pause All Cron'}
          </button>
          <button
            type="button"
            disabled={busyToggle === 'maintenance'}
            onClick={() => void toggleFlag('maintenance')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold ${
              stats.maintenanceMode ? 'bg-rose-600 text-white' : 'border border-slate-200 dark:border-slate-700'
            }`}
          >
            <Wrench className="h-3.5 w-3.5" />
            {stats.maintenanceMode ? 'Maintenance: ON' : 'Maintenance: OFF'}
          </button>
          <button
            type="button"
            onClick={() => void loadOverview(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500"><span>Users</span><Users className="h-4 w-4 text-indigo-500" /></div>
          <p className="mt-1 font-mono text-2xl font-black">{stats.totalUsers}</p>
          <p className="text-[11px] text-slate-400">{stats.blockedUsers} suspended / banned</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500"><span>Active Workflows</span><WorkflowIcon className="h-4 w-4 text-emerald-500" /></div>
          <p className="mt-1 font-mono text-2xl font-black">{stats.activeWorkflows} <span className="text-sm font-normal text-slate-400">/ {stats.totalWorkflows}</span></p>
          <p className="text-[11px] text-slate-400">{stats.autoPausedWorkflows ?? 0} auto-paused</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500"><span>Execution Health</span><Activity className="h-4 w-4 text-sky-500" /></div>
          <p className="mt-1 font-mono text-2xl font-black">{successRate}%</p>
          <p className="text-[11px] text-slate-400">{stats.successRuns} ok · {stats.failedRuns} failed</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500"><span>Paid Revenue (INR)</span><CreditCard className="h-4 w-4 text-amber-500" /></div>
          <p className="mt-1 font-mono text-2xl font-black">₹{Number(stats.paidRevenueInr || 0).toLocaleString('en-IN')}</p>
          <p className="text-[11px] text-slate-400">Razorpay: {stats.razorpayEnabled ? 'Configured' : 'Not configured'}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500"><span>Registered Modules</span><Blocks className="h-4 w-4 text-violet-500" /></div>
          <p className="mt-1 font-mono text-2xl font-black">{stats.totalModules}</p>
          <Link href="/admin/modules" className="text-[11px] font-semibold text-indigo-500 hover:underline">Manage &amp; Add Modules →</Link>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500"><span>Open Tickets</span><LifeBuoy className="h-4 w-4 text-rose-500" /></div>
          <p className="mt-1 font-mono text-2xl font-black">{stats.openTickets}</p>
          <Link href="/admin/tickets" className="text-[11px] font-semibold text-indigo-500 hover:underline">View Tickets →</Link>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500"><span>App Requests</span><MessageSquarePlus className="h-4 w-4 text-cyan-500" /></div>
          <p className="mt-1 font-mono text-2xl font-black">{stats.pendingRequests}</p>
          <Link href="/admin/app-requests" className="text-[11px] font-semibold text-indigo-500 hover:underline">Review Queue →</Link>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500"><span>Broadcasts / Flags</span><div className="flex gap-1"><Megaphone className="h-4 w-4 text-amber-500" /><Flag className="h-4 w-4 text-emerald-500" /></div></div>
          <p className="mt-1 font-mono text-2xl font-black">{stats.activeBroadcasts} / {stats.activeFlags}</p>
          <p className="text-[11px] text-slate-400">Active banners · Prod flags</p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-3 text-sm font-bold">All 6 Admin Control Groups (22 Modules)</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ADMIN_NAV_GROUPS.map((group) => (
            <div key={group.title} className="rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">{group.title}</p>
              <div className="flex flex-wrap gap-1.5">
                {group.items.map(({ href, label }) => (
                  <Link
                    key={href}
                    href={href}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold hover:border-indigo-500 hover:text-indigo-600 dark:border-slate-800 dark:bg-slate-900 dark:hover:text-indigo-300"
                  >
                    {label}
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
            <h2 className="text-sm font-bold">Recent Executions ({logs.length})</h2>
            <Link href="/admin/logs" className="text-[11px] font-semibold text-indigo-500 hover:underline flex items-center gap-1">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> View All Logs
            </Link>
          </div>
          <table className="w-full min-w-[480px] text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
              <tr><th className="px-4 py-2.5">Scenario</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5">Time</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {logs.map((l, i) => {
                const status = strField(l, 'status', 'unknown').toLowerCase();
                return (
                  <tr key={strField(l, 'id', String(i))}>
                    <td className="px-4 py-2.5 font-semibold">{strField(l, 'workflow_name', '—')}</td>
                    <td className="px-4 py-2.5">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${status === 'success' ? 'bg-emerald-500/15 text-emerald-600' : status === 'failed' ? 'bg-rose-500/15 text-rose-500' : 'bg-slate-500/15 text-slate-500'}`}>
                        {status}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap text-[11px] text-slate-400">{fmtDateSafe(l.created_at)}</td>
                  </tr>
                );
              })}
              {logs.length === 0 && <tr><td colSpan={3} className="px-4 py-8 text-center text-slate-400">No execution logs yet.</td></tr>}
            </tbody>
          </table>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
            <h2 className="text-sm font-bold">Recent Transactions ({transactions.length})</h2>
            <Link href="/admin/transactions" className="text-[11px] font-semibold text-indigo-500 hover:underline flex items-center gap-1">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-500" /> View Invoices
            </Link>
          </div>
          <table className="w-full min-w-[480px] text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
              <tr><th className="px-4 py-2.5">User / Item</th><th className="px-4 py-2.5">Amount</th><th className="px-4 py-2.5">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {transactions.map((t, i) => {
                const status = strField(t, 'status', 'pending').toLowerCase();
                return (
                  <tr key={strField(t, 'id', String(i))}>
                    <td className="px-4 py-2.5">
                      <p className="font-semibold">{strField(t, 'plan_or_addon', strField(t, 'planOrAddon', '—'))}</p>
                      <p className="text-[10px] text-slate-400">{strField(t, 'user_email', strField(t, 'userEmail', strField(t, 'user_id', '—')))}</p>
                    </td>
                    <td className="px-4 py-2.5 font-mono font-bold">₹{Number(t.amount_inr ?? t.amountInr ?? 0).toLocaleString('en-IN')}</td>
                    <td className="px-4 py-2.5">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${status === 'paid' ? 'bg-emerald-500/15 text-emerald-600' : status === 'pending' ? 'bg-amber-500/15 text-amber-600' : 'bg-rose-500/15 text-rose-500'}`}>
                        {status}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {transactions.length === 0 && <tr><td colSpan={3} className="px-4 py-8 text-center text-slate-400">No transactions yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
