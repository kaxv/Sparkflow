'use client';
import { useMemo, useState } from 'react';
import {
  Ban, CheckCircle2, Eye, Gift, LogOut, Save, Search, ShieldCheck,
  Trash2, UserCheck, UserCog, X,
} from 'lucide-react';
import type { Profile } from '@/lib/types';
import { AdminConfirmDialog } from './admin/AdminConfirmDialog';
import { useAdmin } from './admin/AdminProvider';
import { CustomSelect } from './CustomSelect';

export function AdminUsersClient({
  initialUsers,
  initialMaxUsers,
  initialAllowSignups,
}: {
  initialUsers: Profile[];
  initialMaxUsers: number | null;
  initialAllowSignups: boolean;
}) {
  const { hasPerm, startImpersonation, recordAudit, pushToast } = useAdmin();
  const [users, setUsers] = useState<Profile[]>(initialUsers);
  const [maxUsers, setMaxUsers] = useState(initialMaxUsers === null ? '' : String(initialMaxUsers));
  const [allowSignups, setAllowSignups] = useState(initialAllowSignups);
  const [savingCap, setSavingCap] = useState(false);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [drafts, setDrafts] = useState<Record<string, { role: string; max: string }>>(() => {
    const map: Record<string, { role: string; max: string }> = {};
    for (const u of initialUsers) {
      map[u.id] = { role: u.role, max: u.max_workflows === null || u.max_workflows === undefined ? '' : String(u.max_workflows) };
    }
    return map;
  });
  const [savingId, setSavingId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const [drawerUser, setDrawerUser] = useState<Profile | null>(null);
  const [bonusOpsInput, setBonusOpsInput] = useState('5000');
  const [notesInput, setNotesInput] = useState('');
  const [confirmAction, setConfirmAction] = useState<{ kind: 'ban' | 'delete' | 'impersonate'; user: Profile } | null>(null);

  const canEdit = hasPerm('users.edit');
  const canBan = hasPerm('users.ban');
  const canImpersonate = hasPerm('users.impersonate');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter === 'blocked' && !u.is_blocked) return false;
      if (roleFilter === 'banned' && u.account_status !== 'banned') return false;
      if ((roleFilter === 'admin' || roleFilter === 'user') && u.role !== roleFilter) return false;
      if (!q) return true;
      return u.email.toLowerCase().includes(q) || (u.full_name || '').toLowerCase().includes(q) || u.id.toLowerCase().includes(q);
    });
  }, [users, search, roleFilter]);

  async function saveRegCap() {
    setSavingCap(true); setMsg(null);
    const res = await fetch('/api/admin/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ allow_public_signups: allowSignups, max_registered_users: maxUsers.trim() === '' ? null : Number(maxUsers) }),
    });
    setSavingCap(false);
    setMsg(res.ok ? 'Registration limit updated!' : 'Failed to update registration limit.');
    if (res.ok) recordAudit('registration.cap_updated', 'system_settings/global', null, { allowSignups, maxUsers: maxUsers || 'Unlimited' });
  }

  async function patchUser(userId: string, body: Record<string, unknown>, label: string) {
    setSavingId(userId); setMsg(null);
    const res = await fetch('/api/admin/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, ...body }),
    });
    setSavingId(null);
    const data = (await res.json().catch(() => ({}))) as Profile & { error?: string };
    if (res.ok) {
      setUsers((prev) => prev.map((x) => (x.id === userId ? data : x)));
      setDrawerUser((prev) => (prev?.id === userId ? data : prev));
      setMsg(label);
      pushToast('success', label, data.email);
    } else {
      setMsg(data.error || 'Update failed.');
      pushToast('error', data.error || 'Update failed.');
    }
  }

  async function runConfirmed() {
    if (!confirmAction) return;
    const { kind, user } = confirmAction;
    setConfirmAction(null);
    if (kind === 'impersonate') {
      startImpersonation({ uid: user.id, email: user.email, name: user.full_name || user.email });
    } else if (kind === 'ban') {
      await patchUser(user.id, { account_status: 'banned', is_blocked: true }, `Banned ${user.email}`);
    } else if (kind === 'delete') {
      const res = await fetch(`/api/admin/users?id=${encodeURIComponent(user.id)}`, { method: 'DELETE' });
      if (res.ok) {
        setUsers((prev) => prev.filter((x) => x.id !== user.id));
        if (drawerUser?.id === user.id) setDrawerUser(null);
        pushToast('info', 'User Profile Deleted', user.email);
      } else {
        pushToast('error', 'Cannot delete this user');
      }
    }
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      {/* Preserved Registration Limit Control Card */}
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-amber-400/40 bg-amber-50/40 p-4 dark:bg-amber-950/10">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-700 dark:text-amber-300">
            <ShieldCheck className="h-4 w-4" />
            User Registration Limit ({users.length} / {maxUsers.trim() ? maxUsers : 'Unlimited'})
          </div>
          <button type="button" disabled={!canEdit} onClick={() => setAllowSignups((v) => !v)} className="flex items-center gap-2 text-xs disabled:opacity-50">
            <span className={`h-4 w-7 rounded-full p-0.5 ${allowSignups ? 'bg-emerald-500' : 'bg-slate-400'}`}>
              <span className={`block h-3 w-3 rounded-full bg-white transition-transform ${allowSignups ? 'translate-x-3' : 'translate-x-0'}`} />
            </span>
            {allowSignups ? 'Public Signups OPEN' : 'Public Signups CLOSED'}
          </button>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label className="block text-[10px] font-medium text-slate-500">Max Total Registered Users (e.g. 1 = owner only)</label>
            <input type="number" min={1} value={maxUsers} onChange={(e) => setMaxUsers(e.target.value)} placeholder="Unlimited" className="mt-1 w-44 rounded-lg border bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950" />
          </div>
          <button type="button" disabled={savingCap || !canEdit} onClick={() => void saveRegCap()} className="rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-600 disabled:opacity-50">
            {savingCap ? 'Saving...' : 'Save Limit'}
          </button>
        </div>
      </div>

      {msg && <p className="text-xs font-medium text-emerald-500">{msg}</p>}

      {/* Search & Filter */}
      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search users by email, name, or UID..." className="w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900" />
        </div>
        <CustomSelect
          compact className="w-44" value={roleFilter} onChange={setRoleFilter}
          options={[
            { label: 'All Users', value: 'all' },
            { label: 'Platform Admins', value: 'admin' },
            { label: 'Regular Users', value: 'user' },
            { label: 'Suspended / Blocked', value: 'blocked' },
            { label: 'Banned Only', value: 'banned' },
          ]}
        />
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full min-w-[820px] text-left text-xs">
          <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
            <tr>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Max Workflows</th>
              <th className="px-4 py-3">Bonus Ops</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((u) => {
              const d = drafts[u.id] ?? { role: u.role, max: '' };
              const statusLabel = u.account_status === 'banned' ? 'Banned' : u.is_blocked ? 'Suspended' : 'Active';
              return (
                <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-2.5">
                    <p className="font-bold">{u.full_name || '—'}</p>
                    <p className="text-[11px] text-slate-400">{u.email}</p>
                  </td>
                  <td className="px-4 py-2.5 w-28">
                    <CustomSelect compact disabled={!canEdit} value={d.role} onChange={(v) => setDrafts((p) => ({ ...p, [u.id]: { ...d, role: v } }))} options={[{ label: 'User', value: 'user' }, { label: 'Admin', value: 'admin' }]} />
                  </td>
                  <td className="px-4 py-2.5">
                    <input type="number" min={1} disabled={!canEdit} value={d.max} placeholder="Unlimited" onChange={(e) => setDrafts((p) => ({ ...p, [u.id]: { ...d, max: e.target.value } }))} className="w-24 rounded-lg border px-2 py-1 text-xs disabled:opacity-40 dark:border-slate-700 dark:bg-slate-950" />
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[11px] text-indigo-600 dark:text-indigo-400">{Number(u.bonus_operations || 0).toLocaleString()}</td>
                  <td className="px-4 py-2.5">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${statusLabel === 'Active' ? 'bg-emerald-500/15 text-emerald-600' : 'bg-rose-500/15 text-rose-500'}`}>
                      {statusLabel}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-1">
                    <button type="button" onClick={() => { setDrawerUser(u); setNotesInput(u.admin_notes || ''); }} className="rounded-lg border p-1.5 text-slate-500 hover:border-amber-500 dark:border-slate-700" title="View User Drawer">
                      <Eye className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" disabled={savingId === u.id || !canEdit} onClick={() => void patchUser(u.id, { role: d.role, max_workflows: d.max.trim() === '' ? null : Number(d.max) }, `Saved ${u.email}`)} className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[10px] font-semibold text-white disabled:opacity-40">
                      <Save className="h-3 w-3" /> Save
                    </button>
                    <button type="button" disabled={!canImpersonate} onClick={() => setConfirmAction({ kind: 'impersonate', user: u })} title="Audited Impersonate (Login as User)" className="rounded-lg border p-1.5 text-sky-500 disabled:opacity-30 dark:border-slate-700">
                      <UserCog className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" disabled={!canBan} title={u.is_blocked ? 'Unblock / Activate' : 'Suspend'} onClick={() => void patchUser(u.id, { is_blocked: !u.is_blocked }, `${u.is_blocked ? 'Activated' : 'Suspended'} ${u.email}`)} className="rounded-lg border p-1.5 text-amber-500 disabled:opacity-30 dark:border-slate-700">
                      {u.is_blocked ? <UserCheck className="h-3.5 w-3.5" /> : <Ban className="h-3.5 w-3.5" />}
                    </button>
                    <button type="button" disabled={!canBan} title="Delete Profile" onClick={() => setConfirmAction({ kind: 'delete', user: u })} className="rounded-lg border p-1.5 text-rose-500 disabled:opacity-30 dark:border-slate-700">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* User Detail Slide-Over Drawer */}
      {drawerUser && (
        <div className="fixed inset-0 z-[130] flex justify-end bg-black/55" onMouseDown={(e) => { if (e.target === e.currentTarget) setDrawerUser(null); }}>
          <div className="flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase text-amber-500">User Detail Drawer</p>
                <h3 className="truncate text-sm font-bold">{drawerUser.full_name || drawerUser.email}</h3>
                <p className="truncate font-mono text-[10px] text-slate-400">UID: {drawerUser.id}</p>
              </div>
              <button type="button" onClick={() => setDrawerUser(null)}><X className="h-4 w-4 text-slate-400" /></button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800"><p className="text-[10px] text-slate-400">Email Verified</p><p className="font-bold">{drawerUser.email_verified ? 'Verified' : 'Pending / Unverified'}</p></div>
                <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800"><p className="text-[10px] text-slate-400">Bonus Operations</p><p className="font-mono font-bold text-indigo-500">{Number(drawerUser.bonus_operations || 0).toLocaleString()}</p></div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={!canEdit} onClick={() => void patchUser(drawerUser.id, { email_verified: true }, `Verified ${drawerUser.email}`)} className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-semibold text-emerald-600">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Manual Verify Email
                </button>
                <button type="button" disabled={!canEdit} onClick={() => void patchUser(drawerUser.id, { force_logout: true }, `Force logout triggered for ${drawerUser.email}`)} className="inline-flex items-center gap-1 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-[11px] font-semibold text-amber-600">
                  <LogOut className="h-3.5 w-3.5" /> Force Logout
                </button>
                <button type="button" disabled={!canBan} onClick={() => setConfirmAction({ kind: 'ban', user: drawerUser })} className="inline-flex items-center gap-1 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-[11px] font-semibold text-rose-500">
                  <Ban className="h-3.5 w-3.5" /> Ban User
                </button>
              </div>

              <div className="space-y-2 rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
                <p className="font-bold flex items-center gap-1.5"><Gift className="h-3.5 w-3.5 text-indigo-500" /> Grant Bonus Operations Credit</p>
                <div className="flex gap-2">
                  <input type="number" min={100} step={500} value={bonusOpsInput} onChange={(e) => setBonusOpsInput(e.target.value)} className="flex-1 rounded-lg border px-2.5 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950" />
                  <button type="button" disabled={!canEdit} onClick={() => void patchUser(drawerUser.id, { bonus_ops: Number(bonusOpsInput) || 0 }, `Granted +${bonusOpsInput} ops`)} className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white">Grant</button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-bold">Internal Admin Notes</label>
                <textarea rows={4} value={notesInput} onChange={(e) => setNotesInput(e.target.value)} placeholder="Private support/compliance notes (never visible to user)..." className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs outline-none dark:border-slate-700 dark:bg-slate-950" />
                <button type="button" disabled={!canEdit} onClick={() => void patchUser(drawerUser.id, { admin_notes: notesInput }, 'Admin note saved')} className="rounded-xl bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-slate-950">Save Note</button>
              </div>
            </div>
          </div>
        </div>
      )}

      <AdminConfirmDialog
        open={Boolean(confirmAction)}
        title={
          confirmAction?.kind === 'impersonate'
            ? 'Start Audited Impersonation?'
            : confirmAction?.kind === 'ban'
              ? 'Permanently Ban User?'
              : 'Delete User Profile?'
        }
        message={
          confirmAction?.kind === 'impersonate'
            ? `This logs a mandatory Admin Audit entry while inspecting diagnostics for ${confirmAction.user.email}.`
            : confirmAction?.kind === 'ban'
              ? `Banning ${confirmAction.user.email} immediately blocks sign-in and pauses access.`
              : `Deleting ${confirmAction?.user.email} permanently removes their Firestore profile.`
        }
        requireText={confirmAction?.kind === 'ban' ? 'BAN' : confirmAction?.kind === 'delete' ? 'DELETE' : undefined}
        destructive={confirmAction?.kind !== 'impersonate'}
        confirmLabel={confirmAction?.kind === 'impersonate' ? 'Start Impersonation' : confirmAction?.kind === 'ban' ? 'Ban Account' : 'Delete Profile'}
        onConfirm={() => void runConfirmed()}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}
