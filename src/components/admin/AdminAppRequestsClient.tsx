'use client';
import { useState } from 'react';
import { ThumbsUp } from 'lucide-react';
import type { AdminAppRequest } from '@/lib/admin-types';
import { useAdmin } from './AdminProvider';
import { CustomSelect } from '@/components/CustomSelect';

const STATUS_OPTS: AdminAppRequest['status'][] = ['Under Review', 'Planned', 'In Progress', 'Shipped', 'Declined'];

export function AdminAppRequestsClient() {
  const { appRequests, updateAdminState, recordAudit, pushToast } = useAdmin();
  const [filter, setFilter] = useState('all');

  const visible = [...appRequests]
    .filter((r) => filter === 'all' || r.status === filter)
    .sort((a, b) => b.votes - a.votes);

  function updateReq(r: AdminAppRequest, patch: Partial<AdminAppRequest>) {
    updateAdminState((p) => ({
      ...p,
      appRequests: p.appRequests.map((x) => (x.id === r.id ? { ...x, ...patch } : x)),
    }));
    if (patch.status) {
      recordAudit('app_request.status_changed', r.appName, { status: r.status }, { status: patch.status });
      pushToast('success', `${r.appName} → ${patch.status}`);
    }
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500">Ranked by user upvotes. Update roadmap status and reply notes.</p>
        <CustomSelect compact className="w-44" value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All Status' }, ...STATUS_OPTS.map((s) => ({ value: s, label: s }))]} />
      </div>

      <div className="space-y-3">
        {visible.map((r) => (
          <div key={r.id} className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 md:grid-cols-12 md:items-center dark:border-slate-800 dark:bg-slate-900">
            <div className="md:col-span-1 flex items-center gap-1.5 font-mono text-sm font-black text-amber-500">
              <ThumbsUp className="h-4 w-4" /> {r.votes}
            </div>
            <div className="md:col-span-4">
              <h3 className="text-sm font-bold">{r.appName}</h3>
              <p className="text-[11px] text-slate-400">{r.category} · Requested by {r.requestedBy}</p>
            </div>
            <div className="md:col-span-4">
              <input value={r.replyNote} onChange={(e) => updateReq(r, { replyNote: e.target.value })} placeholder="Admin reply / roadmap note..." className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <div className="md:col-span-3">
              <CustomSelect compact value={r.status} onChange={(v) => updateReq(r, { status: v as AdminAppRequest['status'] })} options={STATUS_OPTS} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
