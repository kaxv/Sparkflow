import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { getSystemSettings } from '@/lib/firebase/bootstrap';
import { fsQuery, fsSetDoc } from '@/lib/firebase/firestore-rest';
import type { ExecutionLog, ManagedWebhook, SystemSettings, Workflow } from '@/lib/types';

export const dynamic = 'force-dynamic';

export interface QueueMetric {
  id: string;
  label: string;
  count: number;
  detail: string;
  status: 'healthy' | 'warning' | 'critical';
}

export interface SystemHealthPayload {
  firestoreLatencyMs: number;
  firestoreStatus: 'healthy' | 'degraded';
  globalCronPaused: boolean;
  maintenanceMode: boolean;
  activeIncident: boolean;
  activeIncidentNote: string;
  autoPausedWorkflows: number;
  queues: QueueMetric[];
  recentErrors: ExecutionLog[];
  checkedAt: string;
}

export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile?.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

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
  const safeLogs = Array.isArray(logs) ? logs : [];
  const safeWorkflows = Array.isArray(workflows) ? workflows : [];
  const safeWebhooks = Array.isArray(webhooks) ? webhooks : [];

  const runningRuns = safeLogs.filter((l) => l?.status === 'running').length;
  const failedRuns = safeLogs.filter((l) => l?.status === 'failed').length;
  const warningRuns = safeLogs.filter((l) => l?.status === 'warning').length;
  const activeListeningWebhooks = safeWebhooks.filter((w) => Boolean(w?.is_detecting)).length;
  const autoPausedWorkflows = safeWorkflows.filter(
    (w) => !w?.is_active && Boolean(w?.paused_reason)
  ).length;
  const activeWorkflows = safeWorkflows.filter((w) => Boolean(w?.is_active)).length;

  const queues: QueueMetric[] = [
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
      detail: `${safeWebhooks.length} total managed webhook(s)`,
      status: 'healthy',
    },
  ];

  const recentErrors = safeLogs
    .filter((l) => l?.status === 'failed' || l?.status === 'warning')
    .slice(0, 30);

  return NextResponse.json({
    firestoreLatencyMs,
    firestoreStatus,
    globalCronPaused: Boolean(sys?.global_cron_paused),
    maintenanceMode: Boolean(sys?.maintenance_mode),
    activeIncident: Boolean(sys?.active_incident),
    activeIncidentNote: String(sys?.active_incident_note || ''),
    autoPausedWorkflows,
    queues,
    recentErrors,
    checkedAt: new Date().toISOString(),
  } satisfies SystemHealthPayload);
}

export async function PATCH(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile?.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = (await req.json().catch(() => ({}))) as Partial<
    Pick<SystemSettings, 'global_cron_paused' | 'maintenance_mode' | 'active_incident' | 'active_incident_note'>
  >;

  const existing = (await getSystemSettings().catch(() => ({}))) as Partial<SystemSettings>;
  const now = new Date().toISOString();

  await fsSetDoc('system_settings/global', {
    ...existing,
    ...(typeof body.global_cron_paused === 'boolean' ? { global_cron_paused: body.global_cron_paused } : {}),
    ...(typeof body.maintenance_mode === 'boolean' ? { maintenance_mode: body.maintenance_mode } : {}),
    ...(typeof body.active_incident === 'boolean' ? { active_incident: body.active_incident } : {}),
    ...(typeof body.active_incident_note === 'string'
      ? { active_incident_note: body.active_incident_note.trim() }
      : {}),
    updated_at: now,
  });

  return NextResponse.json({ ok: true, updated_at: now });
}
