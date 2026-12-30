import { redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';
import { fsQuery } from '@/lib/firebase/firestore-rest';
import { DataStoresClient, type DataStoreItem } from '@/components/DataStoresClient';

export const dynamic = 'force-dynamic';

export default async function DataStoresPage() {
  const session = await getSessionProfile().catch(() => null);
  if (!session) redirect('/login');

  const initialStores = await fsQuery<DataStoreItem>('data_stores', {
    where: [{ field: 'user_id', op: 'EQUAL', value: session.userId }],
    orderBy: [{ field: 'updated_at', direction: 'DESCENDING' }],
    limit: 100,
  }).catch(() => [] as DataStoreItem[]);

  return <DataStoresClient userId={session.userId} initialStores={initialStores} />;
}
