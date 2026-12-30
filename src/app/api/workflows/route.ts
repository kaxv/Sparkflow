import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { generateWebhookId } from '@/lib/crypto';
import { ensureSeedData } from '@/lib/firebase/bootstrap';
import { fsCount, fsCreateDoc, fsQuery, fsSetDoc } from '@/lib/firebase/firestore-rest';
import { encryptAlertConfig, encryptWorkflowSteps, maskAlertConfig, maskWorkflowSteps } from '@/lib/workflow-secrets';
import type { ModuleDefinition, ScenarioSettings, Workflow, WorkflowAlertConfig, WorkflowStep } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const search = req.nextUrl.searchParams.get('q')?.trim().toLowerCase() || '';
  const status = req.nextUrl.searchParams.get('status') || 'all';
  const page = Math.max(1, Number(req.nextUrl.searchParams.get('page') || 1));
  const limit = Math.min(100, Math.max(1, Number(req.nextUrl.searchParams.get('limit') || 50)));
  const offset = (page - 1) * limit;

  const filters: { field: string; op: 'EQUAL'; value: string | boolean }[] = [
    { field: 'user_id', op: 'EQUAL', value: user.userId },
  ];
  if (status === 'active') filters.push({ field: 'is_active', op: 'EQUAL', value: true });
  if (status === 'paused') filters.push({ field: 'is_active', op: 'EQUAL', value: false });

  await ensureSeedData();
  const modules = await fsQuery<ModuleDefinition>('module_definitions');

  let items: Workflow[] = [];
  let total = 0;

  if (search) {
    const all = await fsQuery<Workflow>('workflows', {
      where: filters, orderBy: [{ field: 'created_at', direction: 'DESCENDING' }], limit: 500,
    });
    const matched = all.filter((w) =>
      w.name.toLowerCase().includes(search) || (w.purpose || w.description || '').toLowerCase().includes(search)
    );
    total = matched.length;
    items = matched.slice(offset, offset + limit);
  } else {
    const [pageRows, count] = await Promise.all([
      fsQuery<Workflow>('workflows', { where: filters, orderBy: [{ field: 'created_at', direction: 'DESCENDING' }], offset, limit }),
      fsCount('workflows', filters),
    ]);
    items = pageRows;
    total = count;
  }

  const masked = items.map((wf) => ({
    ...wf,
    steps: maskWorkflowSteps((wf.steps ?? []) as WorkflowStep[], modules),
    unlinked_steps: maskWorkflowSteps((wf.unlinked_steps ?? []) as WorkflowStep[], modules),
    alert_config: maskAlertConfig(wf.alert_config),
  }));
  return NextResponse.json({ items: masked, total, page, limit });
}

export async function POST(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const limitCap = user.profile.max_workflows;
  if (limitCap !== null && limitCap !== undefined) {
    const count = await fsCount('workflows', [{ field: 'user_id', op: 'EQUAL', value: user.userId }]);
    if (count >= limitCap) return NextResponse.json({ error: `Scenario limit (${limitCap}) reached. Contact admin.` }, { status: 403 });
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
    steps?: WorkflowStep[];
    unlinked_steps?: WorkflowStep[];
    settings?: ScenarioSettings;
    alert_config?: WorkflowAlertConfig;
  };

  if (!body.name?.trim()) {
    return NextResponse.json({ error: 'Scenario name is required.' }, { status: 400 });
  }

  await ensureSeedData();
  const modules = await fsQuery<ModuleDefinition>('module_definitions');
  const encryptedSteps = await encryptWorkflowSteps(body.steps ?? [], modules);
  const encryptedUnlinked = await encryptWorkflowSteps(body.unlinked_steps ?? [], modules);
  const encryptedAlert = await encryptAlertConfig(body.alert_config, undefined);
  const triggerStep = encryptedSteps.find((s) => s.module_slug === 'webhook_trigger');
  const now = new Date().toISOString();

  const created = await fsCreateDoc<Workflow>('workflows', {
    user_id: user.userId,
    name: body.name.trim(),
    purpose: (body.purpose || body.description || '').trim(),
    description: (body.description || body.purpose || '').trim(),
    folder_id: body.folder_id ?? null,
    schedule: body.schedule || 'instant',
    webhook_id: generateWebhookId(),
    webhook_ref_id: body.webhook_ref_id ?? null,
    webhook_type: triggerStep?.config?.webhook_type || 'custom_json',
    webhook_secret: triggerStep?.config?.webhook_secret || null,
    is_active: body.is_active ?? false,
    is_draft: body.is_draft ?? (body.steps?.length ? false : true),
    is_listening_test: body.is_listening_test ?? false,
    last_test_payload: null,
    last_test_received_at: null,
    saved_test_payload: null,
    saved_payload_pinned: false,
    saved_payload_at: null,
    last_step_outputs: null,
    steps: encryptedSteps,
    unlinked_steps: encryptedUnlinked,
    settings: body.settings ?? { max_errors: 3, sequential_processing: false, data_retention_days: 30, allow_incomplete_storage: true },
    alert_config: encryptedAlert,
    total_runs: 0,
    success_runs: 0,
    failed_runs: 0,
    total_bytes_transferred: 0,
    last_error: null,
    last_run_at: null,
    paused_reason: null,
    created_at: now,
    updated_at: now,
  });

  await fsSetDoc(`workflow_test_listeners/${created.id}`, {
    user_id: user.userId,
    is_listening_test: created.is_listening_test,
    last_test_payload: null,
    last_test_received_at: null,
    saved_test_payload: null,
    saved_payload_pinned: false,
  });

  return NextResponse.json(
    {
      ...created,
      steps: maskWorkflowSteps((created.steps ?? []) as WorkflowStep[], modules),
      unlinked_steps: maskWorkflowSteps((created.unlinked_steps ?? []) as WorkflowStep[], modules),
      alert_config: maskAlertConfig(created.alert_config),
    },
    { status: 201 }
  );
}
