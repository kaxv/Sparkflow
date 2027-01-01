import { NextResponse, type NextRequest } from 'next/server';
import { dispatchFailureAlert } from '@/lib/alerts';
import { decrypt, hmacSha256Hex, isEncrypted, safeCompare } from '@/lib/crypto';
import { executeWorkflow } from '@/lib/execution-engine';
import {
  fsCreateDoc,
  fsIncrementWorkflowStats,
  fsQuery,
  fsSetDoc,
  fsUpdateDoc,
} from '@/lib/firebase/firestore-rest';
import type { Workflow } from '@/lib/types';

export const dynamic = 'force-dynamic';

const MAX_RECENT_CAPTURES = 5;
const MAX_BODY_BYTES = 5 * 1024 * 1024; // 5 MB safety cap for Cloudflare Workers
const META_KEYS = new Set(['webhook_type', 'method', 'received_at']);

type CaptureMode = 'live' | 'test_listen' | 'paused';

interface CaptureRecord {
  id: string;
  received_at: string;
  method: string;
  mode: CaptureMode;
  webhook_type: 'custom_json';
  keys: string[];
  payload: Record<string, unknown>;
}

function trimForStorage(value: unknown, maxStr = 600, maxDepth = 3): unknown {
  if (value === null || value === undefined) return null;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string') {
    return value.length > maxStr ? `${value.slice(0, maxStr)}...` : value;
  }
  if (maxDepth <= 0) return '[nested]';
  if (Array.isArray(value)) {
    return value.slice(0, 15).map((item) => trimForStorage(item, maxStr, maxDepth - 1));
  }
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
  existing: unknown,
  payload: Record<string, unknown>,
  method: string,
  mode: CaptureMode,
  now: string
): CaptureRecord[] {
  const userKeys = Object.keys(payload).filter((k) => !META_KEYS.has(k));
  const cleanPayload = (trimForStorage(payload, 500, 3) ?? {}) as Record<string, unknown>;
  const entry: CaptureRecord = {
    id: `cap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    received_at: now,
    method,
    mode,
    webhook_type: 'custom_json',
    keys: (userKeys.length > 0 ? userKeys : Object.keys(payload)).slice(0, 25),
    payload: cleanPayload,
  };
  const prev = Array.isArray(existing) ? (existing as CaptureRecord[]) : [];
  return [entry, ...prev].slice(0, MAX_RECENT_CAPTURES);
}

async function persistCaughtWebhook(params: {
  workflow: Workflow;
  payload: Record<string, unknown>;
  method: string;
  mode: CaptureMode;
  now: string;
  clearListening: boolean;
  replaceOldData?: boolean;
  stepOutputs?: Record<string, Record<string, unknown>> | null;
}) {
  const {
    workflow,
    payload,
    method,
    mode,
    now,
    clearListening,
    replaceOldData = false,
    stepOutputs,
  } = params;
  const wfRec = workflow as unknown as Record<string, unknown>;
  const recent = buildSafeRecentList(
    replaceOldData ? [] : wfRec.recent_webhook_payloads,
    payload,
    method,
    mode,
    now
  );
  const nextCount = replaceOldData ? 1 : Number(wfRec.captured_count || 0) + 1;
  const storedPayload = (trimForStorage(payload, 4000, 5) ?? {}) as Record<string, unknown>;
  const resolvedStepOutputs =
    stepOutputs !== undefined
      ? stepOutputs
      : replaceOldData
        ? {}
        : (wfRec.last_step_outputs ?? {});

  const wfPatch: Record<string, unknown> = {
    last_test_payload: storedPayload,
    last_test_received_at: now,
    last_capture_mode: mode,
    captured_count: nextCount,
    recent_webhook_payloads: recent,
    updated_at: now,
  };
  if (clearListening) {
    wfPatch.is_listening_test = false;
  }
  if (replaceOldData || stepOutputs !== undefined) {
    wfPatch.last_step_outputs = resolvedStepOutputs;
  }

  const listenerDoc: Record<string, unknown> = {
    user_id: workflow.user_id,
    is_listening_test: clearListening ? false : Boolean(workflow.is_listening_test),
    last_test_payload: storedPayload,
    last_test_received_at: now,
    last_capture_mode: mode,
    captured_count: nextCount,
    recent_webhook_payloads: recent,
    last_step_outputs: resolvedStepOutputs,
    updated_at: now,
  };

  await Promise.all([
    fsUpdateDoc(`workflows/${workflow.id}`, wfPatch),
    fsSetDoc(`workflow_test_listeners/${workflow.id}`, listenerDoc),
  ]);

  return { nextCount, recent, storedPayload };
}

/**
 * Single-read JSON-only parser:
 * - Reads the request body stream ONCE using req.text()
 * - Never calls req.json() or req.formData()
 * - Reuses rawText for HMAC-SHA256 verification so body is never read twice
 */
async function readJsonOnce(
  req: NextRequest
): Promise<
  | { ok: true; payload: Record<string, unknown>; rawText: string }
  | { ok: false; status: number; error: string }
> {
  const contentLength = Number(req.headers.get('content-length') || 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return {
      ok: false,
      status: 413,
      error: 'JSON payload too large (max 5 MB).',
    };
  }

  if (req.bodyUsed) {
    return {
      ok: false,
      status: 400,
      error: 'Request body was already consumed before the webhook handler ran.',
    };
  }

  let rawText = '';
  try {
    rawText = await req.text();
  } catch (err) {
    return {
      ok: false,
      status: 400,
      error: err instanceof Error ? err.message : 'Failed to read request body.',
    };
  }

  if (rawText.length > MAX_BODY_BYTES) {
    return {
      ok: false,
      status: 413,
      error: 'JSON payload too large (max 5 MB).',
    };
  }

  // Strip optional UTF-8 BOM without altering rawText used for HMAC verification
  const cleanText = rawText.replace(/^\uFEFF/, '');
  if (!cleanText.trim()) {
    return {
      ok: false,
      status: 400,
      error: 'Empty request body. Only valid JSON payload is supported.',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleanText);
  } catch {
    return {
      ok: false,
      status: 400,
      error: 'Invalid JSON body. Send valid JSON with Content-Type: application/json.',
    };
  }

  const bodyObj: Record<string, unknown> =
    parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : { data: parsed };

  return {
    ok: true,
    rawText,
    payload: {
      ...bodyObj,
      webhook_type: 'custom_json',
      method: req.method,
      received_at: new Date().toISOString(),
    },
  };
}

async function handleWebhook(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const startedAt = Date.now();
  const { id: webhookId } = await context.params;

  // Read body stream IMMEDIATELY and ONLY ONCE before any Firestore call
  const parsed = await readJsonOnce(req);
  if (!parsed.ok) {
    return NextResponse.json(
      { ok: false, error: parsed.error },
      { status: parsed.status }
    );
  }

  const matches = await fsQuery<Workflow>('workflows', {
    where: [{ field: 'webhook_id', op: 'EQUAL', value: webhookId }],
    limit: 1,
  });

  if (matches.length === 0) {
    return NextResponse.json(
      { ok: false, error: 'Webhook endpoint not found.' },
      { status: 404 }
    );
  }

  const workflow = matches[0];
  const triggerStep = (workflow.steps ?? []).find((s) => s.module_slug === 'webhook_trigger');

  // Optional secret / HMAC verification using the SAME single rawText
  const encSecret = triggerStep?.config?.webhook_secret || workflow.webhook_secret || '';
  if (encSecret && isEncrypted(encSecret)) {
    const expected = await decrypt(encSecret);
    const headerSecret = req.headers.get('x-webhook-secret') || '';
    const hmacSig = req.headers.get('x-hub-signature-256') || '';
    let valid = headerSecret ? safeCompare(headerSecret, expected) : false;
    if (!valid && hmacSig.startsWith('sha256=')) {
      const computed = `sha256=${await hmacSha256Hex(expected, parsed.rawText)}`;
      valid = safeCompare(hmacSig, computed);
    }
    if (!valid) {
      return NextResponse.json(
        { ok: false, error: 'Invalid webhook signature / secret.' },
        { status: 401 }
      );
    }
  }

  const now = new Date().toISOString();

  // 1) One-shot Test Data Capture Mode ("Detect / Wait for New Data")
  // replaceOldData: true ensures only the fresh payload is kept even under a race condition
  if (workflow.is_listening_test) {
    const saved = await persistCaughtWebhook({
      workflow,
      payload: parsed.payload,
      method: req.method,
      mode: 'test_listen',
      now,
      clearListening: true,
      replaceOldData: true,
    });

    return NextResponse.json({
      ok: true,
      mode: 'test_capture',
      webhook_type: 'custom_json',
      captured_count: saved.nextCount,
      received_keys: Object.keys(parsed.payload).filter((k) => !META_KEYS.has(k)),
    });
  }

  // 2) Paused Mode: Catch & save latest JSON, skip execution
  if (!workflow.is_active) {
    const saved = await persistCaughtWebhook({
      workflow,
      payload: parsed.payload,
      method: req.method,
      mode: 'paused',
      now,
      clearListening: false,
    });

    await fsCreateDoc('execution_logs', {
      workflow_id: workflow.id,
      user_id: workflow.user_id,
      workflow_name: workflow.name,
      status: 'skipped',
      file_size_bytes: 0,
      error_message:
        workflow.paused_reason || 'Workflow paused — JSON payload caught and saved for testing.',
      fb_video_id: null,
      duration_ms: Date.now() - startedAt,
      metadata: {
        webhook_type: 'custom_json',
        caught: true,
        captured_count: saved.nextCount,
      },
      created_at: now,
    });

    return NextResponse.json(
      {
        ok: true,
        skipped: true,
        caught: true,
        captured_count: saved.nextCount,
        reason: 'Workflow is paused, JSON payload caught and saved in builder.',
      },
      { status: 200 }
    );
  }

  // 3) 24/7 Live Mode: Persist JSON FIRST, then execute connected modules
  const caught = await persistCaughtWebhook({
    workflow,
    payload: parsed.payload,
    method: req.method,
    mode: 'live',
    now,
    clearListening: false,
  });

  const outcome = await executeWorkflow({
    workflow,
    payload: parsed.payload,
    isDryRun: false,
  });
  const finishedAt = new Date().toISOString();

  if (outcome.ok) {
    await Promise.all([
      fsCreateDoc('execution_logs', {
        workflow_id: workflow.id,
        user_id: workflow.user_id,
        workflow_name: workflow.name,
        status: 'success',
        file_size_bytes: outcome.bytesTransferred,
        error_message: null,
        fb_video_id: outcome.fbVideoId,
        duration_ms: outcome.durationMs,
        metadata: {
          webhook_type: 'custom_json',
          steps_run: outcome.trace.length,
          captured_count: caught.nextCount,
        },
        created_at: finishedAt,
      }),
      fsIncrementWorkflowStats(workflow.id, true, outcome.bytesTransferred),
      fsUpdateDoc(`workflows/${workflow.id}`, {
        last_run_at: finishedAt,
        last_error: null,
        last_step_outputs: outcome.stepOutputs,
        updated_at: finishedAt,
      }),
      fsUpdateDoc(`workflow_test_listeners/${workflow.id}`, {
        last_step_outputs: outcome.stepOutputs,
        updated_at: finishedAt,
      }).catch(() => {}),
    ]);

    if (triggerStep?.config?.response_mode === 'quick_ack') {
      if (triggerStep.config.custom_response?.trim()) {
        try {
          return NextResponse.json(JSON.parse(triggerStep.config.custom_response));
        } catch {
          // fall through to default ack
        }
      }
      return NextResponse.json({ ok: true, status: 'accepted', caught: true });
    }

    return NextResponse.json({
      ok: true,
      status: 'success',
      caught: true,
      captured_count: caught.nextCount,
      bytes_transferred: outcome.bytesTransferred,
      fb_video_id: outcome.fbVideoId,
      duration_ms: outcome.durationMs,
      steps: outcome.trace.map((t) => ({
        label: t.label,
        status: t.status,
        branch: t.branch_label,
      })),
    });
  }

  // Failure: Auto-pause + sync step outputs + send alert
  const autoPause = workflow.alert_config?.auto_pause_on_failure !== false;
  const errMsg = outcome.errorMessage || 'Unknown workflow error';
  const failedLabel = outcome.failedStepLabel || 'Unknown Module';

  await Promise.all([
    fsUpdateDoc(`workflows/${workflow.id}`, {
      ...(autoPause
        ? {
            is_active: false,
            paused_reason: `Auto-paused after failure in ${failedLabel}: ${errMsg.slice(0, 200)}`,
          }
        : {}),
      last_error: errMsg.slice(0, 500),
      last_step_outputs: outcome.stepOutputs,
      last_run_at: finishedAt,
      updated_at: finishedAt,
    }),
    fsUpdateDoc(`workflow_test_listeners/${workflow.id}`, {
      last_step_outputs: outcome.stepOutputs,
      updated_at: finishedAt,
    }).catch(() => {}),
  ]);

  const alertResult = await dispatchFailureAlert({
    workflow,
    failedStepLabel: failedLabel,
    errorMessage: errMsg,
    autoPaused: autoPause,
    originUrl: req.nextUrl.origin,
  });

  await Promise.all([
    fsCreateDoc('execution_logs', {
      workflow_id: workflow.id,
      user_id: workflow.user_id,
      workflow_name: workflow.name,
      status: 'failed',
      file_size_bytes: outcome.bytesTransferred,
      error_message: `[${failedLabel}] ${errMsg}`.slice(0, 1000),
      fb_video_id: null,
      duration_ms: outcome.durationMs,
      metadata: {
        webhook_type: 'custom_json',
        auto_paused: autoPause,
        alert_result: alertResult,
        caught: true,
        captured_count: caught.nextCount,
      },
      created_at: finishedAt,
    }),
    fsIncrementWorkflowStats(workflow.id, false, 0),
  ]);

  return NextResponse.json(
    {
      ok: false,
      status: 'failed',
      caught: true,
      captured_count: caught.nextCount,
      failed_step: failedLabel,
      error: errMsg,
      auto_paused: autoPause,
      alerts: alertResult,
    },
    { status: 500 }
  );
}

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  return handleWebhook(req, context);
}

export async function PUT(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  return handleWebhook(req, context);
}

export async function GET() {
  return NextResponse.json(
    { ok: false, error: 'Only POST or PUT requests with a JSON body are supported.' },
    { status: 405 }
  );
}
