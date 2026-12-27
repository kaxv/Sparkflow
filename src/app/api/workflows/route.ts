import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { ensureSeedData } from '@/lib/firebase/bootstrap';
import { fsCount, fsCreateDoc, fsQuery, fsSetDoc } from '@/lib/firebase/firestore-rest';
import { generateWebhookId } from '@/lib/crypto';
import { encryptWorkflowSteps, maskWorkflowSteps } from '@/lib/workflow-secrets';
import type { ModuleDefinition, Workflow, WorkflowStep } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const search = req.nextUrl.searchParams.get('q')?.trim().toLowerCase() || '';
  const status = req.nextUrl.searchParams.get('status') || 'all';
  const page = Math.max(1, Number(req.nextUrl.searchParams.get('page') || 1));
  const limit = Math.min(50, Math.max(1, Number(req.nextUrl.searchParams.get('limit') || 20)));
  const offset = (page - 1) * limit;

  const filters: { field: string; op: 'EQUAL'; value: string | boolean }[] = [
    { field: 'user_id', op: 'EQUAL', value: user.userId },
  ];
  if (status === 'active') filters.push({ field: 'is_active', op: 'EQUAL', value: true });
  if (status === 'paused') filters.push({ field: 'is_active', op: 'EQUAL', value: false });

  await ensureSeedData();
  const [modules] = await Promise.all([fsQuery<ModuleDefinition>('module_definitions')]);

  let items: Workflow[] = [];
  let total = 0;

  if (search) {
    // Firestore has no native case-insensitive substring query; filter user-scoped slice
    const all = await fsQuery<Workflow>('workflows', {
      where: filters,
      orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
      limit: 500,
    });
    const matched = all.filter((w) => w.name.toLowerCase().includes(search));
    total = matched.length;
    items = matched.slice(offset, offset + limit);
  } else {
    const [pageRows, count] = await Promise.all([
      fsQuery<Workflow>('workflows', {
        where: filters,
        orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
        offset,
        limit,
      }),
      fsCount('workflows', filters),
    ]);
    items = pageRows;
    total = count;
  }

  const masked = items.map((wf) => ({
    ...wf,
    steps: maskWorkflowSteps((wf.steps ?? []) as WorkflowStep[], modules),
  }));

  return NextResponse.json({ items: masked, total, page, limit });
}

export async function POST(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const limitCap = user.profile.max_workflows;
  if (limitCap !== null && limitCap !== undefined) {
    const count = await fsCount('workflows', [
      { field: 'user_id', op: 'EQUAL', value: user.userId },
    ]);
    if (count >= limitCap) {
      return NextResponse.json(
        { error: `Workflow limit (${limitCap}) reached. Contact admin.` },
        { status: 403 }
      );
    }
  }

  const body = (await req.json()) as {
    name?: string;
    is_active?: boolean;
    is_listening_test?: boolean;
    steps?: WorkflowStep[];
  };

  if (!body.name?.trim()) {
    return NextResponse.json({ error: 'Workflow name is required.' }, { status: 400 });
  }

  await ensureSeedData();
  const modules = await fsQuery<ModuleDefinition>('module_definitions');
  const encryptedSteps = await encryptWorkflowSteps(body.steps ?? [], modules);
  const now = new Date().toISOString();

  const created = await fsCreateDoc<Workflow>('workflows', {
    user_id: user.userId,
    name: body.name.trim(),
    webhook_id: generateWebhookId(),
    webhook_secret: null,
    is_active: body.is_active ?? true,
    is_listening_test: body.is_listening_test ?? false,
    last_test_payload: null,
    last_test_received_at: null,
    steps: encryptedSteps,
    total_runs: 0,
    success_runs: 0,
    failed_runs: 0,
    total_bytes_transferred: 0,
    created_at: now,
    updated_at: now,
  });

  await fsSetDoc(`workflow_test_listeners/${created.id}`, {
    user_id: user.userId,
    is_listening_test: created.is_listening_test,
    last_test_payload: null,
    last_test_received_at: null,
  });

  return NextResponse.json(
    {
      ...created,
      steps: maskWorkflowSteps((created.steps ?? []) as WorkflowStep[], modules),
    },
    { status: 201 }
  );
}
