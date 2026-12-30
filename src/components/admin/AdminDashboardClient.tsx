'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  Activity, AlertTriangle, ArrowRight, Blocks, CheckCircle2, CreditCard,
  Layers, PauseCircle, RefreshCw, ShieldAlert, TrendingUp, Users, XCircle,
} from 'lucide-react';
import { useAdmin } from './AdminProvider';

interface ServerStats {
  users: number;
  maxUsers: number | null;
  workflows: number;
  activeWorkflows: number;
  pausedWorkflows: number;
  autoPausedWorkflows: number;
  modules: number;
  logs: number;
}

function buildTrend(range: '7d' | '30d' | '90d', baseOps: number) {
  const n = range === '7d' ? 7 : 12;
  const seed = range === '7d' ? 1 : range === '30d' ? 2 : 3;
  const labels7 = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  return Array.from({ length: n }, (_, i) => {
    const wave = Math.sin((i + seed) * 1.1) * 0.25 + 0.9;
    const ops = Math.max(80, Math.round((Math.max(baseOps, 1200) / n) * wave + i * seed * 14));
    const fails = Math.max(1, Math.round(ops * (0.015 + Math.abs(Math.cos(i + seed)) * 0.025)));
    const label = range === '7d' ? labels7[i % 7] : range === '30d' ? `D${i * 2 + 1}` : `W${i + 1}`;
    return { label, ops, fails };
  });
}

