import { redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';
import { fsQuery } from '@/lib/firebase/firestore-rest';
import { ConnectionsClient, type ConnectionRow } from '@/components/ConnectionsClient';

export const dynamic = 'force-dynamic';

export default async function ConnectionsPage() {
  const session = await getSessionProfile().catch(() => null);
  if (!session) redirect('/login');

  const initialConnections = await fsQuery<ConnectionRow>('connections', {
    where: [{ field: 'user_id', op: 'EQUAL', value: session.userId }],
    orderBy: [{ field: 'updated_at', direction: 'DESCENDING' }],
    limit: 200,
  }).catch(() => [] as ConnectionRow[]);

  return (
    <ConnectionsClient
      userId={session.userId}
      initialConnections={initialConnections}
    />
  );
}
