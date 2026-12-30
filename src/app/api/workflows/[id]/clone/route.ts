import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { generateWebhookId } from '@/lib/crypto';
import { ensureSeedData } from '@/lib/firebase/bootstrap';
import { fsCount, fsCreateDoc, fsGetDoc, fsQuery, fsSetDoc } from '@/lib/firebase/firestore-rest';
import { maskAlertConfig, maskWorkflowSteps } from '@/lib/workflow-secrets';
import type { ModuleDefinition, Workflow, WorkflowStep } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const existing = await fsGetDoc<Workflow>(`workflows/${id}`);
  if (!existing || existing.user_id !== user.userId) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const limitCap = user.profile.max_workflows;
  if (limitCap !== null && limitCap !== undefined) {
    const count = await fsCount('workflows', [{ field: 'user_id', op: 'EQUAL', value: user.userId }]);
    if (count >= limitCap) return NextResponse.json({ error: `Scenario limit (${limitCap}) reached.` }, { status: 403 });
  }

  let body: { name?: string } = {};
  try { body = (await req.json()) as { name?: string }; } catch { body = {}; }

  await ensureSeedData();
  const modules = await fsQuery<ModuleDefinition>('module_definitions');
  const now = new Date().toISOString();

  const cloned = await fsCreateDoc<Workflow>('workflows', {
    user_id: user.userId,
    name: body.name?.trim() || `${existing.name} (Copy)`,
    purpose: existing.purpose || existing.description || '',
    description: existing.description || existing.purpose || '',
    folder_id: existing.folder_id ?? null,
    schedule: existing.schedule || 'instant',
    webhook_id: generateWebhookId(),
    webhook_ref_id: existing.webhook_ref_id ?? null,
    webhook_type: existing.webhook_type || 'custom_json',
    webhook_secret: existing.webhook_secret || null,
    is_active: false,
    is_draft: false,
    is_listening_test: false,
    last_test_payload: existing.last_test_payload ?? null,
    last_test_received_at: null,
    saved_test_payload: existing.saved_test_payload ?? null,
    saved_payload_pinned: Boolean(existing.saved_payload_pinned),
    last_capture_mode: existing.last_test_payload ? 'cloned' : null,
    captured_count: 0,
    recent_webhook_payloads: [],
    last_step_outputs: null,
    steps: existing.steps ?? [],
    unlinked_steps: existing.unlinked_steps ?? [],
    settings: existing.settings ?? { max_errors: 3, sequential_processing: false, data_retention_days: 30, allow_incomplete_storage: true },
    alert_config: existing.alert_config ?? { auto_pause_on_failure: true, channel: 'none', use_account_defaults: true },
    total_runs: 0,
    success_runs: 0,
    failed_runs: 0,
    total_bytes_transferred: 0,
    last_error: null,
    last_run_at: null,
    paused_reason: 'Cloned — review settings and activate when ready.',
    created_at: now,
    updated_at: now,
  });

  await fsSetDoc(`workflow_test_listeners/${cloned.id}`, {
    user_id: user.userId,
    is_listening_test: false,
    last_test_payload: existing.last_test_payload ?? null,
    last_test_received_at: null,
    saved_test_payload: existing.saved_test_payload ?? null,
    saved_payload_pinned: Boolean(existing.saved_payload_pinned),
    last_capture_mode: existing.last_test_payload ? 'cloned' : null,
    captured_count: 0,
    recent_webhook_payloads: [],
  });

  return NextResponse.json(
    {
      ...cloned,
      steps: maskWorkflowSteps((cloned.steps ?? []) as WorkflowStep[], modules),
      unlinked_steps: maskWorkflowSteps((cloned.unlinked_steps ?? []) as WorkflowStep[], modules),
      alert_config: maskAlertConfig(cloned.alert_config),
    },
    { status: 201 }
  );
}
