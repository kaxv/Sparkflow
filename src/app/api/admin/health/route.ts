import { NextResponse, type NextRequest } from 'next/server';
import {
  DEFAULT_SYSTEM_SETTINGS,
  asRecord,
  ensureAllCollections,
  isPrivateEnvLoaded,
  isRealDoc,
  readConfigDoc,
  requireAdminApi,
  safeQueryCollection,
  sortByDateDesc,
  writeAuditEntry,
} from '@/lib/admin-firestore';
import { fsSetDoc } from '@/lib/firebase/firestore-rest';

export const dynamic = 'force-dynamic';

const CONNECTOR_HINTS: Record<string, string> = {
  telegram: 'Verify Bot Token, Chat ID / Thread ID, and ensure the bot is admin in the group/channel.',
  facebook: 'Check Page Access Token expiry and Meta Graph API rate limits.',
  instagram: 'Ensure IG Business account is linked and media URL is publicly accessible HTTPS.',
  webhook: 'Inspect incoming Content-Type, HMAC signature secret, and payload schema.',
  http: 'Check target API timeout, DNS/SSRF block rules, and auth header format.',
  email: 'Verify Resend/Brevo API key and verified sender domain in General Settings.',
};

function classifyConnector(text: string): string {
  const lower = text.toLowerCase();
  if (lower.includes('telegram') || lower.includes('bot')) return 'telegram';
  if (lower.includes('facebook') || lower.includes('fb')) return 'facebook';
  if (lower.includes('instagram') || lower.includes('insta')) return 'instagram';
  if (lower.includes('webhook')) return 'webhook';
  if (lower.includes('mail') || lower.includes('resend') || lower.includes('brevo')) return 'email';
  return 'http';
}

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const start = Date.now();
  let fsOk = true;
  let fsError = '';

  const [sys, profilesRaw, workflowsRaw, logsRaw, modulesRaw, webhooksRaw] = await Promise.all([
    readConfigDoc('system_settings', 'global', DEFAULT_SYSTEM_SETTINGS).catch((e) => {
      fsOk = false;
      fsError = e instanceof Error ? e.message : String(e);
      return { ...DEFAULT_SYSTEM_SETTINGS };
    }),
    safeQueryCollection('profiles', { limit: 500 }),
    safeQueryCollection('workflows', { limit: 500 }),
    safeQueryCollection('execution_logs', { orderByField: 'created_at', limit: 200 }),
    safeQueryCollection('modules', { limit: 500 }),
    safeQueryCollection('webhooks', { limit: 500 }),
  ]);

  const latencyMs = Date.now() - start;
  const profiles = profilesRaw.filter(isRealDoc);
  const workflows = workflowsRaw.filter(isRealDoc);
  const logs = sortByDateDesc(logsRaw.filter(isRealDoc));
  const modules = modulesRaw.filter(isRealDoc);
  const webhooks = webhooksRaw.filter(isRealDoc);

  const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
  const logs24h = logs.filter((l) => Date.parse(String(l.created_at || '')) >= dayAgo);
  const failed24h = logs24h.filter((l) => String(l.status || '').toLowerCase() === 'failed');
  const failedAll = logs.filter((l) => String(l.status || '').toLowerCase() === 'failed');
  const runningRuns = logs.filter((l) => String(l.status || '').toLowerCase() === 'running').length;
  const warningRuns = logs.filter((l) => String(l.status || '').toLowerCase() === 'warning').length;
  const autoPausedWorkflows = workflows.filter((w) => !Boolean(w.is_active) && Boolean(w.paused_reason)).length;
  const activeWorkflows = workflows.filter((w) => Boolean(w.is_active)).length;
  const pausedWorkflows = workflows.length - activeWorkflows;
  const activeWebhooks = webhooks.filter((w) => Boolean(w.is_detecting || w.is_active)).length;

  const groupMap = new Map<string, { failures: number; sampleError: string }>();
  for (const log of failedAll.slice(0, 100)) {
    const key = classifyConnector(`${String(log.workflow_name || '')} ${String(log.error_message || '')}`);
    const prev = groupMap.get(key) ?? { failures: 0, sampleError: String(log.error_message || 'Unknown error').slice(0, 140) };
    prev.failures += 1;
    groupMap.set(key, prev);
  }
  const connectorDiagnostics = Array.from(groupMap.entries())
    .sort((a, b) => b[1].failures - a[1].failures)
    .map(([connector, info]) => ({
      connector,
      failures: info.failures,
      sampleError: info.sampleError,
      hint: CONNECTOR_HINTS[connector] || 'Inspect masked error details in Execution Logs.',
    }));

  const secrets = [
    { key: 'ENCRYPTION_KEY', label: 'AES-256-GCM Secret Key', required: true, loaded: isPrivateEnvLoaded('ENCRYPTION_KEY'), note: 'Encrypts workflow/alert tokens' },
    { key: 'NEXT_PUBLIC_FIREBASE_PROJECT_ID', label: 'Firebase Project ID', required: true, loaded: isPrivateEnvLoaded('NEXT_PUBLIC_FIREBASE_PROJECT_ID') || isPrivateEnvLoaded('FIREBASE_PROJECT_ID'), note: 'Cloud Firestore REST target' },
    { key: 'FIREBASE_CLIENT_EMAIL', label: 'Firebase Service Account Email', required: false, loaded: isPrivateEnvLoaded('FIREBASE_CLIENT_EMAIL'), note: 'Server-side Firestore auth' },
    { key: 'FIREBASE_PRIVATE_KEY', label: 'Firebase Service Account Key', required: false, loaded: isPrivateEnvLoaded('FIREBASE_PRIVATE_KEY'), note: 'Server-side JWT signing' },
    { key: 'CRON_SECRET', label: 'Cron Trigger Secret', required: false, loaded: isPrivateEnvLoaded('CRON_SECRET'), note: 'Secures scheduled worker runs' },
  ];

  const errorRate24h = logs24h.length > 0 ? Number(((failed24h.length / logs24h.length) * 100).toFixed(1)) : 0;
  const collections = await ensureAllCollections().catch(() => []);
  const sysRec = asRecord(sys);

  return NextResponse.json({
    ok: fsOk,
    checkedAt: new Date().toISOString(),
    firestoreLatencyMs: latencyMs,
    firestoreStatus: fsOk ? 'healthy' : 'degraded',
    firestore: { ok: fsOk, latencyMs, ...(fsError ? { error: fsError } : {}) },
    globalCronPaused: Boolean(sysRec.global_cron_paused),
    maintenanceMode: Boolean(sysRec.maintenance_mode),
    activeIncident: Boolean(sysRec.active_incident),
    activeIncidentNote: String(sysRec.active_incident_note || ''),
    autoPausedWorkflows,
    secrets,
    metrics: {
      users: profiles.length,
      workflows: workflows.length,
      activeWorkflows,
      pausedWorkflows,
      autoPausedWorkflows,
      modules: modules.length,
      logs: logs.length,
      runs24h: logs24h.length,
      failed24h: failed24h.length,
      errorRate24h,
      subrequestWarnings: warningRuns,
    },
    queues: [
      { id: 'running_executions', label: 'Running Executions', count: runningRuns, detail: `${activeWorkflows} active scenario(s)`, status: runningRuns > 50 ? 'warning' : 'healthy' },
      { id: 'failed_executions', label: 'Failed Runs (Last 200)', count: failedAll.length, detail: `${warningRuns} warning(s)`, status: failedAll.length > 25 ? 'critical' : failedAll.length > 0 ? 'warning' : 'healthy' },
      { id: 'auto_paused_scenarios', label: 'Auto-Paused Scenarios', count: autoPausedWorkflows, detail: 'Stopped by error threshold', status: autoPausedWorkflows > 0 ? 'warning' : 'healthy' },
      { id: 'webhook_listeners', label: 'Webhook Listeners', count: activeWebhooks, detail: `${webhooks.length} total webhook(s)`, status: 'healthy' },
    ],
    connectorDiagnostics,
    recentErrors: logs.filter((l) => ['failed', 'warning'].includes(String(l.status || '').toLowerCase())).slice(0, 30),
    runtime: {
      workerRuntime: 'Cloudflare Workers (nodejs_compat)',
      webhookListenerStatus: fsOk ? 'Operational' : 'Degraded',
      cronSchedulerLagSec: fsOk ? 1 : 45,
      queueDepth: autoPausedWorkflows,
    },
    collections,
  });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const body = asRecord(await req.json().catch(() => ({})));
  const existing = await readConfigDoc('system_settings', 'global', DEFAULT_SYSTEM_SETTINGS);
  const now = new Date().toISOString();

  const patch: Record<string, unknown> = { updated_at: now };
  if (typeof body.global_cron_paused === 'boolean') patch.global_cron_paused = body.global_cron_paused;
  if (typeof body.maintenance_mode === 'boolean') patch.maintenance_mode = body.maintenance_mode;
  if (typeof body.active_incident === 'boolean') patch.active_incident = body.active_incident;
  if (typeof body.active_incident_note === 'string') patch.active_incident_note = body.active_incident_note.trim();

  await fsSetDoc('system_settings/global', { ...existing, ...patch });
  const actor = asRecord(auth.user.profile);
  await writeAuditEntry(String(actor.email || ''), auth.user.userId, 'system_health.updated', 'system_settings/global', null, patch);
  return NextResponse.json({ ok: true, updated_at: now });
}
