'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, Search, Copy, Check, Trash2, Edit3, Files, AlertTriangle } from 'lucide-react';
import { CustomSelect } from './CustomSelect';
import type { Workflow } from '@/lib/types';

export function WorkflowsClient() {
  const router = useRouter();
  const [items, setItems] = useState<Workflow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [cloneTarget, setCloneTarget] = useState<Workflow | null>(null);
  const [cloneName, setCloneName] = useState('');
  const [cloning, setCloning] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Workflow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ q, status, page: String(page), limit: '12' });
    const res = await fetch(`/api/workflows?${params}`);
    const data = (await res.json().catch(() => ({}))) as { items?: Workflow[]; total?: number };
    setItems(data.items ?? []);
    setTotal(data.total ?? 0);
    setLoading(false);
  }, [q, status, page]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 200);
    return () => clearTimeout(t);
  }, [load]);

  async function toggleActive(wf: Workflow) {
    const next = !wf.is_active;
    setItems((prev) => prev.map((w) => (w.id === wf.id ? { ...w, is_active: next, paused_reason: next ? null : w.paused_reason } : w)));
    await fetch(`/api/workflows/${wf.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active: next }),
    });
  }

  async function confirmClone() {
    if (!cloneTarget) return;
    setCloning(true);
    const res = await fetch(`/api/workflows/${cloneTarget.id}/clone`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: cloneName.trim() || `${cloneTarget.name} (Copy)` }),
    });
    const data = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
    setCloning(false);
    if (res.ok && data.id) {
      setCloneTarget(null);
      router.push(`/workflows/${data.id}`);
    } else {
      alert(data.error || 'Clone failed.');
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    await fetch(`/api/workflows/${deleteTarget.id}`, { method: 'DELETE' });
    setDeleteTarget(null);
    void load();
  }

  const totalPages = Math.max(1, Math.ceil(total / 12));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">My Automations ({total})</h1>
          <p className="text-xs text-slate-500">Create unlimited automations, clone templates in 1 click, or manage status.</p>
        </div>
        <Link
          href="/workflows/new"
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700"
        >
          <Plus className="h-3.5 w-3.5" />
          Create Automation
        </Link>
      </div>

      <div className="flex flex-wrap gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            value={q}
            onChange={(e) => { setPage(1); setQ(e.target.value); }}
            placeholder="Search automations…"
            className="w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
          />
        </div>
        <CustomSelect
          className="w-40"
          compact
          value={status}
          onChange={(v) => { setPage(1); setStatus(v); }}
          options={[
            { label: 'All Status', value: 'all' },
            { label: 'Active Only', value: 'active' },
            { label: 'Paused Only', value: 'paused' },
          ]}
        />
      </div>

      {loading ? (
        <p className="text-xs text-slate-500">Loading automations…</p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {items.map((wf) => (
            <div key={wf.id} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-start justify-between gap-2">
                <Link href={`/workflows/${wf.id}`} className="truncate text-sm font-semibold hover:text-indigo-500">
                  {wf.name}
                </Link>
                <button
                  onClick={() => void toggleActive(wf)}
                  aria-label="Toggle automation"
                  className={`relative h-5 w-9 shrink-0 rounded-full transition ${
                    wf.is_active ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span className={`block h-3.5 w-3.5 rounded-full bg-white transition-transform ${wf.is_active ? 'translate-x-5' : 'translate-x-0.5'}`} />
                </button>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className={`rounded-full px-2 py-0.5 font-medium ${wf.is_active ? 'bg-emerald-500/15 text-emerald-500' : 'bg-slate-500/15 text-slate-400'}`}>
                  {wf.is_active ? 'Live' : 'Paused'}
                </span>
                <span className="text-slate-400">{wf.steps?.length || 0} modules</span>
                <span className="text-slate-400">{wf.success_runs} ok / {wf.failed_runs} fail</span>
              </div>
              {wf.paused_reason && !wf.is_active && (
                <p className="mt-2 flex items-center gap-1 truncate rounded bg-amber-500/10 px-2 py-1 text-[10px] text-amber-600 dark:text-amber-300">
                  <AlertTriangle className="h-3 w-3 shrink-0" />
                  <span className="truncate">{wf.paused_reason}</span>
                </p>
              )}
              <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-2.5 dark:border-slate-800">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(`${window.location.origin}/api/webhook/${wf.webhook_id}`);
                    setCopiedId(wf.id);
                    setTimeout(() => setCopiedId(null), 1500);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-indigo-500"
                >
                  {copiedId === wf.id ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                  {copiedId === wf.id ? 'Copied' : 'Copy URL'}
                </button>
                <div className="flex items-center gap-1">
                  <button
                    title="Clone / Duplicate"
                    onClick={() => { setCloneTarget(wf); setCloneName(`${wf.name} (Copy)`); }}
                    className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-500 dark:hover:bg-slate-800"
                  >
                    <Files className="h-3.5 w-3.5" />
                  </button>
                  <Link href={`/workflows/${wf.id}`} title="Edit" className="rounded p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
                    <Edit3 className="h-3.5 w-3.5" />
                  </Link>
                  <button
                    title="Delete"
                    onClick={() => setDeleteTarget(wf)}
                    className="rounded p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
          {items.length === 0 && (
            <p className="col-span-full py-8 text-center text-xs text-slate-500">
              No automations found. Click Create Automation to build one from scratch.
            </p>
          )}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-end gap-2">
          <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border px-3 py-1 text-xs disabled:opacity-40 dark:border-slate-700">
            Prev
          </button>
          <span className="text-xs text-slate-500">Page {page} / {totalPages}</span>
          <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border px-3 py-1 text-xs disabled:opacity-40 dark:border-slate-700">
            Next
          </button>
        </div>
      )}

      {/* Clone Modal */}
      {cloneTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
            <h3 className="text-sm font-bold">Clone Automation</h3>
            <p className="text-xs text-slate-500">
              Same module logic, Router branches &amp; tokens copy honge — naya unique webhook URL milega aur status <b>Paused</b> rahega taaki aap data replace karke live kar sakein.
            </p>
            <input
              autoFocus
              value={cloneName}
              onChange={(e) => setCloneName(e.target.value)}
              placeholder="New automation name"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setCloneTarget(null)} className="rounded-lg border px-3 py-1.5 text-xs dark:border-slate-700">
                Cancel
              </button>
              <button disabled={cloning} onClick={() => void confirmClone()} className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50">
                {cloning ? 'Cloning…' : 'Create Clone'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
            <h3 className="text-sm font-bold text-rose-500">Delete Automation?</h3>
            <p className="text-xs text-slate-500">
              <b>{deleteTarget.name}</b> aur uska webhook URL permanently delete ho jayega.
            </p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setDeleteTarget(null)} className="rounded-lg border px-3 py-1.5 text-xs dark:border-slate-700">
                Cancel
              </button>
              <button onClick={() => void confirmDelete()} className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-rose-700">
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
