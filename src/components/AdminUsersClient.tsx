'use client';
import { useMemo, useState } from 'react';
import { Ban, Save, Search, ShieldCheck, Trash2, UserCheck } from 'lucide-react';
import type { Profile } from '@/lib/types';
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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter === 'blocked' && !u.is_blocked) return false;
      if ((roleFilter === 'admin' || roleFilter === 'user') && u.role !== roleFilter) return false;
      if (!q) return true;
      return u.email.toLowerCase().includes(q) || (u.full_name || '').toLowerCase().includes(q);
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
  }

  async function saveUser(userId: string) {
    const d = drafts[userId];
    if (!d) return;
    setSavingId(userId); setMsg(null);
    const res = await fetch('/api/admin/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, role: d.role, max_workflows: d.max.trim() === '' ? null : Number(d.max) }),
    });
    setSavingId(null);
    if (res.ok) {
      const updated = (await res.json()) as Profile;
      setUsers((prev) => prev.map((u) => (u.id === userId ? updated : u)));
      setMsg(`Saved ${updated.email}`);
    } else setMsg('Update failed.');
  }

  async function toggleBlock(u: Profile) {
    const res = await fetch('/api/admin/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: u.id, is_blocked: !u.is_blocked }),
    });
    const data = (await res.json().catch(() => ({}))) as Profile & { error?: string };
    if (res.ok) setUsers((prev) => prev.map((x) => (x.id === u.id ? data : x)));
    else setMsg(data.error || 'Failed to update block status.');
  }

  async function removeUser(u: Profile) {
    if (!confirm(`Delete profile ${u.email}?`)) return;
    const res = await fetch(`/api/admin/users?id=${encodeURIComponent(u.id)}`, { method: 'DELETE' });
    if (res.ok) setUsers((prev) => prev.filter((x) => x.id !== u.id));
    else setMsg('Cannot delete this user.');
  }

  return (
    <div className="space-y-4">
      {/* Registration Limit Control Card */}
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-amber-400/40 bg-amber-50/40 p-4 dark:bg-amber-950/10">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-700 dark:text-amber-300">
            <ShieldCheck className="h-4 w-4" />
            User Registration Limit ({users.length} / {maxUsers.trim() ? maxUsers : 'Unlimited'})
          </div>
          <button type="button" onClick={() => setAllowSignups((v) => !v)} className="flex items-center gap-2 text-xs">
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
          <button type="button" disabled={savingCap} onClick={() => void saveRegCap()} className="rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-600 disabled:opacity-50">
            {savingCap ? 'Saving...' : 'Save Limit'}
          </button>
        </div>
      </div>

      {msg && <p className="text-xs font-medium text-emerald-500">{msg}</p>}

      {/* Search & Filter */}
      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search users by email or name..." className="w-full rounded-lg border bg-white pl-8 pr-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900" />
        </div>
        <CustomSelect
          compact className="w-40" value={roleFilter} onChange={setRoleFilter}
          options={[{ label: 'All Users', value: 'all' }, { label: 'Admins', value: 'admin' }, { label: 'Regular Users', value: 'user' }, { label: 'Blocked', value: 'blocked' }]}
        />
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl border bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 uppercase text-slate-500 dark:bg-slate-800/50">
            <tr>
              <th className="px-4 py-2.5">User</th>
              <th className="px-4 py-2.5">Role</th>
              <th className="px-4 py-2.5">Max Workflows</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y dark:divide-slate-800">
            {filtered.map((u) => {
              const d = drafts[u.id] ?? { role: u.role, max: '' };
              return (
                <tr key={u.id}>
                  <td className="px-4 py-2.5">
                    <p className="font-medium">{u.full_name || '—'}</p>
                    <p className="text-[11px] text-slate-400">{u.email}</p>
                  </td>
                  <td className="px-4 py-2.5 w-28">
                    <CustomSelect compact value={d.role} onChange={(v) => setDrafts((p) => ({ ...p, [u.id]: { ...d, role: v } }))} options={[{ label: 'User', value: 'user' }, { label: 'Admin', value: 'admin' }]} />
                  </td>
                  <td className="px-4 py-2.5">
                    <input type="number" min={1} value={d.max} placeholder="Unlimited" onChange={(e) => setDrafts((p) => ({ ...p, [u.id]: { ...d, max: e.target.value } }))} className="w-24 rounded-lg border px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950" />
                  </td>
                  <td className="px-4 py-2.5">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${u.is_blocked ? 'bg-rose-500/15 text-rose-500' : 'bg-emerald-500/15 text-emerald-500'}`}>
                      {u.is_blocked ? 'Blocked' : 'Active'}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-1">
                    <button type="button" disabled={savingId === u.id} onClick={() => void saveUser(u.id)} className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[10px] font-medium text-white">
                      <Save className="h-3 w-3" /> Save
                    </button>
                    <button type="button" title={u.is_blocked ? 'Unblock' : 'Block'} onClick={() => void toggleBlock(u)} className="rounded-lg border p-1 text-amber-500 dark:border-slate-700">
                      {u.is_blocked ? <UserCheck className="h-3.5 w-3.5" /> : <Ban className="h-3.5 w-3.5" />}
                    </button>
                    <button type="button" title="Delete Profile" onClick={() => void removeUser(u)} className="rounded-lg border p-1 text-rose-500 dark:border-slate-700">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
