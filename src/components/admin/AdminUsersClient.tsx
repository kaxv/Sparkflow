'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2, RefreshCw, Shield, Users } from 'lucide-react';
import type { Profile } from '@/lib/types';
import { useAdmin } from './AdminProvider';

export function AdminUsersClient() {
  const adminCtx = useAdmin();
  const [users, setUsers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/users', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { users?: Profile[] };
      setUsers(Array.isArray(data.users) ? data.users : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function patchUser(id: string, patch: Partial<Profile>) {
    setBusyId(id);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...patch }),
      });
      if (!res.ok) { adminCtx?.pushToast?.('error', 'Failed to update user'); return; }
      setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, ...patch } : u)));
      adminCtx?.recordAudit?.('user.updated', `profiles/${id}`, null, patch);
      adminCtx?.pushToast?.('success', 'User updated');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <h1 className="flex items-center gap-2 text-base font-extrabold"><Users className="h-5 w-5 text-indigo-500" /> Users ({users.length})</h1>
        <button type="button" onClick={() => void load()} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold dark:border-slate-700">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {loading ? (
          <div className="flex items-center justify-center p-10 text-sm text-slate-500"><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading users...</div>
        ) : (
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
              <tr><th className="px-4 py-2.5">User</th><th className="px-4 py-2.5">Role</th><th className="px-4 py-2.5">Plan</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-2.5"><p className="font-semibold">{u.full_name || '—'}</p><p className="text-[10px] text-slate-400">{u.email}</p></td>
                  <td className="px-4 py-2.5"><span className="inline-flex items-center gap-1 font-mono text-[11px]"><Shield className="h-3 w-3 text-amber-500" /> {u.role || 'user'}</span></td>
                  <td className="px-4 py-2.5 font-mono text-[11px]">
                  {String((u as unknown as Record<string, unknown>).plan || (u as unknown as Record<string, unknown>).plan_slug || 'free')}
                  </td>
                  <td className="px-4 py-2.5">{u.is_blocked ? <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-500">Blocked</span> : <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-600">Active</span>}</td>
                  <td className="px-4 py-2.5">
                    <button type="button" disabled={busyId === u.id} onClick={() => void patchUser(u.id, { is_blocked: !u.is_blocked, account_status: !u.is_blocked ? 'suspended' : 'active' })}
                      className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold dark:border-slate-700">
                      {u.is_blocked ? 'Unblock' : 'Block'}
                    </button>
                  </td>
                </tr>
              ))}
              {users.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">No users found in Firestore.</td></tr>}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
