import { requireAdmin } from '@/lib/auth';
import { fsQuery } from '@/lib/firebase/firestore-rest';
import type { Profile } from '@/lib/types';

export default async function AdminUsersPage() {
  await requireAdmin();
  const users = await fsQuery<Profile>('profiles', {
    orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
    limit: 200,
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Users &amp; Workflow Limits</h1>
      <div className="overflow-x-auto rounded-xl border bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/50">
            <tr>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Max Workflows</th>
              <th className="px-4 py-3">Joined</th>
            </tr>
          </thead>
          <tbody className="divide-y dark:divide-slate-800">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3">{u.email}</td>
                <td className="px-4 py-3 uppercase text-xs font-semibold">{u.role}</td>
                <td className="px-4 py-3">{u.max_workflows ?? 'Unlimited'}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{new Date(u.created_at).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-slate-500">
        Tip: Use <code>PATCH /api/admin/users</code> to update <code>role</code> (<code>admin</code>/<code>user</code>) and <code>max_workflows</code> (<code>null</code> = unlimited).
      </p>
    </div>
  );
}
