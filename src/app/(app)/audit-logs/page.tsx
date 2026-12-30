import { redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';
import { fsQuery } from '@/lib/firebase/firestore-rest';
import { AuditLogsClient, type AuditLogItem } from '@/components/AuditLogsClient';

export const dynamic = 'force-dynamic';

export default async function AuditLogsPage() {
  const session = await getSessionProfile().catch(() => null);
  if (!session) redirect('/login');

  const initialLogs = await fsQuery<AuditLogItem>('user_audit_logs', {
    where: [{ field: 'user_id', op: 'EQUAL', value: session.userId }],
    orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
    limit: 200,
  }).catch(() => [] as AuditLogItem[]);

  return <AuditLogsClient userId={session.userId} initialLogs={initialLogs} />;
}
