import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { encryptWorkflowSteps, maskWorkflowSteps } from '@/lib/workflow-secrets';
import type { ModuleDefinition, WorkflowStep } from '@/lib/types';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const [{ data: wf, error }, { data: modules }] = await Promise.all([
    supabase.from('workflows').select('*').eq('id', id).eq('user_id', user.id).single(),
    supabase.from('module_definitions').select('*'),
  ]);
  if (error || !wf) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  return NextResponse.json({
    ...wf,
    steps: maskWorkflowSteps((wf.steps ?? []) as WorkflowStep[], (modules ?? []) as ModuleDefinition[]),
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: existing } = await supabase
    .from('workflows')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .single();
  if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const body = (await req.json()) as {
    name?: string;
    is_active?: boolean;
    is_listening_test?: boolean;
    steps?: WorkflowStep[];
  };

  const { data: modules } = await supabase.from('module_definitions').select('*');
  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (typeof body.name === 'string' && body.name.trim()) updates.name = body.name.trim();
  if (typeof body.is_active === 'boolean') updates.is_active = body.is_active;
  if (typeof body.is_listening_test === 'boolean') updates.is_listening_test = body.is_listening_test;
  if (Array.isArray(body.steps)) {
    updates.steps = await encryptWorkflowSteps(
      body.steps,
      (modules ?? []) as ModuleDefinition[],
      (existing.steps ?? []) as WorkflowStep[]
    );
  }

  const { data, error } = await supabase
    .from('workflows')
    .update(updates)
    .eq('id', id)
    .eq('user_id', user.id)
    .select()
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({
    ...data,
    steps: maskWorkflowSteps((data.steps ?? []) as WorkflowStep[], (modules ?? []) as ModuleDefinition[]),
  });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { error } = await supabase.from('workflows').delete().eq('id', id).eq('user_id', user.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