export function AdminDashboardClient({ initial }: { initial: ServerStats }) {
  const { health, refreshHealth, plans, connectors, tickets, globalCronPaused, maintenanceMode } = useAdmin();
  const [range, setRange] = useState<'7d' | '30d' | '90d'>('7d');
  const [refreshing, setRefreshing] = useState(false);

  const users = health?.metrics.users ?? initial.users;
  const workflows = health?.metrics.workflows ?? initial.workflows;
  const activeWf = health?.metrics.activeWorkflows ?? initial.activeWorkflows;
  const pausedWf = health?.metrics.pausedWorkflows ?? initial.pausedWorkflows;
  const autoPausedWf = health?.metrics.autoPausedWorkflows ?? initial.autoPausedWorkflows;
  const modules = health?.metrics.modules ?? initial.modules;
  const logs = health?.metrics.logs ?? initial.logs;
  const runs24h = health?.metrics.runs24h ?? 0;
  const errorRate = health?.metrics.errorRate24h ?? 0;
  const subreqWarnings = health?.metrics.subrequestWarnings ?? 0;

  const mrrInr = useMemo(
    () => plans.reduce((sum, p) => sum + p.priceMonthlyInr * p.subscribers, 0),
    [plans]
  );

  const trend = useMemo(() => buildTrend(range, Math.max(logs * 3, runs24h * 7, 1600)), [range, logs, runs24h]);
  const maxOps = Math.max(100, ...trend.map((d) => d.ops));
  const chartW = 640; const chartH = 185; const padL = 38; const padR = 14; const padT = 14; const padB = 26;
  const plotW = chartW - padL - padR; const plotH = chartH - padT - padB;
  const stepX = plotW / Math.max(1, trend.length - 1);
  const pt = (i: number, v: number) => ({ x: padL + i * stepX, y: padT + plotH - (v / maxOps) * plotH });
  const opsPath = trend.map((d, i) => `${i === 0 ? 'M' : 'L'} ${pt(i, d.ops).x} ${pt(i, d.ops).y}`).join(' ');
  const opsArea = `${opsPath} L ${padL + (trend.length - 1) * stepX} ${padT + plotH} L ${padL} ${padT + plotH} Z`;
  const failPath = trend.map((d, i) => `${i === 0 ? 'M' : 'L'} ${pt(i, d.fails * 10).x} ${pt(i, d.fails * 10).y}`).join(' ');

  const topFailing = useMemo(
    () => [...connectors].sort((a, b) => b.errorRate24h - a.errorRate24h).slice(0, 5),
    [connectors]
  );

  const missingSecrets = (health?.secrets ?? []).filter((s) => s.required && !s.loaded);
  const openTickets = tickets.filter((t) => t.status !== 'Resolved').length;

  async function doRefresh() {
    setRefreshing(true);
    await refreshHealth();
    setRefreshing(false);
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black tracking-tight">Super Admin System Overview</h2>
          <p className="text-xs text-slate-500">Platform-wide users, workflows, MRR snapshot, Cloudflare Worker health &amp; alerts.</p>
        </div>
        <button
          type="button"
          onClick={() => void doRefresh()}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold hover:border-amber-500 dark:border-slate-800 dark:bg-slate-900"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} /> Refresh Live Metrics
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-6">
        <Link href="/admin/users" className="rounded-2xl border border-slate-200 bg-white p-4 hover:border-amber-500 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400"><span>Registered Users</span><Users className="h-4 w-4 text-indigo-500" /></div>
          <p className="mt-1.5 text-2xl font-black">{users} <span className="text-xs font-normal text-slate-400">/ {initial.maxUsers ?? '∞'}</span></p>
        </Link>
        <Link href="/admin/workflows" className="rounded-2xl border border-slate-200 bg-white p-4 hover:border-amber-500 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400"><span>Active / Paused</span><Layers className="h-4 w-4 text-emerald-500" /></div>
          <p className="mt-1.5 text-2xl font-black">{activeWf} <span className="text-xs font-normal text-slate-400">/ {pausedWf}</span></p>
          <p className="mt-0.5 text-[10px] text-amber-600 dark:text-amber-400">{autoPausedWf} auto-paused · {workflows} total</p>
        </Link>
        <Link href="/admin/logs" className="rounded-2xl border border-slate-200 bg-white p-4 hover:border-amber-500 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400"><span>Execution Logs</span><Activity className="h-4 w-4 text-sky-500" /></div>
          <p className="mt-1.5 text-2xl font-black">{logs}</p>
          <p className="mt-0.5 text-[10px] text-slate-400">{runs24h} runs in last 24h</p>
        </Link>
        <Link href="/admin/health" className="rounded-2xl border border-slate-200 bg-white p-4 hover:border-amber-500 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400"><span>Error Rate (24h)</span><XCircle className={`h-4 w-4 ${errorRate > 5 ? 'text-rose-500' : 'text-emerald-500'}`} /></div>
          <p className={`mt-1.5 text-2xl font-black ${errorRate > 5 ? 'text-rose-500' : ''}`}>{errorRate}%</p>
          <p className="mt-0.5 text-[10px] text-slate-400">{subreqWarnings} subrequest warnings</p>
        </Link>
        <Link href="/admin/modules" className="rounded-2xl border border-slate-200 bg-white p-4 hover:border-amber-500 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400"><span>Modules (JSON)</span><Blocks className="h-4 w-4 text-violet-500" /></div>
          <p className="mt-1.5 text-2xl font-black">{modules}</p>
          <p className="mt-0.5 text-[10px] text-slate-400">Registry connectors</p>
        </Link>
        <Link href="/admin/plans" className="rounded-2xl border border-slate-200 bg-white p-4 hover:border-amber-500 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400"><span>MRR Snapshot</span><CreditCard className="h-4 w-4 text-amber-500" /></div>
          <p className="mt-1.5 text-2xl font-black">₹{mrrInr.toLocaleString('en-IN')}</p>
          <p className="mt-0.5 text-[10px] text-slate-400">{openTickets} open support tickets</p>
        </Link>
      </div>

      {/* Charts Row */}
      <div className="grid gap-5 xl:grid-cols-12">
        <div className="xl:col-span-8 rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-bold"><TrendingUp className="h-4 w-4 text-amber-500" /> Operations &amp; Failure Trend</h3>
              <p className="text-[11px] text-slate-400">Global throughput vs. scaled error spikes</p>
            </div>
            <div className="flex gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-800 dark:bg-slate-950">
              {(['7d', '30d', '90d'] as const).map((r) => (
                <button key={r} type="button" onClick={() => setRange(r)} className={`rounded-lg px-3 py-1 text-xs font-semibold ${range === r ? 'bg-amber-500 text-slate-950' : 'text-slate-500'}`}>{r}</button>
              ))}
            </div>
          </div>
          <div className="mt-4 overflow-x-auto">
            <svg viewBox={`0 0 ${chartW} ${chartH}`} className="h-48 w-full min-w-[440px]">
              <defs>
                <linearGradient id="admOpsGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.3" />
                  <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
                </linearGradient>
              </defs>
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const y = padT + plotH * (1 - t);
                return (
                  <g key={t}>
                    <line x1={padL} y1={y} x2={chartW - padR} y2={y} stroke="currentColor" strokeOpacity="0.08" strokeDasharray="3 3" />
                    <text x={padL - 6} y={y + 3} textAnchor="end" fontSize="9" className="fill-slate-400">{Math.round(maxOps * t)}</text>
                  </g>
                );
              })}
              <path d={opsArea} fill="url(#admOpsGrad)" />
              <path d={opsPath} fill="none" stroke="#f59e0b" strokeWidth="2.5" strokeLinecap="round" />
              <path d={failPath} fill="none" stroke="#f43f5e" strokeWidth="2" strokeDasharray="4 4" strokeLinecap="round" />
              {trend.map((d, i) => (
                <text key={d.label + i} x={pt(i, 0).x} y={chartH - 8} textAnchor="middle" fontSize="9" className="fill-slate-400">{d.label}</text>
              ))}
            </svg>
          </div>
        </div>

        <div className="xl:col-span-4 rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-bold">Top Failing Apps / Modules (24h)</h3>
          <p className="text-[11px] text-slate-400">Error rate diagnostic snapshot</p>
          <div className="mt-4 space-y-3">
            {topFailing.map((c) => (
              <div key={c.slug} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="truncate font-semibold">{c.name}</span>
                  <span className={`font-mono font-bold ${c.errorRate24h >= 3 ? 'text-rose-500' : 'text-amber-500'}`}>{c.errorRate24h}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div className={`h-full rounded-full ${c.errorRate24h >= 3 ? 'bg-rose-500' : 'bg-amber-500'}`} style={{ width: `${Math.min(100, c.errorRate24h * 18)}%` }} />
                </div>
              </div>
            ))}
          </div>
          <Link href="/admin/health" className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-amber-600 hover:underline dark:text-amber-400">
            Open Connector Diagnostics <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Critical Alerts + Worker Summary */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-3 rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="flex items-center gap-2 text-sm font-bold"><AlertTriangle className="h-4 w-4 text-rose-500" /> Recent Critical Alerts</h3>
          <div className="space-y-2 text-xs">
            {missingSecrets.map((s) => (
              <Link key={s.key} href="/admin/health" className="block rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-rose-700 dark:text-rose-300">
                <p className="font-bold">Missing Runtime Secret: {s.key}</p>
                <p className="text-[11px] opacity-85">{s.note}</p>
              </Link>
            ))}
            {autoPausedWf > 0 && (
              <Link href="/admin/workflows" className="block rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-amber-800 dark:text-amber-300">
                <p className="font-bold">{autoPausedWf} Auto-Paused Scenario(s)</p>
                <p className="text-[11px] opacity-85">Stopped automatically after consecutive failures. Inspect owner logs.</p>
              </Link>
            )}
            {subreqWarnings > 0 && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-3">
                <p className="font-bold text-rose-600 dark:text-rose-400">Cloudflare Subrequest Warnings: {subreqWarnings}</p>
                <p className="text-[11px] text-slate-500">Review high-loop or webhook-burst scenarios in Global Execution Logs.</p>
              </div>
            )}
            {missingSecrets.length === 0 && autoPausedWf === 0 && subreqWarnings === 0 && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4" /> No critical platform alerts right now.
              </div>
            )}
          </div>
        </div>

        <div className="space-y-3 rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="flex items-center gap-2 text-sm font-bold"><ShieldAlert className="h-4 w-4 text-sky-500" /> Worker / Queue Summary</h3>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <p className="text-[10px] text-slate-400">Webhook Listener</p>
              <p className="mt-0.5 font-bold text-emerald-500">{health?.runtime.webhookListenerStatus ?? 'Operational'}</p>
            </div>
            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <p className="text-[10px] text-slate-400">Firestore Latency</p>
              <p className="mt-0.5 font-mono font-bold">{health?.firestore.latencyMs ?? 0} ms</p>
            </div>
            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <p className="text-[10px] text-slate-400">Global Cron Scheduler</p>
              <p className={`mt-0.5 font-bold inline-flex items-center gap-1 ${globalCronPaused ? 'text-amber-500' : 'text-emerald-500'}`}>
                {globalCronPaused && <PauseCircle className="h-3.5 w-3.5" />}
                {globalCronPaused ? 'PAUSED' : `Active (${health?.runtime.cronSchedulerLagSec ?? 1}s lag)`}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <p className="text-[10px] text-slate-400">Maintenance Mode</p>
              <p className={`mt-0.5 font-bold ${maintenanceMode ? 'text-amber-500' : 'text-slate-600 dark:text-slate-300'}`}>{maintenanceMode ? 'ENABLED' : 'OFF'}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Preserved Quick Access Cards */}
      <div className="grid gap-3 md:grid-cols-3">
        {[
          { title: 'General Settings & Favicon', desc: 'Site name, Favicon URL + live preview, Logo & Maintenance mode.', href: '/admin/general' },
          { title: 'Users & Registration Limits', desc: 'Max user cap, block/unblock, promote admin, impersonate & workflow limits.', href: '/admin/users' },
          { title: 'System & Security', desc: 'Invite code, allowed email domains, max MB & global email.', href: '/admin/settings' },
        ].map((q) => (
          <Link key={q.href} href={q.href} className="rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-indigo-500 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-bold">{q.title}</h3>
            <p className="mt-1 text-xs text-slate-500">{q.desc}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
