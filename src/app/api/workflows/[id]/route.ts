import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { ensureSeedData } from '@/lib/firebase/bootstrap';
import { fsDeleteDoc, fsGetDoc, fsQuery, fsSetDoc, fsUpdateDoc } from '@/lib/firebase/firestore-rest';
import {
  encryptAlertConfig,
  encryptWorkflowSteps,
  maskAlertConfig,
  maskWorkflowSteps,
} from '@/lib/workflow-secrets';
import type { ModuleDefinition, Workflow, WorkflowAlertConfig, WorkflowStep } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  await ensureSeedData();
  const [wf, modules] = await Promise.all([
    fsGetDoc<Workflow>(`workflows/${id}`),
    fsQuery<ModuleDefinition>('module_definitions'),
  ]);
  if (!wf || (wf.user_id !== user.userId && user.profile.role !== 'admin')) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  return NextResponse.json({
    ...wf,
    steps: maskWorkflowSteps((wf.steps ?? []) as WorkflowStep[], modules),
    alert_config: maskAlertConfig(wf.alert_config),
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const existing = await fsGetDoc<Workflow>(`workflows/${id}`);
  if (!existing || existing.user_id !== user.userId) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  let body: {
    name?: string;
    description?: string;
    is_active?: boolean;
    is_listening_test?: boolean;
    clear_caught_data?: boolean;
    steps?: WorkflowStep[];
    alert_config?: WorkflowAlertConfig;
  } = {};
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  await ensureSeedData();
  const modules = await fsQuery<ModuleDefinition>('module_definitions');
  const now = new Date().toISOString();
  const existingRec = existing as unknown as Record<string, unknown>;
  const updates: Record<string, unknown> = { updated_at: now };

  // Detect New Data / Wait for New Data click (is_listening_test: true) ya explicit Clear
  // par turant purana caught webhook data delete ho jayega (bina UI change ke).
  const shouldClearOldData = body.is_listening_test === true || body.clear_caught_data === true;

  if (typeof body.name === 'string' && body.name.trim()) updates.name = body.name.trim();
  if (typeof body.description === 'string') updates.description = body.description.trim();
  if (typeof body.is_active === 'boolean') {
    updates.is_active = body.is_active;
    if (body.is_active) updates.paused_reason = null;
  }
  if (typeof body.is_listening_test === 'boolean') {
    updates.is_listening_test = body.is_listening_test;
  }
  if (shouldClearOldData) {
    updates.last_test_payload = null;
    updates.last_test_received_at = null;
    updates.last_capture_mode = null;
    updates.captured_count = 0;
    updates.recent_webhook_payloads = [];
    // Empty object {} bhejte hain taaki onSnapshot listener UI ke in-memory stepOutputs ko turant reset kare
    updates.last_step_outputs = {};
  }
  if (Array.isArray(body.steps)) {
    const encSteps = await encryptWorkflowSteps(
      body.steps,
      modules,
      (existing.steps ?? []) as WorkflowStep[]
    );
    updates.steps = encSteps;
    const trig = encSteps.find((s) => s.module_slug === 'webhook_trigger');
    if (trig) {
      updates.webhook_type = trig.config?.webhook_type || 'custom_json';
      updates.webhook_secret = trig.config?.webhook_secret || null;
    }
  }
  if (body.alert_config) {
    updates.alert_config = await encryptAlertConfig(body.alert_config, existing.alert_config);
  }

  const updated = await fsUpdateDoc<Workflow>(`workflows/${id}`, updates);

  // Sync workflow_test_listeners/{id} immediately so real-time UI drops old webhook data right away
  if (typeof body.is_listening_test === 'boolean' || body.clear_caught_data === true) {
    await fsSetDoc(`workflow_test_listeners/${id}`, {
      user_id: user.userId,
      is_listening_test:
        typeof body.is_listening_test === 'boolean'
          ? body.is_listening_test
          : Boolean(existing.is_listening_test),
      last_test_payload: shouldClearOldData ? null : (existing.last_test_payload ?? null),
      last_test_received_at: shouldClearOldData ? null : (existing.last_test_received_at ?? null),
      last_capture_mode: shouldClearOldData ? null : (existingRec.last_capture_mode ?? null),
      captured_count: shouldClearOldData ? 0 : Number(existingRec.captured_count || 0),
      recent_webhook_payloads: shouldClearOldData
        ? []
        : (Array.isArray(existingRec.recent_webhook_payloads)
            ? existingRec.recent_webhook_payloads
            : []),
      last_step_outputs: shouldClearOldData ? {} : (existing.last_step_outputs ?? {}),
      updated_at: now,
    });
  }

  return NextResponse.json({
    ...updated,
    steps: maskWorkflowSteps((updated.steps ?? []) as WorkflowStep[], modules),
    alert_config: maskAlertConfig(updated.alert_config),
  });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const existing = await fsGetDoc<Workflow>(`workflows/${id}`);
  if (!existing || (existing.user_id !== user.userId && user.profile.role !== 'admin')) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  await Promise.all([
    fsDeleteDoc(`workflows/${id}`),
    fsDeleteDoc(`workflow_test_listeners/${id}`),
  ]);
  return NextResponse.json({ ok: true });
}
