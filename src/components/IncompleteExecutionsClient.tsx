'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmModal } from './ConfirmModal';

export interface IncompleteExecutionItem {
  id: string;
  user_id: string;
  workflow_id: string | null;
  workflow_name: string;
  failed_module: string;
  error_message: string;
  retry_count: number;
  status: 'Pending' | 'Resolving';
  payload: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export function IncompleteExecutionsClient({
  userId,
  initialItems,
}: {
  userId: string;
  initialItems: IncompleteExecutionItem[];
}) {
  const [items, setItems] = useState<IncompleteExecutionItem[]>(initialItems);
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [inspectTarget, setInspectTarget] = useState<IncompleteExecutionItem | null>(null);
  const [payloadDraft, setPayloadDraft] = useState('');
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const showToast = (kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text });
    setTimeout(() => setToast(null), 3000);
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
        const q = query(collection(db, 'incomplete_executions'), where('user_id', '==', userId));
        unsub = onSnapshot(
          q,
          (snap) => {
            if (!active) return;
            const rows: IncompleteExecutionItem[] = [];
            snap.forEach((d) =>
              rows.push({ ...(d.data() as Omit<IncompleteExecutionItem, 'id'>), id: d.id })
            );
            rows.sort(
              (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
            );
            setItems(rows);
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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (r) =>
        r.workflow_name.toLowerCase().includes(q) ||
        r.failed_module.toLowerCase().includes(q) ||
        r.error_message.toLowerCase().includes(q)
    );
  }, [items, search]);

  const toggle = (id: string) =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  async function refreshList() {
    const res = await fetch('/api/incomplete-executions');
    if (res.ok) {
      setItems(await res.json());
      showToast('ok', 'Synced with Firestore');
    }
  }

  async function retryOne(rec: IncompleteExecutionItem, customPayload?: Record<string, unknown>) {
    setRetryingId(rec.id);
    try {
      const res = await fetch('/api/incomplete-executions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: rec.id, payload: customPayload ?? rec.payload }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (res.ok && data.ok) {
        setItems((prev) => prev.filter((x) => x.id !== rec.id));
        setInspectTarget(null);
        showToast('ok', `Retry succeeded & resolved "${rec.workflow_name}"`);
      } else {
        showToast('err', data.error || 'Retry failed.');
      }
    } finally {
      setRetryingId(null);
    }
  }

  async function retrySelected() {
    const targets = items.filter((i) => selectedIds.has(i.id));
    for (const rec of targets) {
      await retryOne(rec);
    }
    setSelectedIds(new Set());
  }

