'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileClock,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { ConfirmModal } from './ConfirmModal';
import { CustomSelect } from './CustomSelect';

export interface AuditLogItem {
  id: string;
  user_id: string;
  actor: string;
  action: string;
  target: string;
  details: string;
  created_at: string;
}

const ACTION_OPTIONS = [
  { value: 'all', label: 'All Actions' },
  { value: 'scenario.created', label: 'Scenario Created' },
  { value: 'scenario.edited', label: 'Scenario Edited' },
  { value: 'scenario.toggled', label: 'Scenario Toggled' },
  { value: 'scenario.deleted', label: 'Scenario Deleted' },
  { value: 'connection.created', label: 'Connection Created' },
  { value: 'connection.deleted', label: 'Connection Deleted' },
  { value: 'webhook.saved', label: 'Webhook Data Saved' },
  { value: 'vault.created', label: 'Vault Key Added' },
  { value: 'device.registered', label: 'Device Registered' },
  { value: 'billing.updated', label: 'Billing Updated' },
];

export function AuditLogsClient({
  userId,
  initialLogs,
}: {
  userId: string;
  initialLogs: AuditLogItem[];
}) {
  const [logs, setLogs] = useState<AuditLogItem[]>(initialLogs);
  const [search, setSearch] = useState('');
  const [action, setAction] = useState('all');
  const [actorFilter, setActorFilter] = useState('all');
  const [clearDays, setClearDays] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  // Real-time Firestore listener
  useEffect(() => {
    if (!userId) return;
    let active = true;
    let unsub: (() => void) | undefined;

    void (async () => {
      try {
        const [{ collection, onSnapshot, query, where }, { getFirebaseDb }] = await Promise.all([
          import('firebase/firestore'),
          import('@/lib/firebase/client'),
        ]);
        if (!active) return;
        const db = getFirebaseDb();
        const q = query(collection(db, 'user_audit_logs'), where('user_id', '==', userId));
        unsub = onSnapshot(
          q,
          (snap) => {
            if (!active) return;
            const rows: AuditLogItem[] = [];
            snap.forEach((d) =>
              rows.push({ ...(d.data() as Omit<AuditLogItem, 'id'>), id: d.id })
            );
            rows.sort(
              (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
            );
            setLogs(rows);
          },
          () => {}
        );
      } catch {}
    })();

    return () => {
      active = false;
      unsub?.();
    };
  }, [userId]);

  const actorOptions = useMemo(() => {
    const names = Array.from(new Set(logs.map((l) => l.actor).filter(Boolean))).sort();
    return [{ value: 'all', label: 'All Actors' }, ...names.map((n) => ({ value: n, label: n }))];
  }, [logs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((l) => {
      if (action !== 'all' && l.action !== action) return false;
      if (actorFilter !== 'all' && l.actor !== actorFilter) return false;
      if (
        q &&
        !l.target.toLowerCase().includes(q) &&
        !l.details.toLowerCase().includes(q) &&
        !l.actor.toLowerCase().includes(q) &&
        !l.action.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [logs, search, action, actorFilter]);

  async function refreshList() {
    const res = await fetch('/api/audit-logs');
    if (res.ok) {
      setLogs(await res.json());
      showToast('Synced with Firestore');
    }
  }

  async function executeClear() {
    if (clearDays === null) return;
    const days = clearDays;
    setClearDays(null);
    const res = await fetch(`/api/audit-logs?days=${days}`, { method: 'DELETE' });
    if (res.ok) {
      const data = (await res.json().catch(() => ({}))) as { deleted?: number };
      showToast(`Deleted ${data.deleted ?? 0} audit log(s)`);
      void refreshList();
    }
  }

  function exportCsv() {
    const header = 'timestamp,actor,action,target,details';
    const rows = filtered.map((l) =>
      [l.created_at, l.actor, l.action, l.target, l.details]
        .map((v) => JSON.stringify(v ?? ''))
        .join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sparkflow-audit-logs.csv';
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filtered.length} entries`);
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <FileClock className="h-4 w-4 text-indigo-500" /> Audit / Activity Logs ({logs.length})
          </h2>
          <p className="text-xs text-slate-500">
            Real-time Firestore activity trail · Zero dummy data.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void refreshList()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold hover:border-indigo-500 dark:border-slate-700"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
          <button
            type="button"
            onClick={exportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold hover:border-indigo-500 disabled:opacity-40 dark:border-slate-700"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => setClearDays(30)}
            disabled={logs.length === 0}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium disabled:opacity-40 dark:border-slate-700"
          >
            <Trash2 className="h-3.5 w-3.5" /> Clear 30d+
          </button>
          <button
            type="button"
            onClick={() => setClearDays(0)}
            disabled={logs.length === 0}
            className="inline-flex items-center gap-1 rounded-xl border border-rose-500/40 px-3 py-2 text-xs font-semibold text-rose-500 disabled:opacity-40"
          >
            Clear All
          </button>
        </div>
      </div>

      {toast && (
        <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-600 dark:text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5" /> {toast}
        </div>
      )}

      {/* Filters */}
      <div className="grid gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative sm:col-span-6">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search target, action, actor, or details..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <div className="sm:col-span-3">
          <CustomSelect compact value={action} onChange={setAction} options={ACTION_OPTIONS} />
        </div>
        <div className="sm:col-span-3">
          <CustomSelect compact value={actorFilter} onChange={setActorFilter} options={actorOptions} />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full min-w-[740px] text-left text-xs">
          <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-950">
            <tr>
              <th className="px-4 py-3">Timestamp</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Target</th>
              <th className="px-4 py-3">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((l) => (
              <tr key={l.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                <td className="px-4 py-3 whitespace-nowrap text-[11px] text-slate-500">
                  {l.created_at ? new Date(l.created_at).toLocaleString('en-IN') : '—'}
                </td>
                <td className="px-4 py-3 font-semibold">{l.actor}</td>
                <td className="px-4 py-3">
                  <span className="rounded-md bg-indigo-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-indigo-600 dark:text-indigo-300">
                    {l.action}
                  </span>
                </td>
                <td className="px-4 py-3 font-medium">{l.target}</td>
                <td className="px-4 py-3 text-[11px] text-slate-500">{l.details || '—'}</td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-slate-400">
                  <FileClock className="mx-auto mb-2 h-8 w-8 opacity-40" />
                  Abhi koi real audit activity record nahi hai.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {clearDays !== null && (
        <ConfirmModal
          title={clearDays === 0 ? 'Delete All Audit Logs?' : 'Purge Logs Older Than 30 Days?'}
          message={
            clearDays === 0
              ? 'This permanently removes all your activity logs from Firestore.'
              : 'Removes activity logs older than 30 days from Firestore.'
          }
          confirmLabel="Delete Logs"
          onConfirm={() => void executeClear()}
          onCancel={() => setClearDays(null)}
        />
      )}
    </div>
  );
}
