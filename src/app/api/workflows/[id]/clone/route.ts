import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { generateWebhookId } from '@/lib/crypto';
import { ensureSeedData } from '@/lib/firebase/bootstrap';
import { fsCount, fsCreateDoc, fsGetDoc, fsQuery, fsSetDoc } from '@/lib/firebase/firestore-rest';
import { maskAlertConfig, maskWorkflowSteps } from '@/lib/workflow-secrets';
import type { ModuleDefinition, Workflow, WorkflowStep } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const existing = await fsGetDoc<Workflow>(`workflows/${id}`);
  if (!existing || existing.user_id !== user.userId) {
    return NextResponse.json({ error: 'Workflow not found.' }, { status: 404 });
  }

  const limitCap = user.profile.max_workflows;
  if (limitCap !== null && limitCap !== undefined) {
    const count = await fsCount('workflows', [
      { field: 'user_id', op: 'EQUAL', value: user.userId },
    ]);
    if (count >= limitCap) {
      return NextResponse.json(
        { error: `Workflow limit (${limitCap}) reached.` },
        { status: 403 }
      );
    }
  }

  let body: { name?: string } = {};
  try {
    body = (await req.json()) as { name?: string };
  } catch {
    body = {};
  }

  await ensureSeedData();
  const modules = await fsQuery<ModuleDefinition>('module_definitions');
  const now = new Date().toISOString();
  const cloneName = body.name?.trim() || `${existing.name} (Copy)`;

  // Keep encrypted tokens intact so user can simply swap Page ID / values inside cloned workflow!
  const cloned = await fsCreateDoc<Workflow>('workflows', {
    user_id: user.userId,
    name: cloneName,
    description: existing.description || '',
    webhook_id: generateWebhookId(),
    webhook_type: existing.webhook_type || 'custom_json',
    webhook_secret: existing.webhook_secret || null,
    is_active: false, // Paused on clone to avoid accidental duplicate posting
    is_listening_test: false,
    last_test_payload: existing.last_test_payload ?? null,
    last_test_received_at: null,
    last_step_outputs: null,
    steps: existing.steps ?? [],
    alert_config: existing.alert_config ?? {
      auto_pause_on_failure: true,
      channel: 'none',
      use_account_defaults: true,
    },
    total_runs: 0,
    success_runs: 0,
    failed_runs: 0,
    total_bytes_transferred: 0,
    last_error: null,
    last_run_at: null,
    paused_reason: 'Cloned — review settings & activate when ready.',
    created_at: now,
    updated_at: now,
  });

  await fsSetDoc(`workflow_test_listeners/${cloned.id}`, {
    user_id: user.userId,
    is_listening_test: false,
    last_test_payload: null,
    last_test_received_at: null,
  });

  return NextResponse.json(
    {
      ...cloned,
      steps: maskWorkflowSteps((cloned.steps ?? []) as WorkflowStep[], modules),
      alert_config: maskAlertConfig(cloned.alert_config),
    },
    { status: 201 }
  );
}
