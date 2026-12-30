import { redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';
import { fsQuery } from '@/lib/firebase/firestore-rest';
import { DataStructuresClient, type DataStructureItem } from '@/components/DataStructuresClient';

export const dynamic = 'force-dynamic';

export default async function DataStructuresPage() {
  const session = await getSessionProfile().catch(() => null);
  if (!session) redirect('/login');

  const initialStructures = await fsQuery<DataStructureItem>('data_structures', {
    where: [{ field: 'user_id', op: 'EQUAL', value: session.userId }],
    orderBy: [{ field: 'updated_at', direction: 'DESCENDING' }],
    limit: 100,
  }).catch(() => [] as DataStructureItem[]);

  return (
    <DataStructuresClient
      userId={session.userId}
      initialStructures={initialStructures}
    />
  );
}
