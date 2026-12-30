'use client';
import { useState } from 'react';
import { AlertCircle, CheckCircle2, Eye, RefreshCw, Trash2, X } from 'lucide-react';
import type { IncompleteExecutionRecord } from '@/lib/workspace-types';
import { ConfirmModal } from './ConfirmModal';
import { useWorkspace } from './WorkspaceProvider';

export function IncompleteExecutionsClient() {
  const { incomplete, updateState, pushToast, canEdit } = useWorkspace();
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [inspectTarget, setInspectTarget] = useState<IncompleteExecutionRecord | null>(null);
  const [payloadDraft, setPayloadDraft] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState(false);

  const toggle = (id: string) => setSelectedIds((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  function retryOne(rec: IncompleteExecutionRecord) {
    updateState((prev) => ({
      ...prev,
      incomplete: prev.incomplete.filter((x) => x.id !== rec.id),
    }));
    pushToast('success', 'Retry Dispatched', `${rec.scenarioName} resolved and removed from queue.`);
    setInspectTarget(null);
  }

  function retrySelected() {
    const count = selectedIds.size;
    updateState((prev) => ({ ...prev, incomplete: prev.incomplete.filter((x) => !selectedIds.has(x.id)) }));
    setSelectedIds(new Set());
    pushToast('success', `${count} Executions Retried`);
  }

  function deleteSelected() {
    const count = selectedIds.size;
    updateState((prev) => ({ ...prev, incomplete: prev.incomplete.filter((x) => !selectedIds.has(x.id)) }));
    setSelectedIds(new Set());
    setDeleteConfirm(false);
    pushToast('info', `${count} Records Deleted`);
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-sm font-bold">Incomplete Executions ({incomplete.length})</h2>
          <p className="text-xs text-slate-500">Inspect failed payloads, adjust data, and retry individual or bulk executions.</p>
        </div>
        {selectedIds.size > 0 && canEdit && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-indigo-600">{selectedIds.size} selected</span>
            <button type="button" onClick={retrySelected} className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"><RefreshCw className="h-3.5 w-3.5" /> Retry selected</button>
            <button type="button" onClick={() => setDeleteConfirm(true)} className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white"><Trash2 className="h-3.5 w-3.5" /> Delete selected</button>
          </div>
        )}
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
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {incomplete.map((rec) => (
              <tr key={rec.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                <td className="px-4 py-3"><input type="checkbox" checked={selectedIds.has(rec.id)} onChange={() => toggle(rec.id)} className="h-3.5 w-3.5 accent-indigo-600" /></td>
                <td className="px-4 py-3 whitespace-nowrap text-[11px] text-slate-500">{rec.timestamp}</td>
                <td className="px-4 py-3 font-bold">{rec.scenarioName}</td>
                <td className="px-4 py-3 text-[11px]">{rec.failedModule}</td>
                <td className="max-w-xs truncate px-4 py-3 text-[11px] text-rose-500">{rec.errorMessage}</td>
                <td className="px-4 py-3 font-mono">{rec.retryCount}</td>
                <td className="px-4 py-3"><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${rec.status === 'Pending' ? 'bg-amber-500/15 text-amber-600' : 'bg-sky-500/15 text-sky-500'}`}>{rec.status}</span></td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => { setInspectTarget(rec); setPayloadDraft(JSON.stringify(rec.payload, null, 2)); }} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-semibold hover:border-indigo-500 dark:border-slate-700"><Eye className="h-3 w-3" /> Inspect &amp; Fix</button>
                    {canEdit && (
                      <>
                        <button type="button" onClick={() => retryOne(rec)} className="rounded-lg bg-emerald-600 px-2 py-1 text-[10px] font-semibold text-white">Retry</button>
                        <button type="button" onClick={() => { updateState((p) => ({ ...p, incomplete: p.incomplete.filter((x) => x.id !== rec.id) })); pushToast('info', 'Execution Deleted'); }} className="rounded-lg border border-slate-200 p-1 text-rose-500 dark:border-slate-700"><Trash2 className="h-3 w-3" /></button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {incomplete.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-12 text-center text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="mx-auto mb-2 h-8 w-8" />
                  <p className="text-sm font-bold">Zero pending incomplete executions</p>
                  <p className="mt-1 text-xs text-slate-400">All scenario runs are clear.</p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {inspectTarget && (
        <div className="fixed inset-0 z-[105] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-lg space-y-3 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2"><AlertCircle className="h-5 w-5 text-rose-500" /><div><h3 className="text-sm font-bold">Inspect &amp; Fix Payload</h3><p className="text-[11px] text-slate-400">{inspectTarget.scenarioName} · {inspectTarget.failedModule}</p></div></div>
              <button type="button" onClick={() => setInspectTarget(null)}><X className="h-4 w-4 text-slate-400" /></button>
            </div>
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-200">{inspectTarget.errorMessage}</div>
            <textarea rows={7} value={payloadDraft} onChange={(e) => setPayloadDraft(e.target.value)} className="w-full rounded-xl bg-slate-950 p-3 font-mono text-xs text-emerald-300" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setInspectTarget(null)} className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs dark:border-slate-700">Cancel</button>
              <button type="button" onClick={() => { try { JSON.parse(payloadDraft); retryOne(inspectTarget); } catch { pushToast('error', 'Invalid JSON payload'); } }} className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white"><RefreshCw className="h-3.5 w-3.5" /> Save &amp; Retry Now</button>
            </div>
          </div>
        </div>
      )}

      {deleteConfirm && <ConfirmModal title={`Delete ${selectedIds.size} Records?`} message="Removed incomplete executions cannot be retried later." confirmLabel="Delete Selected" onConfirm={deleteSelected} onCancel={() => setDeleteConfirm(false)} />}
    </div>
  );
}
