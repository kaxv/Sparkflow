import { NextResponse, type NextRequest } from 'next/server';
import { dispatchFailureAlert } from '@/lib/alerts';
import { decrypt, hmacSha256Hex, isEncrypted, safeCompare } from '@/lib/crypto';
import { executeWorkflow } from '@/lib/execution-engine';
import { fsCreateDoc, fsIncrementWorkflowStats, fsQuery, fsSetDoc, fsUpdateDoc } from '@/lib/firebase/firestore-rest';
import type { ManagedWebhook, WebhookCaptureMode, WebhookCaptureRecord, Workflow } from '@/lib/types';

export const dynamic = 'force-dynamic';
const MAX_RECENT_CAPTURES = 10;
const META_KEYS = new Set(['raw_body', 'webhook_type', 'method', 'received_at']);

function trimForStorage(value: unknown, maxStr = 600, maxDepth = 3): unknown {
  if (value === null || value === undefined) return null;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string') return value.length > maxStr ? `${value.slice(0, maxStr)}...` : value;
  if (maxDepth <= 0) return '[nested]';
  if (Array.isArray(value)) return value.slice(0, 15).map((item) => trimForStorage(item, maxStr, maxDepth - 1));
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>).slice(0, 35)) {
      if (v === undefined) continue;
      out[k] = trimForStorage(v, maxStr, maxDepth - 1);
    }
    return out;
  }
  return String(value).slice(0, maxStr);
}

