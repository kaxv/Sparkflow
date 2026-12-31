'use client';

import { useCallback, useEffect, useState } from 'react';
import { LifeBuoy, Loader2, Plus, RefreshCw, Send, Trash2 } from 'lucide-react';
import { useAdmin } from './AdminProvider';
import { AdminModal, CollectionBadge, fmtDateSafe, strField } from './AdminUiHelpers';

const EMPTY = { subject: '', userName: '', userEmail: '', priority: 'Normal', status: 'Open', initialMessage: '' };

export function AdminTicketsClient() {
  const { pushToast, adminEmail } = useAdmin();
  const [items, setItems] = useState<Record<string, unknown>[]>([]);
  const [autoCreated, setAutoCreated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [activeTicket, setActiveTicket] = useState<Record<string, unknown> | null>(null);
  const [replyText, setReplyText] = useState('');
  const [form, setForm] = useState(EMPTY);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/tickets', { cache: 'no-store' });
      if (!res.ok) return;
      const d = (await res.json()) as { items?: Record<string, unknown>[]; collectionStatus?: { autoCreated?: boolean } };
      setItems(Array.isArray(d.items) ? d.items : []);
      setAutoCreated(Boolean(d.collectionStatus?.autoCreated));
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function createTicket() {
    if (!form.subject.trim()) { pushToast('error', 'Subject required'); return; }
    const messages = form.initialMessage.trim()
      ? [{ sender: 'user', author: form.userName || form.userEmail || 'User', text: form.initialMessage.trim(), time: new Date().toISOString() }]
      : [];
    const res = await fetch('/api/admin/tickets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subject: form.subject.trim(), userName: form.userName.trim(), userEmail: form.userEmail.trim(), priority: form.priority, status: form.status, messages }),
    });
    if (!res.ok) { pushToast('error', 'Failed to create ticket'); return; }
    pushToast('success', 'Ticket created');
    setModalOpen(false);
    setForm(EMPTY);
    void load();
  }

  async function sendReply() {
    if (!activeTicket || !replyText.trim()) return;
    const id = strField(activeTicket, 'id');
    const prevMsgs = Array.isArray(activeTicket.messages) ? activeTicket.messages : [];
    const nextMsgs = [...prevMsgs, { sender: 'staff', author: adminEmail || 'Admin', text: replyText.trim(), time: new Date().toISOString() }];
    const res = await fetch('/api/admin/tickets', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, messages: nextMsgs, status: 'In Progress' }),
    });
    if (!res.ok) { pushToast('error', 'Reply failed'); return; }
    const updated = { ...activeTicket, messages: nextMsgs, status: 'In Progress' };
    setActiveTicket(updated);
    setItems((prev) => prev.map((x) => (strField(x, 'id') === id ? updated : x)));
    setReplyText('');
    pushToast('success', 'Reply sent');
  }

  async function updateStatus(id: string, status: string) {
    await fetch('/api/admin/tickets', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, status }) });
    setItems((prev) => prev.map((x) => (strField(x, 'id') === id ? { ...x, status } : x)));
    if (activeTicket && strField(activeTicket, 'id') === id) setActiveTicket({ ...activeTicket, status });
    pushToast('success', `Ticket marked ${status}`);
  }

  async function remove(id: string) {
    await fetch(`/api/admin/tickets?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    setItems((prev) => prev.filter((x) => strField(x, 'id') !== id));
    if (activeTicket && strField(activeTicket, 'id') === id) setActiveTicket(null);
    pushToast('success', 'Ticket deleted');
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="space-y-1">
          <h1 className="flex items-center gap-2 text-base font-extrabold"><LifeBuoy className="h-5 w-5 text-rose-500" /> Support Tickets ({items.length})</h1>
          <CollectionBadge name="admin_tickets" autoCreated={autoCreated} />
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setModalOpen(true)} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white"><Plus className="h-3.5 w-3.5" /> New Ticket</button>
          <button type="button" onClick={() => void load()} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700"><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {loading ? <div className="flex justify-center p-10 text-sm text-slate-500"><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading tickets...</div> : (
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
              <tr><th className="px-4 py-2.5">Subject</th><th className="px-4 py-2.5">User</th><th className="px-4 py-2.5">Priority</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((t) => {
                const id = strField(t, 'id');
                return (
                  <tr key={id}>
                    <td className="px-4 py-2.5 font-semibold"><button type="button" onClick={() => setActiveTicket(t)} className="hover:text-indigo-500 hover:underline text-left">{strField(t, 'subject')}</button></td>
                    <td className="px-4 py-2.5 text-[11px]">{strField(t, 'userEmail', strField(t, 'userName', '—'))}</td>
                    <td className="px-4 py-2.5 text-[11px] font-bold">{strField(t, 'priority', 'Normal')}</td>
                    <td className="px-4 py-2.5">
                      <select value={strField(t, 'status', 'Open')} onChange={(e) => void updateStatus(id, e.target.value)} className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-bold dark:border-slate-700 dark:bg-slate-950">
                        <option>Open</option><option>In Progress</option><option>Resolved</option>
                      </select>
                    </td>
                    <td className="px-4 py-2.5"><div className="flex gap-1.5"><button type="button" onClick={() => setActiveTicket(t)} className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold dark:border-slate-700">Open</button><button type="button" onClick={() => void remove(id)} className="rounded-lg border border-rose-500/30 p-1.5 text-rose-500"><Trash2 className="h-3 w-3" /></button></div></td>
                  </tr>
                );
              })}
              {items.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">No support tickets yet.</td></tr>}
            </tbody>
          </table>
        )}
      </div>

      <AdminModal open={modalOpen} title="Create Support Ticket" onClose={() => setModalOpen(false)}>
        <div className="space-y-3 text-xs">
          <div><label className="mb-1 block font-semibold">Subject *</label><input value={form.subject} onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="mb-1 block font-semibold">User Email</label><input value={form.userEmail} onChange={(e) => setForm((f) => ({ ...f, userEmail: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
            <div><label className="mb-1 block font-semibold">Priority</label><select value={form.priority} onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"><option>Low</option><option>Normal</option><option>High</option><option>Urgent</option></select></div>
          </div>
          <div><label className="mb-1 block font-semibold">Message</label><textarea rows={3} value={form.initialMessage} onChange={(e) => setForm((f) => ({ ...f, initialMessage: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-3 py-2 font-semibold dark:border-slate-700">Cancel</button><button type="button" onClick={() => void createTicket()} className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white">Create</button></div>
        </div>
      </AdminModal>

      <AdminModal open={Boolean(activeTicket)} title={`Ticket — ${strField(activeTicket, 'subject')}`} onClose={() => setActiveTicket(null)}>
        {activeTicket && (
          <div className="space-y-3 text-xs">
            <div className="max-h-64 space-y-2 overflow-y-auto rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
              {(Array.isArray(activeTicket.messages) ? (activeTicket.messages as Record<string, unknown>[]) : []).map((m, idx) => (
                <div key={idx} className={`rounded-xl p-2.5 ${strField(m, 'sender') === 'staff' ? 'bg-indigo-600/15' : 'bg-white dark:bg-slate-900'}`}>
                  <p className="text-[10px] font-bold text-slate-400">{strField(m, 'author')} · {fmtDateSafe(m.time)}</p>
                  <p className="mt-0.5">{strField(m, 'text')}</p>
                </div>
              ))}
              {(!Array.isArray(activeTicket.messages) || activeTicket.messages.length === 0) && <p className="text-center text-slate-400">No messages yet.</p>}
            </div>
            <div className="flex gap-2">
              <input value={replyText} onChange={(e) => setReplyText(e.target.value)} placeholder="Type admin reply..." className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
              <button type="button" onClick={() => void sendReply()} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white"><Send className="h-3.5 w-3.5" /> Reply</button>
            </div>
          </div>
        )}
      </AdminModal>
    </div>
  );
}
