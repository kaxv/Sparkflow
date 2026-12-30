'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Copy, Eye, Search, ShieldCheck, Trash2, X } from 'lucide-react';
import { maskSecretString, maskSensitiveData } from '@/lib/admin-mask';
import type { ExecutionLog } from '@/lib/types';
import { AdminConfirmDialog } from './admin/AdminConfirmDialog';
import { useAdmin } from './admin/AdminProvider';
import { CustomSelect } from './CustomSelect';

export function AdminLogsClient({ initialLogs }: { initialLogs: ExecutionLog[] }) {
  const { hasPerm, recordAudit, pushToast } = useAdmin();
  const [logs, setLogs] = useState<ExecutionLog[]>(initialLogs);
  const [status, setStatus] = useState('all');
  const [dateRange, setDateRange] = useState('all');
  const [appFilter, setAppFilter] = useState('all');
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [inspected, setInspected] = useState<ExecutionLog | null>(null);
  const [clearConfirmDays, setClearConfirmDays] = useState<number | null>(null);

  const canDelete = hasPerm('logs.delete');

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/logs?status=${status}`);
    if (res.ok) setLogs(await res.json());
  }, [status]);

  useEffect(() => { void load(); }, [load]);

  async function executeClearLogs() {
    if (clearConfirmDays === null) return;
    const days = clearConfirmDays;
    setClearConfirmDays(null);
    const res = await fetch(`/api/admin/logs?days=${days}`, { method: 'DELETE' });
    const d = (await res.json().catch(() => ({}))) as { deleted?: number };
    setMsg(`Deleted ${d.deleted ?? 0} logs.`);
    recordAudit('logs.purged', `execution_logs (days=${days})`, null, { deleted: d.deleted ?? 0 });
    pushToast('info', `Deleted ${d.deleted ?? 0} execution logs`);
    void load();
  }

  const visible = useMemo(() => {
    const s = q.trim().toLowerCase();
    const now = Date.now();
    return logs.filter((l) => {
      if (dateRange !== 'all') {
        const ts = new Date(l.created_at).getTime();
        const days = dateRange === '24h' ? 1 : dateRange === '7d' ? 7 : 30;
        if (ts > 0 && now - ts > days * 86400 * 1000) return false;
      }
      if (appFilter !== 'all') {
        const hay = `${l.workflow_name} ${l.error_message || ''}`.toLowerCase();
        if (!hay.includes(appFilter)) return false;
      }
      if (!s) return true;
      return (
        l.id.toLowerCase().includes(s) ||
        l.user_id.toLowerCase().includes(s) ||
        (l.workflow_id || '').toLowerCase().includes(s) ||
        l.workflow_name.toLowerCase().includes(s) ||
        (l.error_message || '').toLowerCase().includes(s)
      );
    });
  }, [logs, q, dateRange, appFilter]);

  const safeInspectedMeta = inspected?.metadata ? maskSensitiveData(inspected.metadata) : null;

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 px-4 py-2.5 text-xs">
        <span className="inline-flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-300">
          <ShieldCheck className="h-4 w-4" /> Strict Secret Masking Active — tokens, API keys, Bearer headers &amp; bot credentials are auto-redacted server-side and client-side.
        </span>
        <span className="text-[11px] text-slate-500">{visible.length} log(s)</span>
      </div>

      <div className="grid gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative sm:col-span-4">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search User ID, Scenario ID, Execution ID, Error..." className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700 dark:bg-slate-950" />
        </div>
        <div className="sm:col-span-2">
          <CustomSelect compact value={status} onChange={setStatus} options={[{ label: 'All Status', value: 'all' }, { label: 'Success', value: 'success' }, { label: 'Failed', value: 'failed' }, { label: 'Warning', value: 'warning' }, { label: 'Skipped', value: 'skipped' }]} />
        </div>
        <div className="sm:col-span-2">
          <CustomSelect compact value={appFilter} onChange={setAppFilter} options={[{ label: 'All Apps', value: 'all' }, { label: 'Telegram', value: 'telegram' }, { label: 'Facebook', value: 'facebook' }, { label: 'Instagram', value: 'instagram' }, { label: 'YouTube', value: 'youtube' }, { label: 'HTTP / Webhook', value: 'http' }, { label: 'AI / Gemini', value: 'gemini' }]} />
        </div>
        <div className="sm:col-span-2">
          <CustomSelect compact value={dateRange} onChange={setDateRange} options={[{ label: 'Any Time', value: 'all' }, { label: 'Last 24h', value: '24h' }, { label: 'Last 7d', value: '7d' }, { label: 'Last 30d', value: '30d' }]} />
        </div>
        <div className="flex gap-1.5 sm:col-span-2 justify-end">
          <button type="button" disabled={!canDelete} onClick={() => setClearConfirmDays(30)} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-[11px] font-medium disabled:opacity-40 dark:border-slate-700"><Trash2 className="h-3.5 w-3.5" /> 30d+</button>
          <button type="button" disabled={!canDelete} onClick={() => setClearConfirmDays(0)} className="inline-flex items-center gap-1 rounded-xl border border-rose-500/40 px-2.5 py-1.5 text-[11px] font-semibold text-rose-500 disabled:opacity-40">All</button>
        </div>
      </div>

      {msg && <p className="text-xs font-medium text-emerald-500">{msg}</p>}

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full min-w-[820px] text-left text-xs">
          <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
            <tr>
              <th className="px-4 py-3">Timestamp</th>
              <th className="px-4 py-3">Scenario / Workflow</th>
              <th className="px-4 py-3">User UID</th>
              <th className="px-4 py-3">Duration</th>
              <th className="px-4 py-3">Size</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Details (Masked)</th>
              <th className="px-4 py-3 text-right">Inspect</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {visible.map((l) => (
              <tr key={l.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                <td className="px-4 py-2.5 whitespace-nowrap text-[11px] text-slate-400">{new Date(l.created_at).toLocaleString()}</td>
                <td className="px-4 py-2.5 font-semibold">{l.workflow_name}</td>
                <td className="px-4 py-2.5 font-mono text-[10px] text-slate-500">{l.user_id.slice(0, 10)}</td>
                <td className="px-4 py-2.5 font-mono text-[11px]">{l.duration_ms ? `${l.duration_ms}ms` : '—'}</td>
                <td className="px-4 py-2.5">{((l.file_size_bytes || 0) / 1048576).toFixed(2)} MB</td>
                <td className="px-4 py-2.5">
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold capitalize ${l.status === 'success' ? 'bg-emerald-500/15 text-emerald-600' : l.status === 'failed' ? 'bg-rose-500/15 text-rose-500' : 'bg-amber-500/15 text-amber-600'}`}>
                    {l.status}
                  </span>
                </td>
                <td className="px-4 py-2.5 max-w-xs truncate font-mono text-[11px] text-rose-500">{l.error_message ? maskSecretString(l.error_message) : l.fb_video_id || '—'}</td>
                <td className="px-4 py-2.5 text-right">
                  <button type="button" onClick={() => setInspected(l)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold hover:border-amber-500 dark:border-slate-700">
                    <Eye className="h-3 w-3" /> Inspect
                  </button>
                </td>
              </tr>
            ))}
            {visible.length === 0 && (
              <tr><td colSpan={8} className="px-4 py-10 text-center text-slate-400">No execution logs match your filters.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Masked Log Inspector Drawer */}
      {inspected && (
        <div className="fixed inset-0 z-[130] flex justify-end bg-black/55" onMouseDown={(e) => { if (e.target === e.currentTarget) setInspected(null); }}>
          <div className="flex h-full w-full max-w-xl flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase text-amber-500">Masked Log Inspector · {inspected.id}</p>
                <h3 className="truncate text-sm font-bold">{inspected.workflow_name}</h3>
              </div>
              <button type="button" onClick={() => setInspected(null)}><X className="h-4 w-4 text-slate-400" /></button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl border border-slate-200 p-2.5 dark:border-slate-800"><p className="text-[10px] text-slate-400">User UID</p><p className="truncate font-mono font-bold">{inspected.user_id}</p></div>
                <div className="rounded-xl border border-slate-200 p-2.5 dark:border-slate-800"><p className="text-[10px] text-slate-400">Duration</p><p className="font-mono font-bold">{inspected.duration_ms ?? 0} ms</p></div>
                <div className="rounded-xl border border-slate-200 p-2.5 dark:border-slate-800"><p className="text-[10px] text-slate-400">Status</p><p className="font-bold capitalize">{inspected.status}</p></div>
              </div>
              {inspected.error_message && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-rose-600 dark:text-rose-200">
                  <p className="font-bold">Sanitized Error Message</p>
                  <pre className="mt-1 whitespace-pre-wrap font-mono text-[10px]">{maskSecretString(inspected.error_message)}</pre>
                </div>
              )}
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="font-bold">Masked Execution Trace &amp; Payload</span>
                  <button type="button" onClick={() => { navigator.clipboard.writeText(JSON.stringify(safeInspectedMeta ?? {}, null, 2)); pushToast('success', 'Copied Masked JSON'); }} className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-semibold dark:border-slate-700"><Copy className="h-3 w-3" /> Copy</button>
                </div>
                <pre className="max-h-96 overflow-auto rounded-xl bg-slate-950 p-3 font-mono text-[10px] text-emerald-300">{JSON.stringify(safeInspectedMeta ?? { info: 'No metadata captured.' }, null, 2)}</pre>
              </div>
            </div>
          </div>
        </div>
      )}

      <AdminConfirmDialog
        open={clearConfirmDays !== null}
        title={clearConfirmDays === 0 ? 'Delete ALL Execution Logs?' : 'Purge Logs Older Than 30 Days?'}
        message={clearConfirmDays === 0 ? 'This permanently deletes every execution log record across all users.' : 'Removes historical logs older than 30 days from Firestore.'}
        requireText={clearConfirmDays === 0 ? 'DELETE ALL' : undefined}
        confirmLabel="Purge Logs"
        onConfirm={() => void executeClearLogs()}
        onCancel={() => setClearConfirmDays(null)}
      />
    </div>
  );
}
