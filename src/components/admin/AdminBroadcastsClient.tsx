'use client';

import { useCallback, useEffect, useState } from 'react';
import { Bell, Edit3, Loader2, Megaphone, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useAdmin } from './AdminProvider';
import { AdminModal, CollectionBadge, strField } from './AdminUiHelpers';

const EMPTY_B = { title: '', message: '', severity: 'info', audience: 'All', startAt: '', endAt: '', isActive: true };
const EMPTY_T = { key: '', name: '', channel: 'Both', subject: '', body: '' };

export function AdminBroadcastsClient() {
  const { pushToast } = useAdmin();
  const [tab, setTab] = useState<'broadcasts' | 'templates'>('broadcasts');
  const [broadcasts, setBroadcasts] = useState<Record<string, unknown>[]>([]);
  const [templates, setTemplates] = useState<Record<string, unknown>[]>([]);
  const [autoCreated, setAutoCreated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [bForm, setBForm] = useState(EMPTY_B);
  const [tForm, setTForm] = useState(EMPTY_T);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/broadcasts', { cache: 'no-store' });
      if (!res.ok) return;
      const d = (await res.json()) as { broadcasts?: Record<string, unknown>[]; templates?: Record<string, unknown>[]; collectionStatus?: { autoCreated?: boolean }[] };
      setBroadcasts(Array.isArray(d.broadcasts) ? d.broadcasts : []);
      setTemplates(Array.isArray(d.templates) ? d.templates : []);
      setAutoCreated(Boolean((d.collectionStatus ?? []).some((s) => s?.autoCreated)));
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  function openNew() {
    setEditId(null);
    if (tab === 'broadcasts') setBForm(EMPTY_B);
    else setTForm(EMPTY_T);
    setModalOpen(true);
  }

  function openEditBroadcast(b: Record<string, unknown>) {
    setTab('broadcasts');
    setEditId(strField(b, 'id'));
    setBForm({
      title: strField(b, 'title'),
      message: strField(b, 'message'),
      severity: strField(b, 'severity', 'info'),
      audience: strField(b, 'audience', 'All'),
      startAt: strField(b, 'startAt'),
      endAt: strField(b, 'endAt'),
      isActive: Boolean(b.isActive ?? true),
    });
    setModalOpen(true);
  }

  function openEditTemplate(t: Record<string, unknown>) {
    setTab('templates');
    setEditId(strField(t, 'id'));
    setTForm({
      key: strField(t, 'key'),
      name: strField(t, 'name'),
      channel: strField(t, 'channel', 'Both'),
      subject: strField(t, 'subject'),
      body: strField(t, 'body'),
    });
    setModalOpen(true);
  }

  async function save() {
    if (tab === 'broadcasts') {
      if (!bForm.title.trim()) { pushToast('error', 'Banner title required'); return; }
      const res = await fetch('/api/admin/broadcasts', {
        method: editId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'broadcast', ...(editId ? { id: editId } : {}), ...bForm }),
      });
      if (!res.ok) { pushToast('error', 'Save failed'); return; }
    } else {
      if (!tForm.name.trim()) { pushToast('error', 'Template name required'); return; }
      const res = await fetch('/api/admin/broadcasts', {
        method: editId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'template', ...(editId ? { id: editId } : {}), ...tForm }),
      });
      if (!res.ok) { pushToast('error', 'Save failed'); return; }
    }
    pushToast('success', 'Saved successfully');
    setModalOpen(false);
    void load();
  }

  async function remove(id: string, kind: 'broadcast' | 'template') {
    await fetch(`/api/admin/broadcasts?id=${encodeURIComponent(id)}&kind=${kind}`, { method: 'DELETE' });
    if (kind === 'broadcast') setBroadcasts((prev) => prev.filter((x) => strField(x, 'id') !== id));
    else setTemplates((prev) => prev.filter((x) => strField(x, 'id') !== id));
    pushToast('success', 'Deleted');
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="space-y-1">
          <h1 className="flex items-center gap-2 text-base font-extrabold"><Megaphone className="h-5 w-5 text-amber-500" /> Broadcasts &amp; Notification Templates</h1>
          <CollectionBadge name="admin_broadcasts / admin_notif_templates" autoCreated={autoCreated} />
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={openNew} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white"><Plus className="h-3.5 w-3.5" /> {tab === 'broadcasts' ? 'New Banner' : 'New Template'}</button>
          <button type="button" onClick={() => void load()} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700"><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
        </div>
      </div>

      <div className="flex gap-2">
        <button type="button" onClick={() => setTab('broadcasts')} className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${tab === 'broadcasts' ? 'bg-indigo-600 text-white' : 'border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'}`}><Megaphone className="h-3.5 w-3.5" /> Broadcast Banners ({broadcasts.length})</button>
        <button type="button" onClick={() => setTab('templates')} className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${tab === 'templates' ? 'bg-indigo-600 text-white' : 'border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'}`}><Bell className="h-3.5 w-3.5" /> Notification Templates ({templates.length})</button>
      </div>

      {loading ? <div className="flex justify-center rounded-2xl border border-slate-200 bg-white p-10 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900"><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading...</div> : tab === 'broadcasts' ? (
        <div className="grid gap-3 md:grid-cols-2">
          {broadcasts.map((b) => {
            const id = strField(b, 'id');
            return (
              <div key={id} className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold">{strField(b, 'title')}</p>
                  <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-600">{strField(b, 'severity', 'info')} · {strField(b, 'audience', 'All')}</span>
                </div>
                <p className="text-xs text-slate-500">{strField(b, 'message')}</p>
                <div className="flex gap-1.5 pt-1">
                  <button type="button" onClick={() => openEditBroadcast(b)} className="rounded-lg border border-slate-200 p-1.5 dark:border-slate-700"><Edit3 className="h-3 w-3" /></button>
                  <button type="button" onClick={() => void remove(id, 'broadcast')} className="rounded-lg border border-rose-500/30 p-1.5 text-rose-500"><Trash2 className="h-3 w-3" /></button>
                </div>
              </div>
            );
          })}
          {broadcasts.length === 0 && <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-400 md:col-span-2 dark:border-slate-800 dark:bg-slate-900">No broadcast banners yet.</div>}
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {templates.map((t) => {
            const id = strField(t, 'id');
            return (
              <div key={id} className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold">{strField(t, 'name')}</p>
                  <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-600">{strField(t, 'channel', 'Both')}</span>
                </div>
                <p className="font-mono text-[10px] text-slate-400">key: {strField(t, 'key')}</p>
                <p className="text-xs text-slate-500 line-clamp-2">{strField(t, 'body')}</p>
                <div className="flex gap-1.5 pt-1">
                  <button type="button" onClick={() => openEditTemplate(t)} className="rounded-lg border border-slate-200 p-1.5 dark:border-slate-700"><Edit3 className="h-3 w-3" /></button>
                  <button type="button" onClick={() => void remove(id, 'template')} className="rounded-lg border border-rose-500/30 p-1.5 text-rose-500"><Trash2 className="h-3 w-3" /></button>
                </div>
              </div>
            );
          })}
          {templates.length === 0 && <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-400 md:col-span-2 dark:border-slate-800 dark:bg-slate-900">No notification templates yet.</div>}
        </div>
      )}

      <AdminModal open={modalOpen} title={tab === 'broadcasts' ? (editId ? 'Edit Banner' : 'New Broadcast Banner') : (editId ? 'Edit Template' : 'New Notification Template')} onClose={() => setModalOpen(false)}>
        {tab === 'broadcasts' ? (
          <div className="space-y-3 text-xs">
            <div><label className="mb-1 block font-semibold">Title *</label><input value={bForm.title} onChange={(e) => setBForm((f) => ({ ...f, title: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
            <div><label className="mb-1 block font-semibold">Message</label><textarea rows={3} value={bForm.message} onChange={(e) => setBForm((f) => ({ ...f, message: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="mb-1 block font-semibold">Severity</label><select value={bForm.severity} onChange={(e) => setBForm((f) => ({ ...f, severity: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"><option value="info">info</option><option value="warning">warning</option><option value="maintenance">maintenance</option></select></div>
              <div><label className="mb-1 block font-semibold">Audience</label><select value={bForm.audience} onChange={(e) => setBForm((f) => ({ ...f, audience: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"><option>All</option><option>Free</option><option>Paid</option></select></div>
              <div><label className="mb-1 block font-semibold">Start Date</label><input type="date" value={bForm.startAt} onChange={(e) => setBForm((f) => ({ ...f, startAt: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
              <div><label className="mb-1 block font-semibold">End Date</label><input type="date" value={bForm.endAt} onChange={(e) => setBForm((f) => ({ ...f, endAt: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
            </div>
            <label className="inline-flex items-center gap-2 font-semibold"><input type="checkbox" checked={bForm.isActive} onChange={(e) => setBForm((f) => ({ ...f, isActive: e.target.checked }))} /> Active</label>
          </div>
        ) : (
          <div className="space-y-3 text-xs">
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="mb-1 block font-semibold">Template Name *</label><input value={tForm.name} onChange={(e) => setTForm((f) => ({ ...f, name: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
              <div><label className="mb-1 block font-semibold">Key</label><input value={tForm.key} onChange={(e) => setTForm((f) => ({ ...f, key: e.target.value }))} placeholder="workflow_failed_alert" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-950" /></div>
            </div>
            <div><label className="mb-1 block font-semibold">Channel</label><select value={tForm.channel} onChange={(e) => setTForm((f) => ({ ...f, channel: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"><option>Both</option><option>Email</option><option>Telegram</option></select></div>
            <div><label className="mb-1 block font-semibold">Subject</label><input value={tForm.subject} onChange={(e) => setTForm((f) => ({ ...f, subject: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
            <div><label className="mb-1 block font-semibold">Body</label><textarea rows={4} value={tForm.body} onChange={(e) => setTForm((f) => ({ ...f, body: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          </div>
        )}
        <div className="mt-4 flex justify-end gap-2"><button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700">Cancel</button><button type="button" onClick={() => void save()} className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white">Save</button></div>
      </AdminModal>
    </div>
  );
}