function buildSafeRecentList(
  existing: WebhookCaptureRecord[] | undefined,
  params: { now: string; method: string; mode: WebhookCaptureMode; webhookType: string; payload: Record<string, unknown> }
): WebhookCaptureRecord[] {
  const userKeys = Object.keys(params.payload).filter((k) => !META_KEYS.has(k));
  const entry: WebhookCaptureRecord = {
    id: `cap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    received_at: params.now,
    method: params.method,
    mode: params.mode,
    webhook_type: params.webhookType,
    keys: (userKeys.length > 0 ? userKeys : Object.keys(params.payload)).slice(0, 25),
    payload: (trimForStorage(params.payload, 500, 3) ?? {}) as Record<string, unknown>,
  };
  return [entry, ...(Array.isArray(existing) ? existing : [])].slice(0, MAX_RECENT_CAPTURES);
}

async function persistCaughtWebhook(params: {
  workflow: Workflow;
  payload: Record<string, unknown>;
  method: string;
  webhookType: string;
  mode: WebhookCaptureMode;
  now: string;
  clearListening: boolean;
}) {
  const { workflow, payload, method, webhookType, mode, now, clearListening } = params;
  const recent = buildSafeRecentList(workflow.recent_webhook_payloads, { now, method, mode, webhookType, payload });
  const nextCount = Number(workflow.captured_count || 0) + 1;
  const storedPayload = (trimForStorage(payload, 4000, 5) ?? {}) as Record<string, unknown>;

  const wfPatch: Record<string, unknown> = {
    last_test_payload: storedPayload,
    last_test_received_at: now,
    last_capture_mode: mode,
    captured_count: nextCount,
    recent_webhook_payloads: recent,
    updated_at: now,
  };
  if (clearListening) wfPatch.is_listening_test = false;

  await Promise.all([
    fsUpdateDoc(`workflows/${workflow.id}`, wfPatch),
    fsSetDoc(`workflow_test_listeners/${workflow.id}`, {
      user_id: workflow.user_id,
      is_listening_test: clearListening ? false : Boolean(workflow.is_listening_test),
      last_test_payload: storedPayload,
      last_test_received_at: now,
      saved_test_payload: workflow.saved_payload_pinned ? workflow.saved_test_payload ?? null : null,
      saved_payload_pinned: Boolean(workflow.saved_payload_pinned),
      last_capture_mode: mode,
      captured_count: nextCount,
      recent_webhook_payloads: recent,
      last_step_outputs: workflow.last_step_outputs ?? null,
      updated_at: now,
    }),
  ]);
  return { nextCount, recent, storedPayload };
}

async function parseIncomingPayload(req: NextRequest, webhookType: string): Promise<{ payload: Record<string, unknown>; rawText: string }> {
  const queryParams: Record<string, string> = {};
  req.nextUrl.searchParams.forEach((v, k) => { queryParams[k] = v; });
  if (req.method === 'GET' || webhookType === 'query_params') {
    return {
      payload: { ...queryParams, webhook_type: webhookType, method: req.method, received_at: new Date().toISOString() },
      rawText: JSON.stringify(queryParams),
    };
  }
  const ct = (req.headers.get('content-type') || '').toLowerCase();
  if (webhookType === 'form_data' || ct.includes('multipart/form-data') || ct.includes('application/x-www-form-urlencoded')) {
    const out: Record<string, unknown> = { ...queryParams };
    const form = await req.formData();
    form.forEach((val, key) => { out[key] = typeof val === 'string' ? val : { name: val.name, type: val.type, size: val.size }; });
    return { payload: { ...out, webhook_type: 'form_data', method: req.method, received_at: new Date().toISOString() }, rawText: JSON.stringify(out) };
  }
  const rawText = await req.text();
  if (webhookType === 'raw_body') {
    return { payload: { ...queryParams, raw_body: rawText, content_type: ct || 'text/plain', length: rawText.length, webhook_type: 'raw_body', method: req.method, received_at: new Date().toISOString() }, rawText };
  }
  let bodyObj: Record<string, unknown> = {};
  if (rawText.trim()) {
    try {
      const parsed = JSON.parse(rawText);
      bodyObj = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : { data: parsed };
    } catch { bodyObj = { raw_body: rawText }; }
  }
  if (webhookType === 'mailhook') {
    return { payload: { from: bodyObj.from ?? '', to: bodyObj.to ?? '', subject: bodyObj.subject ?? '', text: bodyObj.text ?? '', ...bodyObj, webhook_type: 'mailhook', method: req.method, received_at: new Date().toISOString() }, rawText };
  }
  return { payload: { ...queryParams, ...bodyObj, webhook_type: webhookType, method: req.method, received_at: new Date().toISOString(), raw_body: rawText.slice(0, 1500) }, rawText };
}

async function handleWebhook(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const startedAt = Date.now();
  const { id: webhookToken } = await context.params;
  const now = new Date().toISOString();

  const managedMatches = await fsQuery<ManagedWebhook>('webhooks', {
    where: [{ field: 'endpoint_token', op: 'EQUAL', value: webhookToken }],
    limit: 1,
  }).catch(() => [] as ManagedWebhook[]);

  const managedHook: ManagedWebhook | null = managedMatches[0] ?? null;
  let wfMatches: Workflow[] = [];

  if (managedHook) {
    const parsedM = await parseIncomingPayload(req, managedHook.webhook_type || 'custom_json');
    if (managedHook.ip_allowlist?.trim()) {
      const allowedIps = managedHook.ip_allowlist.split(',').map((s) => s.trim()).filter(Boolean);
      const srcIp = req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '';
      if (allowedIps.length > 0 && srcIp && !allowedIps.includes(srcIp)) {
        return NextResponse.json({ ok: false, error: 'Source IP blocked by allowlist.' }, { status: 403 });
      }
    }
    if (managedHook.auth_header_name?.trim() && managedHook.auth_header_value?.trim()) {
      const actual = req.headers.get(managedHook.auth_header_name.trim()) || '';
      if (!safeCompare(actual, managedHook.auth_header_value.trim())) {
        return NextResponse.json({ ok: false, error: 'Invalid auth header.' }, { status: 401 });
      }
    }
    const stored = (trimForStorage(parsedM.payload, 4000, 5) ?? {}) as Record<string, unknown>;
    const queue = buildSafeRecentList(managedHook.queue, {
      now, method: req.method, mode: managedHook.is_detecting ? 'test_listen' : 'live',
      webhookType: managedHook.webhook_type || 'custom_json', payload: parsedM.payload,
    });
    const nextCount = Number(managedHook.captured_count || 0) + 1;
    await fsUpdateDoc(`webhooks/${managedHook.id}`, {
      last_payload: stored,
      last_received_at: now,
      queue,
      captured_count: nextCount,
      is_detecting: false,
      updated_at: now,
    });

    if (managedHook.linked_workflow_id) {
      wfMatches = await fsQuery<Workflow>('workflows', {
        where: [{ field: 'webhook_ref_id', op: 'EQUAL', value: managedHook.id }],
        limit: 10,
      }).catch(() => [] as Workflow[]);
    }

    if (wfMatches.length === 0) {
      return NextResponse.json({
        ok: true,
        webhook_name: managedHook.name,
        mode: managedHook.is_detecting ? 'detected' : 'queued',
        captured_count: nextCount,
        received_at: now,
      });
    }
  } else {
    wfMatches = await fsQuery<Workflow>('workflows', {
      where: [{ field: 'webhook_id', op: 'EQUAL', value: webhookToken }],
      limit: 1,
    });
  }

  if (wfMatches.length === 0) {
    return NextResponse.json({ ok: false, error: 'Webhook endpoint not found.' }, { status: 404 });
  }

  const workflow = wfMatches[0];
  const triggerStep = (workflow.steps ?? []).find((s) => s.module_slug === 'webhook_trigger');
  const webhookType = managedHook?.webhook_type || triggerStep?.config?.webhook_type || workflow.webhook_type || 'custom_json';

  let parsed: { payload: Record<string, unknown>; rawText: string };
  try {
    parsed = await parseIncomingPayload(req, webhookType);
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : 'Invalid payload.' }, { status: 400 });
  }

  const encSecret = triggerStep?.config?.webhook_secret || workflow.webhook_secret || '';
  if ((webhookType === 'signed_secret' || (encSecret && isEncrypted(encSecret))) && encSecret && isEncrypted(encSecret)) {
    const expected = await decrypt(encSecret);
    const headerSecret = req.headers.get('x-webhook-secret') || '';
    const hmacSig = req.headers.get('x-hub-signature-256') || '';
    let valid = headerSecret ? safeCompare(headerSecret, expected) : false;
    if (!valid && hmacSig.startsWith('sha256=')) valid = safeCompare(hmacSig, `sha256=${await hmacSha256Hex(expected, parsed.rawText)}`);
    if (!valid) return NextResponse.json({ ok: false, error: 'Invalid webhook signature / secret.' }, { status: 401 });
  }

  if (workflow.is_listening_test) {
    const saved = await persistCaughtWebhook({ workflow, payload: parsed.payload, method: req.method, webhookType, mode: 'test_listen', now, clearListening: true });
    return NextResponse.json({ ok: true, mode: 'detected', webhook_type: webhookType, captured_count: saved.nextCount });
  }

  if (!workflow.is_active) {
    const saved = await persistCaughtWebhook({ workflow, payload: parsed.payload, method: req.method, webhookType, mode: 'paused', now, clearListening: false });
    await fsCreateDoc('execution_logs', {
      workflow_id: workflow.id, user_id: workflow.user_id, workflow_name: workflow.name,
      status: 'skipped', file_size_bytes: 0,
      error_message: workflow.paused_reason || 'Scenario paused — payload caught automatically.',
      fb_video_id: null, duration_ms: Date.now() - startedAt,
      metadata: { caught: true, captured_count: saved.nextCount }, created_at: now,
    });
    return NextResponse.json({ ok: true, skipped: true, caught: true, captured_count: saved.nextCount });
  }

  const caught = await persistCaughtWebhook({ workflow, payload: parsed.payload, method: req.method, webhookType, mode: 'live', now, clearListening: false });
  const outcome = await executeWorkflow({ workflow, payload: parsed.payload, isDryRun: false });
  const finishedAt = new Date().toISOString();

  if (outcome.ok) {
    await Promise.all([
      fsCreateDoc('execution_logs', {
        workflow_id: workflow.id, user_id: workflow.user_id, workflow_name: workflow.name,
        status: 'success', file_size_bytes: outcome.bytesTransferred, error_message: null,
        fb_video_id: outcome.fbVideoId, duration_ms: outcome.durationMs,
        metadata: { webhook_type: webhookType, steps_run: outcome.trace.length, trace: outcome.trace.slice(0, 25), captured_count: caught.nextCount },
        created_at: finishedAt,
      }),
      fsIncrementWorkflowStats(workflow.id, true, outcome.bytesTransferred),
      fsUpdateDoc(`workflows/${workflow.id}`, { last_run_at: finishedAt, last_error: null, last_step_outputs: outcome.stepOutputs, updated_at: finishedAt }),
      fsUpdateDoc(`workflow_test_listeners/${workflow.id}`, { last_step_outputs: outcome.stepOutputs, updated_at: finishedAt }).catch(() => {}),
    ]);
    if (triggerStep?.config?.response_mode === 'quick_ack') {
      if (triggerStep.config.custom_response?.trim()) {
        try { return NextResponse.json(JSON.parse(triggerStep.config.custom_response)); } catch { /* ignore */ }
      }
      return NextResponse.json({ ok: true, status: 'accepted', caught: true });
    }
    return NextResponse.json({ ok: true, status: 'success', caught: true, duration_ms: outcome.durationMs, steps: outcome.trace.map((t) => ({ label: t.label, status: t.status })) });
  }

  const autoPause = workflow.alert_config?.auto_pause_on_failure !== false;
  const errMsg = outcome.errorMessage || 'Unknown workflow error';
  const failedLabel = outcome.failedStepLabel || 'Unknown Module';
  await fsUpdateDoc(`workflows/${workflow.id}`, {
    ...(autoPause ? { is_active: false, paused_reason: `Auto-paused after failure in ${failedLabel}: ${errMsg.slice(0, 200)}` } : {}),
    last_error: errMsg.slice(0, 500), last_step_outputs: outcome.stepOutputs, last_run_at: finishedAt, updated_at: finishedAt,
  });
  await fsUpdateDoc(`workflow_test_listeners/${workflow.id}`, { last_step_outputs: outcome.stepOutputs, updated_at: finishedAt }).catch(() => {});
  const alertResult = await dispatchFailureAlert({ workflow, failedStepLabel: failedLabel, errorMessage: errMsg, autoPaused: autoPause, originUrl: req.nextUrl.origin });
  await Promise.all([
    fsCreateDoc('execution_logs', {
      workflow_id: workflow.id, user_id: workflow.user_id, workflow_name: workflow.name,
      status: 'failed', file_size_bytes: outcome.bytesTransferred,
      error_message: `[${failedLabel}] ${errMsg}`.slice(0, 1000),
      fb_video_id: null, duration_ms: outcome.durationMs,
      metadata: { webhook_type: webhookType, auto_paused: autoPause, alert_result: alertResult, trace: outcome.trace.slice(0, 25), caught: true },
      created_at: finishedAt,
    }),
    fsIncrementWorkflowStats(workflow.id, false, 0),
  ]);
  return NextResponse.json({ ok: false, status: 'failed', failed_step: failedLabel, error: errMsg, auto_paused: autoPause, alerts: alertResult }, { status: 500 });
}

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) { return handleWebhook(req, context); }
export async function GET(req: NextRequest, context: { params: Promise<{ id: string }> }) { return handleWebhook(req, context); }
export async function PUT(req: NextRequest, context: { params: Promise<{ id: string }> }) { return handleWebhook(req, context); }
