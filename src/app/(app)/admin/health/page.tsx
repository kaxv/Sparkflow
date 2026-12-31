import { redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';
import { getSystemSettings } from '@/lib/firebase/bootstrap';
import { fsQuery } from '@/lib/firebase/firestore-rest';
import { SystemHealthClient } from '@/components/admin/SystemHealthClient';
import type { SystemHealthPayload } from '@/app/api/admin/health/route';
import type { ExecutionLog, ManagedWebhook, Workflow } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function AdminHealthPage() {
  const session = await getSessionProfile().catch(() => null);
  if (!session) redirect('/login');
  if (session.profile.role !== 'admin') redirect('/dashboard');

  const start = Date.now();
  let firestoreStatus: 'healthy' | 'degraded' = 'healthy';

  const [sys, logs, workflows, webhooks] = await Promise.all([
    getSystemSettings().catch(() => {
      firestoreStatus = 'degraded';
      return null;
    }),
    fsQuery<ExecutionLog>('execution_logs', {
      orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
      limit: 200,
    }).catch(() => {
      firestoreStatus = 'degraded';
      return [] as ExecutionLog[];
    }),
    fsQuery<Workflow>('workflows', { limit: 500 }).catch(() => [] as Workflow[]),
    fsQuery<ManagedWebhook>('webhooks', { limit: 500 }).catch(() => [] as ManagedWebhook[]),
  ]);

  const firestoreLatencyMs = Date.now() - start;
  const runningRuns = logs.filter((l) => l.status === 'running').length;
  const failedRuns = logs.filter((l) => l.status === 'failed').length;
  const warningRuns = logs.filter((l) => l.status === 'warning').length;
  const activeListeningWebhooks = webhooks.filter((w) => w.is_detecting).length;
  const autoPausedWorkflows = workflows.filter((w) => !w.is_active && Boolean(w.paused_reason)).length;
  const activeWorkflows = workflows.filter((w) => w.is_active).length;

  const initialData: SystemHealthPayload = {
    firestoreLatencyMs,
    firestoreStatus,
    globalCronPaused: Boolean(sys?.global_cron_paused),
    maintenanceMode: Boolean(sys?.maintenance_mode),
    activeIncident: Boolean(sys?.active_incident),
    activeIncidentNote: String(sys?.active_incident_note || ''),
    autoPausedWorkflows,
    queues: [
      {
        id: 'running_executions',
        label: 'Running Executions',
        count: runningRuns,
        detail: `${activeWorkflows} active scenario(s)`,
        status: runningRuns > 50 ? 'warning' : 'healthy',
      },
      {
        id: 'failed_executions',
        label: 'Failed Runs (Last 200)',
        count: failedRuns,
        detail: `${warningRuns} warning(s)`,
        status: failedRuns > 25 ? 'critical' : failedRuns > 0 ? 'warning' : 'healthy',
      },
      {
        id: 'auto_paused_scenarios',
        label: 'Auto-Paused Scenarios',
        count: autoPausedWorkflows,
        detail: 'Stopped due to error threshold',
        status: autoPausedWorkflows > 0 ? 'warning' : 'healthy',
      },
      {
        id: 'webhook_listeners',
        label: 'Active Webhook Listeners',
        count: activeListeningWebhooks,
        detail: `${webhooks.length} total managed webhook(s)`,
        status: 'healthy',
      },
    ],
    recentErrors: logs.filter((l) => l.status === 'failed' || l.status === 'warning').slice(0, 30),
    checkedAt: new Date().toISOString(),
  };

  return <SystemHealthClient initialData={initialData} />;
}
