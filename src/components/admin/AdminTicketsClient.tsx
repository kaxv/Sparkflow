'use client';
import { useState } from 'react';
import { AlertTriangle, Send } from 'lucide-react';
import type { AdminSupportTicket } from '@/lib/admin-types';
import { useAdmin } from './AdminProvider';
import { CustomSelect } from '@/components/CustomSelect';

export function AdminTicketsClient() {
  const { tickets, updateAdminState, recordAudit, pushToast } = useAdmin();
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedId, setSelectedId] = useState<string>(tickets[0]?.id || '');
  const [reply, setReply] = useState('');

  const filtered = tickets.filter((t) => statusFilter === 'all' || t.status === statusFilter);
  const active = tickets.find((t) => t.id === selectedId) ?? filtered[0] ?? null;

  function sendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!active || !reply.trim()) return;
    const msg = { sender: 'staff' as const, author: 'Super Admin', text: reply.trim(), time: 'Just now' };
    updateAdminState((p) => ({
      ...p,
      tickets: p.tickets.map((t) => (t.id === active.id ? { ...t, messages: [...t.messages, msg], updatedAt: 'Just now', status: 'In Progress' } : t)),
    }));
    recordAudit('ticket.replied', active.id, null, { preview: reply.trim().slice(0, 60) });
    pushToast('success', `Reply sent to ${active.userEmail}`);
    setReply('');
  }

  function changeStatus(t: AdminSupportTicket, next: AdminSupportTicket['status']) {
    updateAdminState((p) => ({ ...p, tickets: p.tickets.map((x) => (x.id === t.id ? { ...x, status: next } : x)) }));
    recordAudit('ticket.status_changed', t.id, { status: t.status }, { status: next });
    pushToast('info', `${t.id} → ${next}`);
  }

  return (
    <div className="mx-auto grid max-w-[1440px] gap-4 lg:grid-cols-12">
      <div className="lg:col-span-4 space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <CustomSelect compact value={statusFilter} onChange={setStatusFilter} options={['all', 'Open', 'In Progress', 'Resolved']} />
        <div className="space-y-2">
          {filtered.map((t) => (
            <button key={t.id} type="button" onClick={() => setSelectedId(t.id)} className={`w-full rounded-xl border p-3 text-left text-xs transition ${active?.id === t.id ? 'border-amber-500 bg-amber-500/10' : 'border-slate-100 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/40'}`}>
              <div className="flex justify-between gap-2"><span className="font-mono font-bold text-amber-600">{t.id}</span><span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold dark:bg-slate-800">{t.status}</span></div>
              <p className="mt-1 font-bold">{t.subject}</p>
              <p className="truncate text-[10px] text-slate-400">{t.userEmail} · {t.plan}</p>
            </button>
          ))}
        </div>
      </div>

      <div className="lg:col-span-8 space-y-4">
        {active ? (
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-bold">{active.id} — {active.subject}</h3>
                <p className="text-[11px] text-slate-500">{active.userName} ({active.userEmail}) · {active.workspaceName} · <b>{active.plan}</b></p>
                <p className="text-[10px] text-slate-400">{active.activeLimits}</p>
              </div>
              <CustomSelect compact className="w-36" value={active.status} onChange={(v) => changeStatus(active, v as AdminSupportTicket['status'])} options={['Open', 'In Progress', 'Resolved']} />
            </div>

            {active.recentFailedRuns.length > 0 && (
              <div className="space-y-1.5 rounded-xl border border-rose-500/30 bg-rose-500/5 p-3 text-xs">
                <p className="flex items-center gap-1.5 font-bold text-rose-600 dark:text-rose-400"><AlertTriangle className="h-3.5 w-3.5" /> Linked Recent Failed Executions</p>
                {active.recentFailedRuns.map((fr) => (
                  <p key={fr.id} className="font-mono text-[10px] text-slate-600 dark:text-slate-300">[{fr.time}] <b>{fr.scenario}:</b> {fr.error}</p>
                ))}
              </div>
            )}

            <div className="space-y-2.5">
              {active.messages.map((m, idx) => (
                <div key={idx} className={`rounded-xl p-3 text-xs ${m.sender === 'staff' ? 'ml-6 border border-amber-500/30 bg-amber-500/10' : 'mr-6 border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950'}`}>
                  <div className="flex justify-between text-[10px] text-slate-400"><b>{m.author}</b><span>{m.time}</span></div>
                  <p className="mt-1">{m.text}</p>
                </div>
              ))}
            </div>

            <form onSubmit={sendReply} className="flex gap-2">
              <input value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Type staff response..." className="flex-1 rounded-xl border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
              <button type="submit" className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950"><Send className="h-3.5 w-3.5" /> Reply</button>
            </form>
          </div>
        ) : (
          <div className="rounded-2xl border p-12 text-center text-xs text-slate-400 dark:border-slate-800">Select a ticket to view conversation and linked logs.</div>
        )}
      </div>
    </div>
  );
}
