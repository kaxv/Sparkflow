import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { executeWorkflow } from '@/lib/execution-engine';
import { fsCreateDoc, fsGetDoc, fsUpdateDoc } from '@/lib/firebase/firestore-rest';
import type { Workflow } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const wf = await fsGetDoc<Workflow>(`workflows/${id}`);
  if (!wf || wf.user_id !== user.userId) {
    return NextResponse.json({ error: 'Workflow not found.' }, { status: 404 });
  }

  let body: { payload?: Record<string, unknown> } = {};
  try {
    body = (await req.json()) as { payload?: Record<string, unknown> };
  } catch {
    body = {};
  }

  const testPayload =
    body.payload && typeof body.payload === 'object'
      ? body.payload
      : wf.last_test_payload ?? {
          title: 'Sparkflow Live Test',
          description: 'Sample test payload from visual builder',
          video_url: 'https://example.com/sample.mp4',
        };

  const outcome = await executeWorkflow({ workflow: wf, payload: testPayload, isDryRun: true });
  const now = new Date().toISOString();

  await Promise.all([
    fsUpdateDoc(`workflows/${wf.id}`, {
      last_test_payload: testPayload,
      last_step_outputs: outcome.stepOutputs,
      last_run_at: now,
      updated_at: now,
    }),
    fsCreateDoc('execution_logs', {
      workflow_id: wf.id,
      user_id: wf.user_id,
      workflow_name: `${wf.name} [TEST]`,
      status: outcome.ok ? 'success' : 'failed',
      file_size_bytes: outcome.bytesTransferred,
      error_message: outcome.ok ? null : `[${outcome.failedStepLabel}] ${outcome.errorMessage}`.slice(0, 1000),
      fb_video_id: outcome.fbVideoId,
      duration_ms: outcome.durationMs,
      metadata: { mode: 'live_test', steps_run: outcome.trace.length },
      created_at: now,
    }),
  ]);

  return NextResponse.json(outcome, { status: outcome.ok ? 200 : 500 });
}
