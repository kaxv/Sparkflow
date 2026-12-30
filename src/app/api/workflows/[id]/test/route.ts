import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { executeWorkflow } from '@/lib/execution-engine';
import { fsCreateDoc, fsGetDoc, fsSetDoc, fsUpdateDoc } from '@/lib/firebase/firestore-rest';
import type { Workflow } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const wf = await fsGetDoc<Workflow>(`workflows/${id}`);
  if (!wf || wf.user_id !== user.userId) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  let body: { payload?: Record<string, unknown>; use_existing?: boolean } = {};
  try { body = (await req.json()) as { payload?: Record<string, unknown>; use_existing?: boolean }; } catch { body = {}; }

  const fallbackPayload = wf.saved_payload_pinned && wf.saved_test_payload
    ? wf.saved_test_payload
    : wf.last_test_payload ?? { title: 'Sparkflow Live Test', description: 'Sample test payload', video_url: 'https://example.com/sample.mp4' };

  const testPayload = !body.use_existing && body.payload && typeof body.payload === 'object'
    ? body.payload
    : fallbackPayload;

  const outcome = await executeWorkflow({ workflow: wf, payload: testPayload, isDryRun: true });
  const now = new Date().toISOString();

  await Promise.all([
    fsUpdateDoc(`workflows/${wf.id}`, {
      last_test_payload: wf.last_test_payload ?? testPayload,
      last_test_received_at: wf.last_test_received_at || now,
      last_capture_mode: wf.last_capture_mode || 'manual_test',
      last_step_outputs: outcome.stepOutputs,
      last_run_at: now,
      updated_at: now,
    }),
    fsSetDoc(`workflow_test_listeners/${wf.id}`, {
      user_id: wf.user_id,
      is_listening_test: Boolean(wf.is_listening_test),
      last_test_payload: wf.last_test_payload ?? testPayload,
      last_test_received_at: wf.last_test_received_at || now,
      saved_test_payload: wf.saved_test_payload ?? null,
      saved_payload_pinned: Boolean(wf.saved_payload_pinned),
      last_capture_mode: wf.last_capture_mode || 'manual_test',
      captured_count: Number(wf.captured_count || 0),
      recent_webhook_payloads: wf.recent_webhook_payloads ?? [],
      last_step_outputs: outcome.stepOutputs,
      updated_at: now,
    }),
    fsCreateDoc('execution_logs', {
      workflow_id: wf.id, user_id: wf.user_id, workflow_name: `${wf.name} [TEST]`,
      status: outcome.ok ? 'success' : 'failed',
      file_size_bytes: outcome.bytesTransferred,
      error_message: outcome.ok ? null : `[${outcome.failedStepLabel}] ${outcome.errorMessage}`.slice(0, 1000),
      fb_video_id: outcome.fbVideoId,
      duration_ms: outcome.durationMs,
      metadata: { mode: body.use_existing ? 'test_saved_data' : 'live_test', steps_run: outcome.trace.length, trace: outcome.trace.slice(0, 25) },
      created_at: now,
    }),
  ]);

  return NextResponse.json(outcome, { status: outcome.ok ? 200 : 500 });
}
