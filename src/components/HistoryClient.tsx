'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { CheckCircle2, Clock, Copy, Eye, Play, RefreshCw, Search, X, XCircle } from 'lucide-react';
import type { ExecutionLog, StepTraceEntry } from '@/lib/types';
import { CustomSelect } from './CustomSelect';
import { useWorkspace } from './WorkspaceProvider';

function formatBytes(bytes: number): string {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function HistoryClient({ initialLogs }: { initialLogs: ExecutionLog[] }) {
  const { pushToast } = useWorkspace();
  const [logs, setLogs] = useState<ExecutionLog[]>(initialLogs);
  const [searchId, setSearchId] = useState('');
  const [status, setStatus] = useState('all');
  const [scenarioFilter, setScenarioFilter] = useState('all');
  const [dateRange, setDateRange] = useState('all');
  const [minDuration, setMinDuration] = useState('');
  const [inspected, setInspected] = useState<ExecutionLog | null>(null);
  const [retrying, setRetrying] = useState<string | null>(null);

  const scenarioOptions = useMemo(() => {
    const names = Array.from(new Set(logs.map((l) => l.workflow_name))).sort();
    return [{ value: 'all', label: 'All Scenarios' }, ...names.map((n) => ({ value: n, label: n }))];
  }, [logs]);

  const filtered = useMemo(() => {
    const q = searchId.trim().toLowerCase();
    const minMs = Number(minDuration || 0);
    const now = Date.now();
    return logs.filter((l) => {
      if (status !== 'all' && l.status !== status) return false;
      if (scenarioFilter !== 'all' && l.workflow_name !== scenarioFilter) return false;
      if (minMs > 0 && (l.duration_ms || 0) < minMs) return false;
      if (dateRange !== 'all') {
        const ts = new Date(l.created_at).getTime();
        const days = dateRange === '24h' ? 1 : dateRange === '7d' ? 7 : 30;
        if (ts > 0 && now - ts > days * 86400 * 1000) return false;
      }
      if (q && !l.id.toLowerCase().includes(q) && !l.workflow_name.toLowerCase().includes(q) && !(l.error_message || '').toLowerCase().includes(q)) return false;
      return true;
    });
  }, [logs, searchId, status, scenarioFilter, dateRange, minDuration]);

  async function retryExecution(log: ExecutionLog) {
    if (!log.workflow_id) { pushToast('warning', 'Scenario link unavailable for retry'); return; }
    setRetrying(log.id);
    const res = await fetch(`/api/workflows/${log.workflow_id}/test`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ use_existing: true }),
    });
    setRetrying(null);
    if (res.ok) pushToast('success', 'Retry Succeeded', log.workflow_name);
    else pushToast('error', 'Retry Failed', 'Check builder for updated credentials or payload.');
  }

  const traceEntries = (inspected?.metadata?.trace ?? []) as StepTraceEntry[];

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="grid gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative sm:col-span-3">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input value={searchId} onChange={(e) => setSearchId(e.target.value)} placeholder="Search Execution ID or error..." className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950" />
        </div>
        <div className="sm:col-span-3">
          <CustomSelect compact value={scenarioFilter} onChange={setScenarioFilter} options={scenarioOptions} searchable={scenarioOptions.length > 5} />
        </div>
        <div className="sm:col-span-2">
          <CustomSelect compact value={status} onChange={setStatus} options={[
            { value: 'all', label: 'All Status' },
            { value: 'success', label: 'Success' },
            { value: 'warning', label: 'Warning' },
            { value: 'failed', label: 'Error / Failed' },
            { value: 'skipped', label: 'Skipped' },
            { value: 'running', label: 'Running' },
          ]} />
        </div>
        <div className="sm:col-span-2">
          <CustomSelect compact value={dateRange} onChange={setDateRange} options={[
            { value: 'all', label: 'Any Time' },
            { value: '24h', label: 'Last 24 hours' },
            { value: '7d', label: 'Last 7 days' },
            { value: '30d', label: 'Last 30 days' },
          ]} />
        </div>
        <div className="sm:col-span-2">
          <input type="number" min={0} value={minDuration} onChange={(e) => setMinDuration(e.target.value)} placeholder="Min ms (e.g. 500)" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950" />
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full min-w-[820px] text-left text-xs">
          <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-950">
            <tr>
              <th className="px-4 py-3">Timestamp</th>
              <th className="px-4 py-3">Scenario</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Duration</th>
              <th className="px-4 py-3">Operations</th>
              <th className="px-4 py-3">Transfer</th>
              <th className="px-4 py-3">Execution ID</th>
              <th className="px-4 py-3">Inspect</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((log) => (
              <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                <td className="px-4 py-3 whitespace-nowrap text-[11px] text-slate-500">{new Date(log.created_at).toLocaleString()}</td>
                <td className="px-4 py-3 font-semibold">{log.workflow_name}</td>
                <td className="px-4 py-3">
                  <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold capitalize ${
                    log.status === 'success' ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : log.status === 'failed' ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                        : log.status === 'running' ? 'bg-sky-500/15 text-sky-500'
                          : 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                  }`}>
                    {log.status === 'success' ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                    {log.status}
                  </span>
                </td>
                <td className="px-4 py-3 font-mono text-[11px]">{log.duration_ms ? `${log.duration_ms} ms` : '—'}</td>
                <td className="px-4 py-3 font-mono text-[11px]">{Number(log.metadata?.steps_run || 1)}</td>
                <td className="px-4 py-3 text-[11px]">{formatBytes(log.file_size_bytes)}</td>
                <td className="px-4 py-3 font-mono text-[10px] text-slate-400">{log.id.slice(0, 12)}</td>
                <td className="px-4 py-3">
                  <button type="button" onClick={() => setInspected(log)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold hover:border-indigo-500 dark:border-slate-700">
                    <Eye className="h-3 w-3" /> Inspect
                  </button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={8} className="px-4 py-12 text-center text-slate-400"><Clock className="mx-auto mb-2 h-8 w-8 opacity-40" />No executions match your filters.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Refresh notice button */}
      <div className="flex justify-end">
        <button type="button" onClick={() => setLogs((prev) => [...prev])} className="hidden" aria-hidden />
      </div>

      {/* Slide-Over Log Inspector Drawer */}
      {inspected && (
        <div className="fixed inset-0 z-[105] flex justify-end bg-black/50 backdrop-blur-[1px]" onMouseDown={(e) => { if (e.target === e.currentTarget) setInspected(null); }}>
          <div className="flex h-full w-full max-w-xl flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase text-slate-400">Execution ID: {inspected.id}</p>
                <h3 className="truncate text-sm font-bold">{inspected.workflow_name}</h3>
              </div>
              <button type="button" onClick={() => setInspected(null)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"><X className="h-4 w-4" /></button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800"><p className="text-[10px] text-slate-400">Status</p><p className="mt-0.5 font-bold capitalize">{inspected.status}</p></div>
                <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800"><p className="text-[10px] text-slate-400">Duration</p><p className="mt-0.5 font-mono font-bold">{inspected.duration_ms ?? 0} ms</p></div>
                <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800"><p className="text-[10px] text-slate-400">Transfer</p><p className="mt-0.5 font-bold">{formatBytes(inspected.file_size_bytes)}</p></div>
              </div>

              {inspected.error_message && (
                <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-rose-600 dark:text-rose-200">
                  <p className="font-bold">Error Stack / Message</p>
                  <pre className="mt-1.5 whitespace-pre-wrap font-mono text-[10px]">{inspected.error_message}</pre>
                </div>
              )}

              {traceEntries.length > 0 && (
                <div className="space-y-2">
                  <p className="font-bold">Step-by-Step Timeline</p>
                  {traceEntries.map((tr) => (
                    <div key={tr.step_id} className={`rounded-2xl border p-3 ${tr.status === 'failed' ? 'border-rose-500/40 bg-rose-500/5' : 'border-slate-200 dark:border-slate-800'}`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold">{tr.label}</span>
                        <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${tr.status === 'success' ? 'bg-emerald-500/15 text-emerald-600' : tr.status === 'failed' ? 'bg-rose-500/15 text-rose-500' : 'bg-slate-500/15 text-slate-400'}`}>{tr.status} · {tr.duration_ms}ms</span>
                      </div>
                      {tr.input && <details className="mt-2"><summary className="cursor-pointer text-[10px] font-semibold text-slate-500">Input Bundle</summary><pre className="mt-1 max-h-36 overflow-auto rounded-lg bg-slate-950 p-2 font-mono text-[9px] text-sky-300">{JSON.stringify(tr.input, null, 2)}</pre></details>}
                      {tr.output && <details open className="mt-2"><summary className="cursor-pointer text-[10px] font-semibold text-slate-500">Output Bundle</summary><pre className="mt-1 max-h-40 overflow-auto rounded-lg bg-slate-950 p-2 font-mono text-[9px] text-emerald-300">{JSON.stringify(tr.output, null, 2)}</pre></details>}
                      {tr.error && <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-rose-950/60 p-2 font-mono text-[9px] text-rose-200">{tr.error}</pre>}
                    </div>
                  ))}
                </div>
              )}

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="font-bold">Raw Log JSON</span>
                  <button type="button" onClick={() => { navigator.clipboard.writeText(JSON.stringify(inspected, null, 2)); pushToast('success', 'JSON Copied'); }} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-semibold dark:border-slate-700"><Copy className="h-3 w-3" /> Copy JSON</button>
                </div>
                <pre className="max-h-56 overflow-auto rounded-xl bg-slate-950 p-3 font-mono text-[10px] text-emerald-300">{JSON.stringify(inspected.metadata ?? {}, null, 2)}</pre>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 px-5 py-3 dark:border-slate-800">
              {inspected.workflow_id && (
                <>
                  <button type="button" disabled={retrying === inspected.id} onClick={() => void retryExecution(inspected)} className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-500/10 px-3.5 py-2 text-xs font-semibold text-indigo-600 dark:text-indigo-300">
                    <RefreshCw className={`h-3.5 w-3.5 ${retrying === inspected.id ? 'animate-spin' : ''}`} /> Retry
                  </button>
                  <Link href={`/scenarios/${inspected.workflow_id}/edit`} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white">
                    <Play className="h-3.5 w-3.5" /> Open in builder
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
