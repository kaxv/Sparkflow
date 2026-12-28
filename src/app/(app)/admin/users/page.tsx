import { getSystemSettings } from '@/lib/firebase/bootstrap';
import { fsQuery } from '@/lib/firebase/firestore-rest';
import { AdminUsersClient } from '@/components/AdminUsersClient';
import { PageErrorBanner } from '@/components/PageErrorBanner';
import type { Profile } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function AdminUsersPage() {
  let users: Profile[] = [];
  let maxUsers: number | null = null;
  let allowSignups = true;
  let loadError: string | null = null;
  try {
    const [uRows, sys] = await Promise.all([
      fsQuery<Profile>('profiles', { orderBy: [{ field: 'created_at', direction: 'DESCENDING' }], limit: 200 }),
      getSystemSettings(),
    ]);
    users = uRows;
    maxUsers = sys.max_registered_users ?? null;
    allowSignups = Boolean(sys.allow_public_signups);
  } catch (err) { loadError = err instanceof Error ? err.message : String(err); }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Users &amp; Registration Limits</h1>
      {loadError && <PageErrorBanner title="Could not load users" message={loadError} />}
      <AdminUsersClient initialUsers={users} initialMaxUsers={maxUsers} initialAllowSignups={allowSignups} />
    </div>
  );
}
