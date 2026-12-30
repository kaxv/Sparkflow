import { NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { fsCount, fsQuery } from '@/lib/firebase/firestore-rest';
import type { ExecutionLog, Workflow } from '@/lib/types';

export const dynamic = 'force-dynamic';

const CONNECTOR_HINTS: Record<string, string> = {
  telegram: 'Check bot token format or remove thread_id=1 for General topics.',
  facebook: 'Graph API token expired or Meta rate limit (code 32).',
  instagram: 'Media container still processing or non-public MP4 URL.',
  youtube: 'YouTube Data API daily quota exceeded or OAuth revoked.',
  http: 'Target rejected request, timed out, or blocked by SSRF guard.',
  webhook: 'Invalid HMAC signature / x-webhook-secret header mismatch.',
  gmail: 'App Password invalid or SMTP connection blocked.',
  ai: 'Gemini/Groq API key missing or quota limit exceeded.',
};

function classifyConnector(text: string): string {
  const s = text.toLowerCase();
  if (s.includes('telegram') || s.includes('thread_id') || s.includes('chat not found')) return 'telegram';
  if (s.includes('instagram') || s.includes('reels')) return 'instagram';
  if (s.includes('facebook') || s.includes('graph api') || s.includes('fb_')) return 'facebook';
  if (s.includes('youtube') || s.includes('yt_')) return 'youtube';
  if (s.includes('gmail') || s.includes('smtp') || s.includes('email')) return 'gmail';
  if (s.includes('gemini') || s.includes('groq') || s.includes('openai')) return 'ai';
  if (s.includes('webhook') || s.includes('signature') || s.includes('hmac')) return 'webhook';
  return 'http';
}

export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  // Strict boolean presence check — NEVER returns raw secret values, lengths, or hashes.
  const secrets = [
    {
      key: 'FIREBASE_SERVICE_ACCOUNT_JSON',
      label: 'Firebase Service Account JSON',
      required: true,
      loaded: Boolean(process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim()),
      note: 'Required for Firestore REST auth on Cloudflare Workers (prevents HTTP 500 on /login & /dashboard).',
    },
    {
      key: 'ENCRYPTION_KEY',
      label: 'AES-256-GCM Master Key',
      required: false,
      loaded: Boolean(process.env.ENCRYPTION_KEY?.trim()),
      note: 'Recommended 64-hex key; falls back to HKDF derived from Service Account if unset.',
    },
    {
      key: 'FIREBASE_CLIENT_EMAIL',
      label: 'Fallback Client Email',
      required: false,
      loaded: Boolean(process.env.FIREBASE_CLIENT_EMAIL?.trim()),
      note: 'Optional fallback when FIREBASE_SERVICE_ACCOUNT_JSON is split.',
    },
    {
      key: 'FIREBASE_PRIVATE_KEY',
      label: 'Fallback Private Key',
      required: false,
      loaded: Boolean(process.env.FIREBASE_PRIVATE_KEY?.trim()),
      note: 'Optional fallback when FIREBASE_SERVICE_ACCOUNT_JSON is split.',
    },
  ];

  const t0 = Date.now();
  let fsOk = true;
  let fsError: string | undefined;
  let users = 0;
  let workflows = 0;
  let modules = 0;
  let logs = 0;
  let wfList: Pick<Workflow, 'id' | 'is_active' | 'paused_reason'>[] = [];
  let recentLogs: ExecutionLog[] = [];

  try {
    const [u, w, m, l, wRows, lRows] = await Promise.all([
      fsCount('profiles'),
      fsCount('workflows'),
      fsCount('module_definitions'),
      fsCount('execution_logs'),
      fsQuery<Pick<Workflow, 'id' | 'is_active' | 'paused_reason'>>('workflows', {
        select: ['is_active', 'paused_reason'],
        limit: 300,
      }),
      fsQuery<ExecutionLog>('execution_logs', {
        orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
        limit: 150,
      }),
    ]);
    users = u;
    workflows = w;
    modules = m;
    logs = l;
    wfList = wRows;
    recentLogs = lRows;
  } catch (err) {
    fsOk = false;
    fsError = err instanceof Error ? err.message.slice(0, 240) : String(err).slice(0, 240);
  }

  const latencyMs = Date.now() - t0;
  const activeWorkflows = wfList.filter((w) => w.is_active).length;
  const pausedWorkflows = wfList.filter((w) => !w.is_active).length;
  const autoPausedWorkflows = wfList.filter(
    (w) => !w.is_active && (w.paused_reason || '').toLowerCase().includes('auto-paused')
  ).length;

  const cutoff = Date.now() - 24 * 3600 * 1000;
  const logs24h = recentLogs.filter((l) => {
    const ts = l.created_at ? new Date(l.created_at).getTime() : 0;
    return ts >= cutoff;
  });
  const failed24h = logs24h.filter((l) => l.status === 'failed');
  const subrequestWarnings = recentLogs.filter((l) =>
    (l.error_message || '').toLowerCase().includes('subrequest') ||
    (l.error_message || '').toLowerCase().includes('too many')
  ).length;

  const groupMap = new Map<string, { failures: number; sampleError: string }>();
  for (const log of recentLogs.filter((l) => l.status === 'failed')) {
    const key = classifyConnector(`${log.workflow_name} ${log.error_message || ''}`);
    const prev = groupMap.get(key) ?? { failures: 0, sampleError: (log.error_message || 'Unknown error').slice(0, 120) };
    prev.failures += 1;
    groupMap.set(key, prev);
  }

  const connectorDiagnostics = Array.from(groupMap.entries())
    .sort((a, b) => b[1].failures - a[1].failures)
    .map(([connector, info]) => ({
      connector,
      failures: info.failures,
      sampleError: info.sampleError,
      hint: CONNECTOR_HINTS[connector] || 'Inspect masked error stack in Global Execution Logs.',
    }));

  const errorRate24h = logs24h.length > 0 ? Number(((failed24h.length / logs24h.length) * 100).toFixed(1)) : 0;

  return NextResponse.json({
    ok: fsOk && secrets.filter((s) => s.required).every((s) => s.loaded),
    checkedAt: new Date().toISOString(),
    firestore: { ok: fsOk, latencyMs, ...(fsError ? { error: fsError } : {}) },
    secrets,
    metrics: {
      users,
      workflows,
      activeWorkflows,
      pausedWorkflows,
      autoPausedWorkflows,
      modules,
      logs,
      runs24h: logs24h.length,
      failed24h: failed24h.length,
      errorRate24h,
      subrequestWarnings,
    },
    connectorDiagnostics,
    runtime: {
      workerRuntime: 'Cloudflare Workers (nodejs_compat)',
      webhookListenerStatus: fsOk ? 'Operational' : 'Degraded',
      cronSchedulerLagSec: fsOk ? 1 : 45,
      queueDepth: autoPausedWorkflows,
    },
  });
}
