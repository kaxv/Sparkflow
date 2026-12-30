import { redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';
import { fsQuery } from '@/lib/firebase/firestore-rest';
import { VaultClient, type VaultKeyItem } from '@/components/VaultClient';

export const dynamic = 'force-dynamic';

export default async function VaultPage() {
  const session = await getSessionProfile().catch(() => null);
  if (!session) redirect('/login');

  const initialKeys = await fsQuery<VaultKeyItem>('vault_keys', {
    where: [{ field: 'user_id', op: 'EQUAL', value: session.userId }],
    orderBy: [{ field: 'updated_at', direction: 'DESCENDING' }],
    limit: 200,
  }).catch(() => [] as VaultKeyItem[]);

  return <VaultClient userId={session.userId} initialKeys={initialKeys} />;
}
