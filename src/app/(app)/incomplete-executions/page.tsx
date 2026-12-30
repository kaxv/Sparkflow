import { redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';
import { fsQuery } from '@/lib/firebase/firestore-rest';
import {
  IncompleteExecutionsClient,
  type IncompleteExecutionItem,
} from '@/components/IncompleteExecutionsClient';

export const dynamic = 'force-dynamic';

export default async function IncompleteExecutionsPage() {
  const session = await getSessionProfile().catch(() => null);
  if (!session) redirect('/login');

  const initialItems = await fsQuery<IncompleteExecutionItem>('incomplete_executions', {
    where: [{ field: 'user_id', op: 'EQUAL', value: session.userId }],
    orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
    limit: 200,
  }).catch(() => [] as IncompleteExecutionItem[]);

  return (
    <IncompleteExecutionsClient
      userId={session.userId}
      initialItems={initialItems}
    />
  );
}
