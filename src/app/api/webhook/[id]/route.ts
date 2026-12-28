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

async function parseIncomingPayload(
  req: NextRequest,
  webhookType: string
): Promise<{ payload: Record<string, unknown>; rawText: string }> {
  const queryParams: Record<string, string> = {};
  req.nextUrl.searchParams.forEach((v, k) => {
    queryParams[k] = v;
  });

  if (req.method === 'GET' || webhookType === 'query_params') {
    return {
      payload: {
        ...queryParams,
        webhook_type: webhookType,
        method: req.method,
        received_at: new Date().toISOString(),
      },
      rawText: JSON.stringify(queryParams),
    };
  }

  const ct = (req.headers.get('content-type') || '').toLowerCase();

  if (webhookType === 'form_data' || ct.includes('multipart/form-data') || ct.includes('application/x-www-form-urlencoded')) {
    const out: Record<string, unknown> = { ...queryParams };
    const form = await req.formData();
    form.forEach((val, key) => {
      if (typeof val === 'string') {
        out[key] = val;
      } else {
        out[key] = { name: val.name, type: val.type, size: val.size };
      }
    });
    return {
      payload: { ...out, webhook_type: 'form_data', method: req.method, received_at: new Date().toISOString() },
      rawText: JSON.stringify(out),
    };
  }

  const rawText = await req.text();
  if (webhookType === 'raw_body') {
    return {
      payload: {
        ...queryParams,
        raw_body: rawText,
        content_type: ct || 'text/plain',
        length: rawText.length,
        webhook_type: 'raw_body',
        method: req.method,
        received_at: new Date().toISOString(),
      },
      rawText,
    };
  }

  let bodyObj: Record<string, unknown> = {};
  if (rawText.trim()) {
    try {
      const parsed = JSON.parse(rawText);
      bodyObj = parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : { data: parsed };
    } catch {
      bodyObj = { raw_body: rawText };
    }
  }

  if (webhookType === 'mailhook') {
    return {
      payload: {
        from: bodyObj.from ?? bodyObj.sender ?? '',
        to: bodyObj.to ?? bodyObj.recipient ?? '',
        subject: bodyObj.subject ?? '',
        text: bodyObj.text ?? bodyObj.body ?? '',
        html: bodyObj.html ?? '',
        attachments: bodyObj.attachments ?? [],
        ...bodyObj,
        webhook_type: 'mailhook',
        method: req.method,
        received_at: new Date().toISOString(),
      },
      rawText,
    };
  }

  return {
    payload: {
      ...queryParams,
      ...bodyObj,
      raw_body: rawText.slice(0, 2000),
      webhook_type: webhookType,
      method: req.method,
      received_at: new Date().toISOString(),
    },
    rawText,
  };
}

