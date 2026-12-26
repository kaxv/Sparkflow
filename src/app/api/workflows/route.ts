import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { generateWebhookId } from '@/lib/crypto';
import { encryptWorkflowSteps, maskWorkflowSteps } from '@/lib/workflow-secrets';
import type { ModuleDefinition, WorkflowStep } from '@/lib/types';

export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const search = req.nextUrl.searchParams.get('q')?.trim() || '';
  const status = req.nextUrl.searchParams.get('status') || 'all';
  const page = Math.max(1, Number(req.nextUrl.searchParams.get('page') || 1));
  const limit = Math.min(50, Math.max(1, Number(req.nextUrl.searchParams.get('limit') || 20)));
  const from = (page - 1) * limit;
  const to = from + limit - 1;

  let query = supabase
    .from('workflows')
    .select('*', { count: 'exact' })
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .range(from, to);

  if (search) query = query.ilike('name', `%${search}%`);
  if (status === 'active') query = query.eq('is_active', true);
  if (status === 'paused') query = query.eq('is_active', false);

  const [{ data: workflows, count, error }, { data: modules }] = await Promise.all([
    query,
    supabase.from('module_definitions').select('*'),
  ]);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const masked = (workflows ?? []).map((wf) => ({
    ...wf,
    steps: maskWorkflowSteps((wf.steps ?? []) as WorkflowStep[], (modules ?? []) as ModuleDefinition[]),
  }));

  return NextResponse.json({ items: masked, total: count ?? 0, page, limit });
}

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: profile } = await supabase
    .from('profiles')
    .select('max_workflows')
    .eq('id', user.id)
    .single();

  if (profile?.max_workflows !== null && profile?.max_workflows !== undefined) {
    const { count } = await supabase
      .from('workflows')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id);
    if ((count ?? 0) >= profile.max_workflows) {
      return NextResponse.json(
        { error: `Workflow limit (${profile.max_workflows}) reached. Contact admin.` },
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

  const { data: modules } = await supabase.from('module_definitions').select('*');
  const encryptedSteps = await encryptWorkflowSteps(
    body.steps ?? [],
    (modules ?? []) as ModuleDefinition[]
  );

  const { data, error } = await supabase
    .from('workflows')
    .insert({
      user_id: user.id,
      name: body.name.trim(),
      webhook_id: generateWebhookId(),
      is_active: body.is_active ?? true,
      is_listening_test: body.is_listening_test ?? false,
      steps: encryptedSteps,
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json(
    {
      ...data,
      steps: maskWorkflowSteps((data.steps ?? []) as WorkflowStep[], (modules ?? []) as ModuleDefinition[]),
    },
    { status: 201 }
  );
}
