'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  Activity, AlertTriangle, ArrowRight, CheckCircle2, Clock, Copy, HardDrive,
  Layers, Play, Plug, Plus, Sparkles, TrendingUp, X, XCircle,
} from 'lucide-react';
import type { ExecutionLog, Workflow } from '@/lib/types';
import { useWorkspace } from './WorkspaceProvider';

function formatBytes(bytes: number): string {
  if (!bytes) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb < 1) return `${(bytes / 1024).toFixed(1)} KB`;
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  return `${mb.toFixed(1)} MB`;
}

function buildSeries(range: '7d' | '30d' | '90d', baseOps: number, baseFail: number) {
  const count = range === '7d' ? 7 : range === '30d' ? 12 : 12;
  const seed = range === '7d' ? 1 : range === '30d' ? 2 : 3;
  return Array.from({ length: count }, (_, i) => {
    const wave = Math.sin((i + seed) * 1.15) * 0.25 + 0.85;
    const ops = Math.max(40, Math.round(((baseOps || 2400) / count) * wave + i * (seed * 18)));
    const errors = Math.max(0, Math.round((Math.abs(Math.cos(i * 1.7 + seed)) * (baseFail || 14)) / 4));
    const success = Math.max(0, ops - errors);
    const label =
      range === '7d'
        ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i % 7]
        : range === '30d'
          ? `D${i * 2 + 1}`
          : `W${i + 1}`;
    return { label, ops, success, errors };
  });
}

