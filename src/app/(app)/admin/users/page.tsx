import { fsQuery } from '@/lib/firebase/firestore-rest';
import { AdminUsersClient } from '@/components/AdminUsersClient';
import { PageErrorBanner } from '@/components/PageErrorBanner';
import type { Profile } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function AdminUsersPage() {
  let users: Profile[] = [];
  let loadError: string | null = null;

  try {
    users = await fsQuery<Profile>('profiles', {
      orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
      limit: 200,
    });
  } catch (err) {
    console.error('[admin/users] load error:', err);
    loadError = err instanceof Error ? err.message : String(err);
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Users &amp; Workflow Limits</h1>
      {loadError && <PageErrorBanner title="Could not load users" message={loadError} />}
      <AdminUsersClient initialUsers={users} />
    </div>
  );
}
