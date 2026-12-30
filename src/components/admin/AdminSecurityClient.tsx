'use client';
import { useEffect, useState } from 'react';
import { Ban, ShieldAlert, Trash2 } from 'lucide-react';
import type { BlockedIpDoc } from '@/lib/ip-security';
import { useAdmin } from './AdminProvider';

export function AdminSecurityClient() {
  const { pushToast } = useAdmin();
  const [blockedIps, setBlockedIps] = useState<BlockedIpDoc[]>([]);
  const [newIp, setNewIp] = useState('');
  const [reason, setReason] = useState('');
  const [permanent, setPermanent] = useState(true);

  async function loadIps() {
    const res = await fetch('/api/admin/security/blocked-ips');
    if (res.ok) setBlockedIps(await res.json());
  }

  useEffect(() => {
    void loadIps();
  }, []);

  async function addBlock(e: React.FormEvent) {
    e.preventDefault();
    if (!newIp.trim()) return;
    const res = await fetch('/api/admin/security/blocked-ips', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ip: newIp.trim(), reason: reason.trim(), permanent }),
    });
    if (res.ok) {
      pushToast('warning', `Blocked IP ${newIp.trim()}`);
      setNewIp('');
      setReason('');
      void loadIps();
    }
  }

  async function unblock(ip: string) {
    const res = await fetch(`/api/admin/security/blocked-ips?ip=${encodeURIComponent(ip)}`, { method: 'DELETE' });
    if (res.ok) {
      pushToast('success', `Unblocked ${ip}`);
      void loadIps();
    }
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      <div className="rounded-2xl border border-rose-500/30 bg-rose-500/5 p-5">
        <h2 className="flex items-center gap-2 text-base font-bold text-rose-600 dark:text-rose-400">
          <ShieldAlert className="h-5 w-5" /> Z+ IP Firewall & Auto-Block Control
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Any IP with 5+ failed login attempts in 15 min or SQLi/XSS attack patterns is automatically blocked in Firestore.
        </p>
      </div>

      <form onSubmit={(e) => void addBlock(e)} className="grid gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
        <input value={newIp} onChange={(e) => setNewIp(e.target.value)} placeholder="IP Address (e.g. 203.0.113.10)" className="rounded-xl border px-3 py-2 font-mono text-xs sm:col-span-3 dark:border-slate-700 dark:bg-slate-950" />
        <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason for blocking..." className="rounded-xl border px-3 py-2 text-xs sm:col-span-5 dark:border-slate-700 dark:bg-slate-950" />
        <label className="flex items-center gap-1.5 text-xs sm:col-span-2">
          <input type="checkbox" checked={permanent} onChange={(e) => setPermanent(e.target.checked)} /> Permanent
        </label>
        <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-xl bg-rose-600 px-3 py-2 text-xs font-bold text-white sm:col-span-2">
          <Ban className="h-3.5 w-3.5" /> Block IP
        </button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full min-w-[680px] text-left text-xs">
          <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
            <tr><th className="px-4 py-3">IP Address</th><th className="px-4 py-3">Reason</th><th className="px-4 py-3">Attempts</th><th className="px-4 py-3">Expires</th><th className="px-4 py-3 text-right">Action</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {blockedIps.map((b) => (
              <tr key={b.id}>
                <td className="px-4 py-3 font-mono font-bold text-rose-500">{b.ip}</td>
                <td className="px-4 py-3">{b.reason}</td>
                <td className="px-4 py-3 font-mono">{b.attempts}</td>
                <td className="px-4 py-3 text-[11px] text-slate-400">{b.expires_at ? new Date(b.expires_at).toLocaleString('en-IN') : 'Permanent'}</td>
                <td className="px-4 py-3 text-right">
                  <button type="button" onClick={() => void unblock(b.ip)} className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 px-2.5 py-1 text-[11px] font-semibold text-emerald-600">
                    <Trash2 className="h-3 w-3" /> Unblock
                  </button>
                </td>
              </tr>
            ))}
            {blockedIps.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-400">No blocked IPs in Firestore right now.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
