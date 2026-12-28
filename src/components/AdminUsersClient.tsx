'use client';
import { useState } from 'react';
import { Save } from 'lucide-react';
import type { Profile } from '@/lib/types';
import { CustomSelect } from './CustomSelect';

export function AdminUsersClient({ initialUsers }: { initialUsers: Profile[] }) {
  const [users, setUsers] = useState<Profile[]>(initialUsers);
  const [drafts, setDrafts] = useState<Record<string, { role: string; max: string }>>(() => {
    const map: Record<string, { role: string; max: string }> = {};
    for (const u of initialUsers) {
      map[u.id] = {
        role: u.role,
        max: u.max_workflows === null || u.max_workflows === undefined ? '' : String(u.max_workflows),
      };
    }
    return map;
  });
  const [savingId, setSavingId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function saveUser(userId: string) {
    const draft = drafts[userId];
    if (!draft) return;
    setSavingId(userId);
    setMsg(null);
    const res = await fetch('/api/admin/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId,
        role: draft.role,
        max_workflows: draft.max.trim() === '' ? null : Number(draft.max),
      }),
    });
    setSavingId(null);
    if (res.ok) {
      const updated = (await res.json()) as Profile;
      setUsers((prev) => prev.map((u) => (u.id === userId ? updated : u)));
      setMsg(`Updated ${updated.email}`);
    } else {
      setMsg('Update failed.');
    }
  }

  return (
    <div className="space-y-3">
      {msg && <p className="text-xs text-emerald-500">{msg}</p>}
      <div className="overflow-x-auto rounded-xl border bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 uppercase text-slate-500 dark:bg-slate-800/50">
            <tr>
              <th className="px-4 py-2.5">Email</th>
              <th className="px-4 py-2.5">Role</th>
              <th className="px-4 py-2.5">Max Workflows (blank = Unlimited)</th>
              <th className="px-4 py-2.5">Joined</th>
              <th className="px-4 py-2.5 text-right">Save</th>
            </tr>
          </thead>
          <tbody className="divide-y dark:divide-slate-800">
            {users.map((u) => {
              const d = drafts[u.id] ?? { role: u.role, max: '' };
              const joined = u.created_at ? new Date(u.created_at) : null;
              return (
                <tr key={u.id}>
                  <td className="px-4 py-2.5 font-medium">{u.email}</td>
                  <td className="px-4 py-2.5 w-32">
                    <CustomSelect
                      compact
                      value={d.role}
                      onChange={(v) => setDrafts((prev) => ({ ...prev, [u.id]: { ...d, role: v } }))}
                      options={[
                        { label: 'User', value: 'user' },
                        { label: 'Admin', value: 'admin' },
                      ]}
                    />
                  </td>
                  <td className="px-4 py-2.5">
                    <input
                      type="number"
                      min={1}
                      value={d.max}
                      placeholder="Unlimited"
                      onChange={(e) => setDrafts((prev) => ({ ...prev, [u.id]: { ...d, max: e.target.value } }))}
                      className="w-28 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                  </td>
                  <td className="px-4 py-2.5 text-slate-500">
                    {joined && !Number.isNaN(joined.getTime()) ? joined.toLocaleDateString() : '—'}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      type="button"
                      disabled={savingId === u.id}
                      onClick={() => void saveUser(u.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                    >
                      <Save className="h-3 w-3" />
                      {savingId === u.id ? '…' : 'Save'}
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
