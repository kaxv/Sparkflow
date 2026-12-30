import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { ensureSeedData } from '@/lib/firebase/bootstrap';
import { fsDeleteDoc, fsGetDoc, fsQuery, fsSetDoc, fsUpdateDoc } from '@/lib/firebase/firestore-rest';
import { encryptAlertConfig, encryptWorkflowSteps, maskAlertConfig, maskWorkflowSteps } from '@/lib/workflow-secrets';
import type { ModuleDefinition, ScenarioSettings, Workflow, WorkflowAlertConfig, WorkflowStep } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  await ensureSeedData();
  const [wf, modules] = await Promise.all([fsGetDoc<Workflow>(`workflows/${id}`), fsQuery<ModuleDefinition>('module_definitions')]);
  if (!wf || (wf.user_id !== user.userId && user.profile.role !== 'admin')) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  return NextResponse.json({
    ...wf,
    steps: maskWorkflowSteps((wf.steps ?? []) as WorkflowStep[], modules),
    unlinked_steps: maskWorkflowSteps((wf.unlinked_steps ?? []) as WorkflowStep[], modules),
    alert_config: maskAlertConfig(wf.alert_config),
  });
}

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const existing = await fsGetDoc<Workflow>(`workflows/${id}`);
  if (!existing || existing.user_id !== user.userId) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  const body = (await req.json()) as {
    name?: string;
    purpose?: string;
    description?: string;
    folder_id?: string | null;
    schedule?: string;
    is_active?: boolean;
    is_draft?: boolean;
    is_listening_test?: boolean;
    webhook_ref_id?: string | null;
    clear_caught_data?: boolean;
    saved_test_payload?: Record<string, unknown> | null;
    saved_payload_pinned?: boolean;
    steps?: WorkflowStep[];
    unlinked_steps?: WorkflowStep[];
    settings?: ScenarioSettings;
    alert_config?: WorkflowAlertConfig;
  };

  await ensureSeedData();
  const modules = await fsQuery<ModuleDefinition>('module_definitions');
  const now = new Date().toISOString();
  const updates: Record<string, unknown> = { updated_at: now };

  if (typeof body.name === 'string' && body.name.trim()) updates.name = body.name.trim();
  if (typeof body.purpose === 'string') { updates.purpose = body.purpose.trim(); updates.description = body.purpose.trim(); }
  if (typeof body.description === 'string' && !('purpose' in body)) updates.description = body.description.trim();
  if ('folder_id' in body) updates.folder_id = body.folder_id ?? null;
  if (typeof body.schedule === 'string') updates.schedule = body.schedule;
  if ('webhook_ref_id' in body) updates.webhook_ref_id = body.webhook_ref_id ?? null;
  if (typeof body.is_active === 'boolean') {
    updates.is_active = body.is_active;
    if (body.is_active) { updates.paused_reason = null; updates.is_draft = false; }
  }
  if (typeof body.is_draft === 'boolean') updates.is_draft = body.is_draft;
  if (typeof body.is_listening_test === 'boolean') updates.is_listening_test = body.is_listening_test;
  if (body.settings) updates.settings = body.settings;

  if (body.saved_test_payload !== undefined) {
    updates.saved_test_payload = body.saved_test_payload;
    updates.saved_payload_at = body.saved_test_payload ? now : null;
  }
  if (typeof body.saved_payload_pinned === 'boolean') {
    updates.saved_payload_pinned = body.saved_payload_pinned;
  }

  if (body.clear_caught_data === true) {
    updates.last_test_payload = null;
    updates.last_test_received_at = null;
    updates.last_capture_mode = null;
    updates.captured_count = 0;
    updates.recent_webhook_payloads = [];
    updates.last_step_outputs = null;
    if (!body.saved_payload_pinned) {
      updates.saved_test_payload = null;
      updates.saved_payload_pinned = false;
      updates.saved_payload_at = null;
    }
  }

  if (Array.isArray(body.steps)) {
    const encSteps = await encryptWorkflowSteps(body.steps, modules, (existing.steps ?? []) as WorkflowStep[]);
    updates.steps = encSteps;
    if (encSteps.length > 0 && !body.is_draft) updates.is_draft = false;
    const trig = encSteps.find((s) => s.module_slug === 'webhook_trigger');
    if (trig) {
      updates.webhook_type = trig.config?.webhook_type || 'custom_json';
      updates.webhook_secret = trig.config?.webhook_secret || null;
    }
  }
  if (Array.isArray(body.unlinked_steps)) {
    updates.unlinked_steps = await encryptWorkflowSteps(body.unlinked_steps, modules, (existing.unlinked_steps ?? []) as WorkflowStep[]);
  }
  if (body.alert_config) updates.alert_config = await encryptAlertConfig(body.alert_config, existing.alert_config);

  const updated = await fsUpdateDoc<Workflow>(`workflows/${id}`, updates);

  if (typeof body.is_listening_test === 'boolean' || body.clear_caught_data === true || 'saved_payload_pinned' in body || 'saved_test_payload' in body) {
    await fsSetDoc(`workflow_test_listeners/${id}`, {
      user_id: user.userId,
      is_listening_test: typeof body.is_listening_test === 'boolean' ? body.is_listening_test : Boolean(existing.is_listening_test),
      last_test_payload: body.clear_caught_data ? null : existing.last_test_payload ?? null,
      last_test_received_at: body.clear_caught_data ? null : existing.last_test_received_at ?? null,
      saved_test_payload: body.saved_test_payload !== undefined ? body.saved_test_payload : body.clear_caught_data && !body.saved_payload_pinned ? null : existing.saved_test_payload ?? null,
      saved_payload_pinned: typeof body.saved_payload_pinned === 'boolean' ? body.saved_payload_pinned : Boolean(existing.saved_payload_pinned),
      last_capture_mode: body.clear_caught_data ? null : existing.last_capture_mode ?? null,
      captured_count: body.clear_caught_data ? 0 : Number(existing.captured_count || 0),
      recent_webhook_payloads: body.clear_caught_data ? [] : existing.recent_webhook_payloads ?? [],
      last_step_outputs: body.clear_caught_data ? null : existing.last_step_outputs ?? null,
      updated_at: now,
    });
  }

  return NextResponse.json({
    ...updated,
    steps: maskWorkflowSteps((updated.steps ?? []) as WorkflowStep[], modules),
    unlinked_steps: maskWorkflowSteps((updated.unlinked_steps ?? []) as WorkflowStep[], modules),
    alert_config: maskAlertConfig(updated.alert_config),
  });
}

export async function DELETE(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const existing = await fsGetDoc<Workflow>(`workflows/${id}`);
  if (!existing || (existing.user_id !== user.userId && user.profile.role !== 'admin')) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  await Promise.all([fsDeleteDoc(`workflows/${id}`), fsDeleteDoc(`workflow_test_listeners/${id}`)]);
  return NextResponse.json({ ok: true });
}