  async function deleteOne(id: string) {
    const res = await fetch(`/api/incomplete-executions?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      setItems((prev) => prev.filter((x) => x.id !== id));
      showToast('ok', 'Execution deleted');
    } else {
      showToast('err', 'Delete failed');
    }
  }

  async function deleteSelected() {
    const ids = Array.from(selectedIds);
    setDeleteConfirm(false);
    const res = await fetch(`/api/incomplete-executions?ids=${encodeURIComponent(ids.join(','))}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      setItems((prev) => prev.filter((x) => !selectedIds.has(x.id)));
      setSelectedIds(new Set());
      showToast('ok', `${ids.length} record(s) deleted`);
    } else {
      showToast('err', 'Bulk delete failed');
    }
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <AlertCircle className="h-4 w-4 text-rose-500" /> Incomplete Executions ({items.length})
          </h2>
          <p className="text-xs text-slate-500">
            Real-time failed runs from Firestore · Zero dummy data.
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
          {selectedIds.size > 0 && (
            <>
              <button
                type="button"
                onClick={() => void retrySelected()}
                className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Retry ({selectedIds.size})
              </button>
              <button
                type="button"
                onClick={() => setDeleteConfirm(true)}
                className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete ({selectedIds.size})
              </button>
            </>
          )}
        </div>
      </div>

      {toast && (
        <div
          className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold ${
            toast.kind === 'ok'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-500'
          }`}
        >
          <CheckCircle2 className="h-3.5 w-3.5" /> {toast.text}
        </div>
      )}

      {/* Search */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search scenario name, failed module, or error..."
          className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs outline-none focus:border-indigo-500 dark:border-slate-800 dark:bg-slate-900"
        />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full min-w-[820px] text-left text-xs">
          <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-950">
            <tr>
              <th className="px-4 py-3"></th>
              <th className="px-4 py-3">Failed Time</th>
              <th className="px-4 py-3">Scenario</th>
              <th className="px-4 py-3">Failed Module</th>
              <th className="px-4 py-3">Error Summary</th>
              <th className="px-4 py-3">Retries</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((rec) => (
              <tr key={rec.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                <td className="px-4 py-3">
                  <input
                    type="checkbox"
                    checked={selectedIds.has(rec.id)}
                    onChange={() => toggle(rec.id)}
                    className="h-3.5 w-3.5 accent-indigo-600"
                  />
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-[11px] text-slate-500">
                  {rec.created_at ? new Date(rec.created_at).toLocaleString('en-IN') : '—'}
                </td>
                <td className="px-4 py-3 font-bold">{rec.workflow_name}</td>
                <td className="px-4 py-3 text-[11px]">{rec.failed_module}</td>
                <td className="max-w-xs truncate px-4 py-3 text-[11px] text-rose-500">
                  {rec.error_message}
                </td>
                <td className="px-4 py-3 font-mono">{rec.retry_count || 0}</td>
                <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                  <button
                    type="button"
                    onClick={() => {
                      setInspectTarget(rec);
                      setPayloadDraft(JSON.stringify(rec.payload ?? {}, null, 2));
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-semibold hover:border-indigo-500 dark:border-slate-700"
                  >
                    <Eye className="h-3 w-3" /> Inspect &amp; Fix
                  </button>
                  <button
                    type="button"
                    disabled={retryingId === rec.id}
                    onClick={() => void retryOne(rec)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-1 text-[10px] font-semibold text-white disabled:opacity-50"
                  >
                    {retryingId === rec.id && <Loader2 className="h-3 w-3 animate-spin" />}
                    Retry
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteOne(rec.id)}
                    className="rounded-lg border border-slate-200 p-1 text-rose-500 dark:border-slate-700"
                    title="Delete"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="mx-auto mb-2 h-8 w-8" />
                  <p className="text-sm font-bold">Zero pending incomplete executions</p>
                  <p className="mt-1 text-xs text-slate-400">Sabhi real scenario runs clear hain.</p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Inspect & Fix Payload Modal */}
      {inspectTarget && (
        <div
          className="fixed inset-0 z-[105] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setInspectTarget(null);
          }}
        >
          <div className="w-full max-w-lg space-y-3 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-5 w-5 text-rose-500" />
                <div>
                  <h3 className="text-sm font-bold">Inspect &amp; Fix Payload</h3>
                  <p className="text-[11px] text-slate-400">
                    {inspectTarget.workflow_name} · {inspectTarget.failed_module}
                  </p>
                </div>
              </div>
              <button type="button" onClick={() => setInspectTarget(null)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-200">
              {inspectTarget.error_message}
            </div>
            <textarea
              rows={7}
              value={payloadDraft}
              onChange={(e) => setPayloadDraft(e.target.value)}
              className="w-full rounded-xl bg-slate-950 p-3 font-mono text-xs text-emerald-300"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setInspectTarget(null)}
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={retryingId === inspectTarget.id}
                onClick={() => {
                  try {
                    const parsed = JSON.parse(payloadDraft) as Record<string, unknown>;
                    void retryOne(inspectTarget, parsed);
                  } catch {
                    showToast('err', 'Invalid JSON payload');
                  }
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {retryingId === inspectTarget.id ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                Save &amp; Retry Now
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteConfirm && (
        <ConfirmModal
          title={`Delete ${selectedIds.size} Records?`}
          message="Removed incomplete executions cannot be retried later."
          confirmLabel="Delete Selected"
          onConfirm={() => void deleteSelected()}
          onCancel={() => setDeleteConfirm(false)}
        />
      )}
    </div>
  );
}
