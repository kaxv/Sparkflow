'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Ban, CheckCircle2, Edit3, Loader2, RefreshCw, Search, Shield, Unlock, UserCheck, Users,
} from 'lucide-react';
import { useAdmin } from './AdminProvider';
import { AdminModal, fmtDateSafe, numField, strField } from './AdminUiHelpers';

export function AdminUsersClient() {
  const adminCtx = useAdmin();
  const [users, setUsers] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [form, setForm] = useState({
    role: 'user',
    plan: 'free',
    account_status: 'active',
    max_workflows: '',
    bonus_ops: '0',
    email_verified: false,
    admin_notes: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/users', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { users?: Record<string, unknown>[] };
      setUsers(Array.isArray(data.users) ? data.users : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        strField(u, 'email').toLowerCase().includes(q) ||
        strField(u, 'full_name').toLowerCase().includes(q) ||
        strField(u, 'plan').toLowerCase().includes(q)
    );
  }, [users, search]);

  function openEdit(u: Record<string, unknown>) {
    setEditing(u);
    setForm({
      role: strField(u, 'role', 'user'),
      plan: strField(u, 'plan', strField(u, 'plan_slug', 'free')),
      account_status: strField(u, 'account_status', u.is_blocked ? 'suspended' : 'active'),
      max_workflows: u.max_workflows !== null && u.max_workflows !== undefined ? String(u.max_workflows) : '',
      bonus_ops: String(numField(u, 'bonus_ops', 0)),
      email_verified: Boolean(u.email_verified),
      admin_notes: strField(u, 'admin_notes', ''),
    });
  }

  async function patchUser(id: string, patch: Record<string, unknown>) {
    setBusyId(id);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...patch }),
      });
      if (!res.ok) { adminCtx.pushToast('error', 'Failed to update user'); return; }
      setUsers((prev) => prev.map((u) => (strField(u, 'id') === id ? { ...u, ...patch } : u)));
      adminCtx.pushToast('success', 'User updated');
      setEditing(null);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h1 className="flex items-center gap-2 text-base font-extrabold"><Users className="h-5 w-5 text-indigo-500" /> User Management ({filtered.length})</h1>
          <p className="text-xs text-slate-500">Edit role, plan, workflow limits, bonus ops, verify, suspend, or impersonate users</p>
        </div>
        <button type="button" onClick={() => void load()} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold dark:border-slate-700">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-900">
        <Search className="h-3.5 w-3.5 text-slate-400" />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by email, name, or plan..." className="w-full bg-transparent outline-none" />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {loading ? (
          <div className="flex items-center justify-center p-10 text-sm text-slate-500"><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading users...</div>
        ) : (
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
              <tr><th className="px-4 py-2.5">User</th><th className="px-4 py-2.5">Role</th><th className="px-4 py-2.5">Plan</th><th className="px-4 py-2.5">Scenarios</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((u, i) => {
                const uid = strField(u, 'id', String(i));
                const email = strField(u, 'email', '');
                const fullName = strField(u, 'full_name', '—');
                const role = strField(u, 'role', 'user');
                const plan = strField(u, 'plan', strField(u, 'plan_slug', 'free'));
                const blocked = Boolean(u.is_blocked) || ['banned', 'suspended'].includes(strField(u, 'account_status').toLowerCase());
                return (
                  <tr key={uid}>
                    <td className="px-4 py-2.5">
                      <p className="font-semibold">{fullName}</p>
                      <p className="text-[10px] text-slate-400">{email}</p>
                    </td>
                    <td className="px-4 py-2.5"><span className="inline-flex items-center gap-1 font-mono text-[11px]"><Shield className="h-3 w-3 text-amber-500" /> {role}</span></td>
                    <td className="px-4 py-2.5 font-mono text-[11px] uppercase">{plan}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px]">{numField(u, 'active_scenarios')} / {numField(u, 'total_scenarios')}</td>
                    <td className="px-4 py-2.5">
                      {blocked
                        ? <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-500">Blocked</span>
                        : <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-600"><CheckCircle2 className="h-3 w-3" /> Active</span>}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex flex-wrap gap-1.5">
                        <button type="button" onClick={() => openEdit(u)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold dark:border-slate-700"><Edit3 className="h-3 w-3" /> Edit</button>
                        <button type="button" disabled={busyId === uid} onClick={() => void patchUser(uid, { is_blocked: !blocked, account_status: !blocked ? 'suspended' : 'active' })}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold dark:border-slate-700">
                          {blocked ? <Unlock className="h-3 w-3 text-emerald-500" /> : <Ban className="h-3 w-3 text-rose-500" />}
                          {blocked ? 'Unblock' : 'Block'}
                        </button>
                        <button type="button" onClick={() => adminCtx.startImpersonation({ uid, email, name: fullName })}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                          <UserCheck className="h-3 w-3" /> Impersonate
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">No users found in Firestore.</td></tr>}
            </tbody>
          </table>
        )}
      </div>

      <AdminModal open={Boolean(editing)} title={`Manage User — ${strField(editing, 'email')}`} onClose={() => setEditing(null)}>
        {editing && (
          <div className="space-y-3 text-xs">
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block font-semibold">Role</label>
                <select value={form.role} onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950">
                  <option value="user">user</option>
                  <option value="admin">admin</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold">Plan</label>
                <select value={form.plan} onChange={(e) => setForm((f) => ({ ...f, plan: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950">
                  <option value="free">Free</option>
                  <option value="starter">Starter</option>
                  <option value="pro">Pro</option>
                  <option value="team">Team</option>
                  <option value="enterprise">Enterprise</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold">Account Status</label>
                <select value={form.account_status} onChange={(e) => setForm((f) => ({ ...f, account_status: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950">
                  <option value="active">active</option>
                  <option value="suspended">suspended</option>
                  <option value="banned">banned</option>
                </select>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold">Max Workflows Override (blank = global default)</label>
                <input type="number" value={form.max_workflows} onChange={(e) => setForm((f) => ({ ...f, max_workflows: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Bonus Ops Credit</label>
                <input type="number" value={form.bonus_ops} onChange={(e) => setForm((f) => ({ ...f, bonus_ops: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
              </div>
            </div>
            <label className="inline-flex items-center gap-2 font-semibold">
              <input type="checkbox" checked={form.email_verified} onChange={(e) => setForm((f) => ({ ...f, email_verified: e.target.checked }))} />
              Manually Verified Email
            </label>
            <div>
              <label className="mb-1 block font-semibold">Internal Admin Notes</label>
              <textarea rows={2} value={form.admin_notes} onChange={(e) => setForm((f) => ({ ...f, admin_notes: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <div className="text-[11px] text-slate-400">Joined: {fmtDateSafe(editing.created_at)}</div>
            <div className="flex flex-wrap justify-between gap-2 pt-2">
              <button type="button" onClick={() => void patchUser(strField(editing, 'id'), { force_logout: true })} className="rounded-xl border border-amber-500/40 px-3 py-2 font-semibold text-amber-600">Force Logout Flag</button>
              <div className="flex gap-2">
                <button type="button" onClick={() => setEditing(null)} className="rounded-xl border border-slate-200 px-3 py-2 font-semibold dark:border-slate-700">Cancel</button>
                <button type="button" disabled={busyId === strField(editing, 'id')} onClick={() => void patchUser(strField(editing, 'id'), {
                  role: form.role,
                  plan: form.plan,
                  account_status: form.account_status,
                  is_blocked: form.account_status !== 'active',
                  max_workflows: form.max_workflows.trim() === '' ? null : Number(form.max_workflows),
                  bonus_ops: Number(form.bonus_ops || 0),
                  email_verified: form.email_verified,
                  admin_notes: form.admin_notes,
                })} className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white">Save User</button>
              </div>
            </div>
          </div>
        )}
      </AdminModal>
    </div>
  );
}
