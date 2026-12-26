'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus, Search, Copy, Check, Trash2, Edit3 } from 'lucide-react';
import type { Workflow } from '@/lib/types';

export function WorkflowsClient() {
  const [items, setItems] = useState<Workflow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ q, status, page: String(page), limit: '12' });
    const res = await fetch(`/api/workflows?${params}`);
    const data = await res.json();
    setItems(data.items ?? []);
    setTotal(data.total ?? 0);
    setLoading(false);
  }, [q, status, page]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  async function toggleActive(wf: Workflow) {
    const next = !wf.is_active;
    setItems((prev) => prev.map((w) => (w.id === wf.id ? { ...w, is_active: next } : w)));
    await fetch(`/api/workflows/${wf.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active: next }),
    });
  }

  async function remove(id: string) {
    if (!confirm('Delete this workflow permanently?')) return;
    await fetch(`/api/workflows/${id}`, { method: 'DELETE' });
    load();
  }

  const totalPages = Math.max(1, Math.ceil(total / 12));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">My Automations ({total})</h1>
          <p className="text-sm text-slate-500">Create unlimited webhook-to-social workflows.</p>
        </div>
        <Link
          href="/workflows/new"
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          New Automation
        </Link>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            value={q}
            onChange={(e) => { setPage(1); setQ(e.target.value); }}
            placeholder="Search workflows…"
            className="w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          />
        </div>
        <select
          value={status}
          onChange={(e) => { setPage(1); setStatus(e.target.value); }}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="all">All Status</option>
          <option value="active">Active</option>
          <option value="paused">Paused</option>
        </select>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Loading automations…</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((wf) => (
            <div key={wf.id} className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-semibold truncate">{wf.name}</h3>
                <button
                  onClick={() => toggleActive(wf)}
                  className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                    wf.is_active ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span className={`block h-4 w-4 rounded-full bg-white transition-transform ${wf.is_active ? 'translate-x-6' : 'translate-x-1'}`} />
                </button>
              </div>
              <div className="mt-2 flex items-center gap-2 text-xs">
                <span className={`rounded-full px-2 py-0.5 font-medium ${wf.is_active ? 'bg-emerald-500/15 text-emerald-500' : 'bg-slate-500/15 text-slate-400'}`}>
                  {wf.is_active ? 'Active' : 'Paused'}
                </span>
                <span className="text-slate-400">{wf.steps?.length || 0} modules</span>
                <span className="text-slate-400">{wf.success_runs} ok / {wf.failed_runs} fail</span>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3 dark:border-slate-800">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(`${window.location.origin}/api/webhook/${wf.webhook_id}`);
                    setCopiedId(wf.id);
                    setTimeout(() => setCopiedId(null), 1500);
                  }}
                  className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-indigo-500"
                >
                  {copiedId === wf.id ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedId === wf.id ? 'Copied URL' : 'Copy URL'}
                </button>
                <div className="flex items-center gap-2">
                  <Link href={`/workflows/${wf.id}`} className="rounded p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800">
                    <Edit3 className="h-4 w-4" />
                  </Link>
                  <button onClick={() => remove(wf.id)} className="rounded p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
          {items.length === 0 && (
            <p className="text-sm text-slate-500 col-span-full">No automations match your filter.</p>
          )}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-end gap-2">
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded-lg border px-3 py-1.5 text-xs disabled:opacity-40 dark:border-slate-700"
          >
            Prev
          </button>
          <span className="text-xs text-slate-500">Page {page} / {totalPages}</span>
          <button
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-lg border px-3 py-1.5 text-xs disabled:opacity-40 dark:border-slate-700"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