async function handleWebhook(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const startedAt = Date.now();
  const { id: webhookId } = await context.params;

  const matches = await fsQuery<Workflow>('workflows', {
    where: [{ field: 'webhook_id', op: 'EQUAL', value: webhookId }],
    limit: 1,
  });

  if (matches.length === 0) {
    return NextResponse.json({ ok: false, error: 'Webhook endpoint not found.' }, { status: 404 });
  }

  const workflow = matches[0];
  const triggerStep = (workflow.steps ?? []).find((s) => s.module_slug === 'webhook_trigger');
  const webhookType = triggerStep?.config?.webhook_type || workflow.webhook_type || 'custom_json';

  let parsed: { payload: Record<string, unknown>; rawText: string };
  try {
    parsed = await parseIncomingPayload(req, webhookType);
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Invalid request payload.' },
      { status: 400 }
    );
  }

  // Signed secret verification (header x-webhook-secret or x-hub-signature-256 HMAC)
  const encSecret = triggerStep?.config?.webhook_secret || workflow.webhook_secret || '';
  if (webhookType === 'signed_secret' || (encSecret && isEncrypted(encSecret))) {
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
        return NextResponse.json({ ok: false, error: 'Invalid webhook signature / secret.' }, { status: 401 });
      }
    }
  }

  // One-shot Test Data Capture Mode (when user clicks "Listen for Test Data" in builder)
  if (workflow.is_listening_test) {
    const now = new Date().toISOString();
    await Promise.all([
      fsUpdateDoc(`workflows/${workflow.id}`, {
        last_test_payload: parsed.payload,
        last_test_received_at: now,
        is_listening_test: false,
        updated_at: now,
      }),
      fsSetDoc(`workflow_test_listeners/${workflow.id}`, {
        user_id: workflow.user_id,
        last_test_payload: parsed.payload,
        last_test_received_at: now,
        is_listening_test: false,
      }),
    ]);

    return NextResponse.json({
      ok: true,
      mode: 'test_capture',
      webhook_type: webhookType,
      received_keys: Object.keys(parsed.payload),
    });
  }

  // If workflow is paused, log as skipped
  if (!workflow.is_active) {
    await fsCreateDoc('execution_logs', {
      workflow_id: workflow.id,
      user_id: workflow.user_id,
      workflow_name: workflow.name,
      status: 'skipped',
      file_size_bytes: 0,
      error_message: workflow.paused_reason || 'Workflow is paused.',
      fb_video_id: null,
      duration_ms: Date.now() - startedAt,
      metadata: { webhook_type: webhookType },
      created_at: new Date().toISOString(),
    });
    return NextResponse.json({ ok: false, skipped: true, reason: 'Workflow is paused.' }, { status: 200 });
  }

  // Continuous Live Mode: forward incoming payload immediately to all connected modules & Router branches!
  const outcome = await executeWorkflow({ workflow, payload: parsed.payload, isDryRun: false });
  const now = new Date().toISOString();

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
          webhook_type: webhookType,
          steps_run: outcome.trace.length,
        },
        created_at: now,
      }),
      fsIncrementWorkflowStats(workflow.id, true, outcome.bytesTransferred),
      fsUpdateDoc(`workflows/${workflow.id}`, {
        last_run_at: now,
        last_error: null,
        last_step_outputs: outcome.stepOutputs,
        updated_at: now,
      }),
    ]);

    if (triggerStep?.config?.response_mode === 'quick_ack') {
      if (triggerStep.config.custom_response?.trim()) {
        try {
          return NextResponse.json(JSON.parse(triggerStep.config.custom_response));
        } catch {
          // ignore
        }
      }
      return NextResponse.json({ ok: true, status: 'accepted' });
    }

    return NextResponse.json({
      ok: true,
      status: 'success',
      bytes_transferred: outcome.bytesTransferred,
      fb_video_id: outcome.fbVideoId,
      duration_ms: outcome.durationMs,
      steps: outcome.trace.map((t) => ({ label: t.label, status: t.status, branch: t.branch_label })),
    });
  }

  // FAILURE: Auto-pause (default ON) + Send Alert Notification (Telegram / Email / Both)
  const autoPause = workflow.alert_config?.auto_pause_on_failure !== false;
  const errMsg = outcome.errorMessage || 'Unknown workflow error';
  const failedLabel = outcome.failedStepLabel || 'Unknown Module';

  if (autoPause) {
    await fsUpdateDoc(`workflows/${workflow.id}`, {
      is_active: false,
      paused_reason: `Auto-paused after failure in ${failedLabel}: ${errMsg.slice(0, 200)}`,
      last_error: errMsg.slice(0, 500),
      last_run_at: now,
      updated_at: now,
    });
  } else {
    await fsUpdateDoc(`workflows/${workflow.id}`, {
      last_error: errMsg.slice(0, 500),
      last_run_at: now,
      updated_at: now,
    });
  }

  const originUrl = req.nextUrl.origin;
  const alertResult = await dispatchFailureAlert({
    workflow,
    failedStepLabel: failedLabel,
    errorMessage: errMsg,
    autoPaused: autoPause,
    originUrl,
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
        webhook_type: webhookType,
        auto_paused: autoPause,
        alert_result: alertResult,
      },
      created_at: now,
    }),
    fsIncrementWorkflowStats(workflow.id, false, 0),
  ]);

  return NextResponse.json(
    {
      ok: false,
      status: 'failed',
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

export async function GET(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  return handleWebhook(req, context);
}

export async function PUT(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  return handleWebhook(req, context);
}
