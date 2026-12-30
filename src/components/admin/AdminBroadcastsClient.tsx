'use client';
import { useState } from 'react';
import { Megaphone, Plus, Save, Trash2 } from 'lucide-react';
import type { AdminBroadcastBanner, AdminNotificationTemplate } from '@/lib/admin-types';
import { useAdmin } from './AdminProvider';
import { CustomSelect } from '@/components/CustomSelect';

export function AdminBroadcastsClient() {
  const { broadcasts, notifTemplates, updateAdminState, recordAudit, pushToast } = useAdmin();
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [severity, setSeverity] = useState<AdminBroadcastBanner['severity']>('info');
  const [audience, setAudience] = useState<AdminBroadcastBanner['audience']>('All');
  const [startAt, setStartAt] = useState('2026-12-30');
  const [endAt, setEndAt] = useState('2027-01-31');
  const [editingTpl, setEditingTpl] = useState<AdminNotificationTemplate | null>(null);

  function addBanner(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !message.trim()) return;
    const rec: AdminBroadcastBanner = {
      id: `brd_${Date.now()}`, title: title.trim(), message: message.trim(),
      severity, audience, startAt, endAt, isActive: true,
    };
    updateAdminState((p) => ({ ...p, broadcasts: [rec, ...p.broadcasts] }));
    recordAudit('broadcast.created', rec.title, null, { severity, audience });
    pushToast('success', 'Broadcast Banner Published');
    setTitle(''); setMessage('');
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-6">
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="flex items-center gap-2 text-sm font-bold"><Megaphone className="h-4 w-4 text-amber-500" /> Global Announcement Banner Composer</h2>
        <form onSubmit={addBanner} className="grid gap-3 md:grid-cols-12">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Banner title..." className="rounded-xl border px-3 py-2 text-xs md:col-span-4 dark:border-slate-700 dark:bg-slate-950" />
          <input value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Short notice text for users..." className="rounded-xl border px-3 py-2 text-xs md:col-span-8 dark:border-slate-700 dark:bg-slate-950" />
          <div className="md:col-span-3"><CustomSelect compact value={severity} onChange={(v) => setSeverity(v as AdminBroadcastBanner['severity'])} options={['info', 'warning', 'maintenance']} /></div>
          <div className="md:col-span-3"><CustomSelect compact value={audience} onChange={(v) => setAudience(v as AdminBroadcastBanner['audience'])} options={['All', 'Free', 'Paid']} /></div>
          <input type="date" value={startAt} onChange={(e) => setStartAt(e.target.value)} className="rounded-xl border px-2 py-1.5 text-xs md:col-span-2 dark:border-slate-700 dark:bg-slate-950" />
          <input type="date" value={endAt} onChange={(e) => setEndAt(e.target.value)} className="rounded-xl border px-2 py-1.5 text-xs md:col-span-2 dark:border-slate-700 dark:bg-slate-950" />
          <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 md:col-span-2"><Plus className="h-3.5 w-3.5" /> Publish</button>
        </form>

        {(title || message) && (
          <div className={`rounded-xl border px-4 py-2 text-xs font-medium ${severity === 'maintenance' ? 'border-rose-500/40 bg-rose-500/10 text-rose-600' : severity === 'warning' ? 'border-amber-500/40 bg-amber-500/10 text-amber-700' : 'border-sky-500/40 bg-sky-500/10 text-sky-700'}`}>
            <b>Live Preview ({audience}):</b> {title} — {message}
          </div>
        )}

        <div className="space-y-2">
          {broadcasts.map((b) => (
            <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 p-3 text-xs dark:border-slate-800">
              <div>
                <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-600 mr-2">{b.severity} · {b.audience}</span>
                <b>{b.title}</b> — <span className="text-slate-500">{b.message}</span>
                <p className="text-[10px] text-slate-400">{b.startAt} → {b.endAt}</p>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => updateAdminState((p) => ({ ...p, broadcasts: p.broadcasts.map((x) => (x.id === b.id ? { ...x, isActive: !x.isActive } : x)) }))} className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${b.isActive ? 'bg-emerald-500/15 text-emerald-600' : 'bg-slate-500/15 text-slate-400'}`}>{b.isActive ? 'Active' : 'Off'}</button>
                <button type="button" onClick={() => updateAdminState((p) => ({ ...p, broadcasts: p.broadcasts.filter((x) => x.id !== b.id) }))} className="text-rose-500"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Editable Notification Templates */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-sm font-bold">Failure, Auto-Pause &amp; Quota Notification Templates</h3>
        <div className="grid gap-3 md:grid-cols-3">
          {notifTemplates.map((nt) => (
            <button key={nt.id} type="button" onClick={() => setEditingTpl({ ...nt })} className="rounded-xl border border-slate-200 p-3.5 text-left hover:border-amber-500 dark:border-slate-800">
              <div className="flex justify-between text-[10px]"><code className="font-mono text-indigo-500">{nt.key}</code><span className="font-bold text-slate-400">{nt.channel}</span></div>
              <p className="mt-1 text-xs font-bold">{nt.name}</p>
              <p className="mt-0.5 truncate text-[11px] text-slate-500">{nt.subject}</p>
            </button>
          ))}
        </div>

        {editingTpl && (
          <div className="space-y-2.5 rounded-xl border border-amber-500/40 bg-amber-500/5 p-4 text-xs">
            <p className="font-bold">Editing: {editingTpl.name} ({editingTpl.key})</p>
            <input value={editingTpl.subject} onChange={(e) => setEditingTpl({ ...editingTpl, subject: e.target.value })} className="w-full rounded-lg border bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
            <textarea rows={3} value={editingTpl.body} onChange={(e) => setEditingTpl({ ...editingTpl, body: e.target.value })} className="w-full rounded-lg border bg-white p-3 font-mono text-[11px] dark:border-slate-700 dark:bg-slate-950" />
            <button type="button" onClick={() => {
              updateAdminState((p) => ({ ...p, notifTemplates: p.notifTemplates.map((x) => (x.id === editingTpl.id ? { ...editingTpl, updatedAt: new Date().toISOString().slice(0, 10) } : x)) }));
              recordAudit('notif_template.updated', editingTpl.key, null, { subject: editingTpl.subject });
              pushToast('success', 'Template Saved');
              setEditingTpl(null);
            }} className="inline-flex items-center gap-1 rounded-xl bg-amber-500 px-4 py-1.5 font-bold text-slate-950"><Save className="h-3.5 w-3.5" /> Save Template</button>
          </div>
        )}
      </div>
    </div>
  );
}