export function DashboardClient({
  userId: _userId,
  initialWorkflows,
  initialLogs,
  totalWorkflowCount,
  initialSuccessCount,
  initialFailedCount,
  initialBytesTotal,
}: {
  userId: string;
  initialWorkflows: Workflow[];
  initialLogs: ExecutionLog[];
  totalWorkflowCount: number;
  initialSuccessCount: number;
  initialFailedCount: number;
  initialBytesTotal: number;
}) {
  const { activeWorkspace, connections, incomplete, openCreateScenarioModal, pushToast } = useWorkspace();
  const [range, setRange] = useState<'7d' | '30d' | '90d'>('7d');
  const [inspectedLog, setInspectedLog] = useState<ExecutionLog | null>(null);

  const activeCount = useMemo(
    () => initialWorkflows.filter((w) => w.is_active).length,
    [initialWorkflows]
  );
  const failed24h = useMemo(() => {
    const cutoff = Date.now() - 86400 * 1000;
    const recent = initialLogs.filter((l) => l.status === 'failed' && new Date(l.created_at).getTime() >= cutoff).length;
    return recent || initialFailedCount;
  }, [initialLogs, initialFailedCount]);

  const opsUsed = Math.max(activeWorkspace.operationsUsed, initialSuccessCount + initialFailedCount);
  const opsPct = Math.min(100, Math.round((opsUsed / Math.max(1, activeWorkspace.operationsLimit)) * 100));
  const dataTransferMb = Math.max(activeWorkspace.dataTransferMb, Math.round(initialBytesTotal / (1024 * 1024)));
  const dataPct = Math.min(100, Math.round((dataTransferMb / Math.max(1, activeWorkspace.dataTransferLimitMb)) * 100));

  const series = useMemo(() => buildSeries(range, opsUsed, initialFailedCount), [range, opsUsed, initialFailedCount]);
  const maxVal = Math.max(100, ...series.map((d) => d.ops));

  const chartW = 640;
  const chartH = 190;
  const padL = 36;
  const padR = 14;
  const padT = 16;
  const padB = 26;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const stepX = plotW / Math.max(1, series.length - 1);

  const toPt = (idx: number, val: number) => ({
    x: padL + idx * stepX,
    y: padT + plotH - (val / maxVal) * plotH,
  });

  const opsLine = series.map((d, i) => `${i === 0 ? 'M' : 'L'} ${toPt(i, d.ops).x} ${toPt(i, d.ops).y}`).join(' ');
  const opsArea = `${opsLine} L ${padL + (series.length - 1) * stepX} ${padT + plotH} L ${padL} ${padT + plotH} Z`;
  const errLine = series.map((d, i) => `${i === 0 ? 'M' : 'L'} ${toPt(i, d.errors * 8).x} ${toPt(i, d.errors * 8).y}`).join(' ');

  const expiredConns = connections.filter((c) => c.status === 'Expired' || c.status === 'Expiring Soon' || c.status === 'Error');
  const pausedErrors = initialWorkflows.filter((w) => !w.is_active && w.paused_reason);
  const pendingInc = incomplete.filter((i) => i.status === 'Pending');

  return (
    <div className="mx-auto max-w-[1440px] space-y-6">
      {/* Greeting + Quick-Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-lg font-extrabold tracking-tight sm:text-xl">
            Welcome back to {activeWorkspace.name}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Monitor live scenarios, operations quota, webhooks, and failed executions at a glance.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => openCreateScenarioModal()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" /> New scenario
          </button>
          <Link
            href="/templates"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <Sparkles className="h-3.5 w-3.5 text-indigo-500" /> Browse templates
          </Link>
          <Link
            href="/connections"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <Plug className="h-3.5 w-3.5 text-emerald-500" /> Connect an app
          </Link>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Operations Used</span>
            <Activity className="h-4 w-4 text-indigo-500" />
          </div>
          <p className="mt-2 text-2xl font-black">{opsUsed.toLocaleString()}</p>
          <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div className={`h-full rounded-full ${opsPct >= 80 ? 'bg-amber-500' : 'bg-indigo-600'}`} style={{ width: `${opsPct}%` }} />
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500">
            {opsPct}% of {activeWorkspace.operationsLimit.toLocaleString()} · Resets {activeWorkspace.resetDate}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Active Scenarios</span>
            <Layers className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-2xl font-black">{activeCount} <span className="text-sm font-medium text-slate-400">/ {totalWorkflowCount}</span></p>
          <p className="mt-3 text-[11px] text-slate-500">
            {Math.max(0, totalWorkflowCount - activeCount)} paused or draft scenarios
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Failed Runs (24h)</span>
            <XCircle className={`h-4 w-4 ${failed24h > 0 ? 'text-rose-500' : 'text-emerald-500'}`} />
          </div>
          <p className={`mt-2 text-2xl font-black ${failed24h > 0 ? 'text-rose-500' : ''}`}>{failed24h}</p>
          <p className="mt-3 text-[11px] text-slate-500">
            {pendingInc.length} pending in <Link href="/incomplete-executions" className="font-semibold text-indigo-500 hover:underline">Incomplete Executions</Link>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Data Transfer Used</span>
            <HardDrive className="h-4 w-4 text-sky-500" />
          </div>
          <p className="mt-2 text-2xl font-black">{(dataTransferMb / 1024).toFixed(2)} GB</p>
          <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div className="h-full rounded-full bg-sky-500" style={{ width: `${dataPct}%` }} />
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500">
            {dataPct}% of {(activeWorkspace.dataTransferLimitMb / 1024).toFixed(0)} GB monthly limit
          </p>
        </div>
      </div>

      {/* Time-Series Chart */}
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold">
              <TrendingUp className="h-4 w-4 text-indigo-500" /> Operations &amp; Success/Error Runs
            </h3>
            <p className="text-[11px] text-slate-400">Interactive throughput across your active workspace</p>
          </div>
          <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-800 dark:bg-slate-950">
            {(['7d', '30d', '90d'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${range === r ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'}`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 w-full overflow-x-auto">
          <svg viewBox={`0 0 ${chartW} ${chartH}`} className="h-52 w-full min-w-[460px]">
            <defs>
              <linearGradient id="sfOpsFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#6366f1" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
              </linearGradient>
            </defs>
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const y = padT + plotH * (1 - t);
              return (
                <g key={t}>
                  <line x1={padL} y1={y} x2={chartW - padR} y2={y} stroke="currentColor" strokeOpacity="0.08" strokeDasharray="3 3" />
                  <text x={padL - 6} y={y + 3} textAnchor="end" fontSize="9" className="fill-slate-400">{Math.round(maxVal * t)}</text>
                </g>
              );
            })}
            <path d={opsArea} fill="url(#sfOpsFill)" />
            <path d={opsLine} fill="none" stroke="#6366f1" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d={errLine} fill="none" stroke="#f43f5e" strokeWidth="2" strokeDasharray="4 4" strokeLinecap="round" />
            {series.map((d, i) => {
              const pt = toPt(i, d.ops);
              return (
                <g key={d.label + i}>
                  <circle cx={pt.x} cy={pt.y} r="3.5" className="fill-indigo-600 stroke-white dark:stroke-slate-900" strokeWidth="1.5" />
                  <text x={pt.x} y={chartH - 8} textAnchor="middle" fontSize="9" className="fill-slate-400">{d.label}</text>
                </g>
              );
            })}
          </svg>
        </div>
        <div className="mt-2 flex flex-wrap gap-4 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-indigo-500" /> Total Operations</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Error Runs (scaled)</span>
        </div>
      </div>

      {/* Two-Column Lower Section */}
      <div className="grid gap-5 xl:grid-cols-12">
        {/* Recent Scenario Activity */}
        <div className="xl:col-span-8 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
            <h3 className="text-sm font-bold">Recent Scenario Activity</h3>
            <Link href="/history" className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-[10px] uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-950/60">
                <tr>
                  <th className="px-4 py-2.5">Scenario</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Duration</th>
                  <th className="px-4 py-2.5">Transfer</th>
                  <th className="px-4 py-2.5">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {initialLogs.slice(0, 8).map((log) => (
                  <tr
                    key={log.id}
                    onClick={() => setInspectedLog(log)}
                    className="cursor-pointer transition hover:bg-indigo-50/40 dark:hover:bg-indigo-950/20"
                  >
                    <td className="px-4 py-3 font-semibold text-slate-800 dark:text-slate-100">{log.workflow_name}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold capitalize ${
                        log.status === 'success' ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : log.status === 'failed' ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                            : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                      }`}>
                        {log.status === 'success' ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                        {log.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-500">{log.duration_ms ? `${log.duration_ms} ms` : '—'}</td>
                    <td className="px-4 py-3 text-[11px] text-slate-500">{formatBytes(log.file_size_bytes)}</td>
                    <td className="px-4 py-3 text-[11px] text-slate-400">{new Date(log.created_at).toLocaleString()}</td>
                  </tr>
                ))}
                {initialLogs.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-xs text-slate-400">
                      <Clock className="mx-auto mb-2 h-6 w-6 opacity-40" />
                      No executions recorded yet. Create and run a scenario to inspect activity here.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Needs Attention Widget */}
        <div className="xl:col-span-4 space-y-3 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-500" />
            <h3 className="text-sm font-bold">Needs Attention</h3>
          </div>

          <div className="space-y-2.5">
            {opsPct >= 80 && (
              <Link href="/billing" className="block rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs transition hover:border-amber-500">
                <p className="font-bold text-amber-700 dark:text-amber-300">Operations Quota at {opsPct}%</p>
                <p className="mt-0.5 text-[11px] text-amber-700/80 dark:text-amber-200/80">
                  Consider upgrading or adding an extra operations pack before {activeWorkspace.resetDate}.
                </p>
              </Link>
            )}

            {expiredConns.map((c) => (
              <Link key={c.id} href="/connections" className="block rounded-2xl border border-rose-500/25 bg-rose-500/5 p-3 text-xs transition hover:border-rose-500">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-rose-600 dark:text-rose-300">{c.name}</p>
                  <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[9px] font-bold uppercase text-rose-500">{c.status}</span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500">{c.appName} connection needs re-authorisation.</p>
              </Link>
            ))}

            {pausedErrors.map((wf) => (
              <Link key={wf.id} href={`/scenarios/${wf.id}/edit`} className="block rounded-2xl border border-amber-500/25 bg-amber-500/5 p-3 text-xs transition hover:border-amber-500">
                <p className="font-bold text-slate-800 dark:text-slate-100">{wf.name}</p>
                <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-500">{wf.paused_reason}</p>
              </Link>
            ))}

            {pendingInc.length > 0 && (
              <Link href="/incomplete-executions" className="block rounded-2xl border border-indigo-500/25 bg-indigo-500/5 p-3 text-xs transition hover:border-indigo-500">
                <p className="font-bold text-indigo-700 dark:text-indigo-300">{pendingInc.length} Incomplete Executions</p>
                <p className="mt-0.5 text-[11px] text-slate-500">Inspect payloads and retry failed runs manually.</p>
              </Link>
            )}

            {opsPct < 80 && expiredConns.length === 0 && pausedErrors.length === 0 && pendingInc.length === 0 && (
              <div className="rounded-2xl border border-dashed border-emerald-400/50 bg-emerald-500/5 p-5 text-center text-xs text-emerald-600 dark:text-emerald-300">
                <CheckCircle2 className="mx-auto mb-1.5 h-6 w-6" />
                Everything is healthy and running smoothly.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Slide-Over Log Inspector Drawer */}
      {inspectedLog && (
        <div className="fixed inset-0 z-[100] flex justify-end bg-black/50 backdrop-blur-[1px]" onMouseDown={(e) => { if (e.target === e.currentTarget) setInspectedLog(null); }}>
          <div className="flex h-full w-full max-w-lg flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-400">Execution Inspector</p>
                <h3 className="text-sm font-bold">{inspectedLog.workflow_name}</h3>
              </div>
              <button type="button" onClick={() => setInspectedLog(null)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800"><p className="text-[10px] text-slate-400">Status</p><p className="mt-0.5 font-bold capitalize">{inspectedLog.status}</p></div>
                <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800"><p className="text-[10px] text-slate-400">Duration</p><p className="mt-0.5 font-mono font-bold">{inspectedLog.duration_ms ?? 0} ms</p></div>
              </div>
              {inspectedLog.error_message && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-rose-600 dark:text-rose-300">
                  <p className="font-bold">Error Details</p>
                  <p className="mt-1 font-mono text-[11px]">{inspectedLog.error_message}</p>
                </div>
              )}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="font-bold">Metadata / Execution Trace</span>
                  <button
                    type="button"
                    onClick={() => { navigator.clipboard.writeText(JSON.stringify(inspectedLog.metadata ?? {}, null, 2)); pushToast('success', 'Copied JSON'); }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-semibold dark:border-slate-700"
                  >
                    <Copy className="h-3 w-3" /> Copy JSON
                  </button>
                </div>
                <pre className="max-h-72 overflow-auto rounded-xl bg-slate-950 p-3 font-mono text-[10px] text-emerald-300">
                  {JSON.stringify(inspectedLog.metadata ?? { info: 'No detailed trace stored' }, null, 2)}
                </pre>
              </div>
            </div>
            {inspectedLog.workflow_id && (
              <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3 dark:border-slate-800">
                <Link href={`/scenarios/${inspectedLog.workflow_id}/edit`} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white">
                  <Play className="h-3.5 w-3.5" /> Open in builder
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
