import { redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';
import { fsGetDoc, fsQuery } from '@/lib/firebase/firestore-rest';
import {
  DevelopersClient,
  type ApiTokenItem,
  type DeveloperMetrics,
} from '@/components/DevelopersClient';
import type { ExecutionLog, Workflow } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function DevelopersPage() {
  const session = await getSessionProfile().catch(() => null);
  if (!session) redirect('/login');

  const oneMinAgoMs = Date.now() - 60_000;
  const [tokens, orgDoc, logs, workflows] = await Promise.all([
    fsQuery<ApiTokenItem>('api_tokens', {
      where: [{ field: 'user_id', op: 'EQUAL', value: session.userId }],
      orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
      limit: 100,
    }).catch(() => [] as ApiTokenItem[]),
    fsGetDoc<{ webhook_notify_url?: string }>(`org_settings/${session.userId}`).catch(() => null),
    fsQuery<ExecutionLog>('execution_logs', {
      where: [{ field: 'user_id', op: 'EQUAL', value: session.userId }],
      orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
      limit: 200,
    }).catch(() => [] as ExecutionLog[]),
    fsQuery<Workflow>('workflows', {
      where: [{ field: 'user_id', op: 'EQUAL', value: session.userId }],
      limit: 200,
    }).catch(() => [] as Workflow[]),
  ]);

  const metrics: DeveloperMetrics = {
    runsLastMin: logs.filter((l) => {
      const ts = l.created_at ? new Date(l.created_at).getTime() : 0;
      return ts >= oneMinAgoMs;
    }).length,
    totalLogsSampled: logs.length,
    activeScenarios: workflows.filter((w) => w.is_active).length,
    totalScenarios: workflows.length,
  };

  return (
    <DevelopersClient
      userId={session.userId}
      initialTokens={tokens}
      initialWebhookUrl={orgDoc?.webhook_notify_url || ''}
      initialMetrics={metrics}
    />
  );
}
