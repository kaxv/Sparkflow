import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { maskWorkflowSteps } from '@/lib/workflow-secrets';
import { WorkflowBuilder } from '@/components/WorkflowBuilder';
import type { ModuleDefinition, Workflow, WorkflowStep } from '@/lib/types';

export default async function EditWorkflowPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { userId } = await requireUser();
  const supabase = await createClient();

  const [{ data: wf }, { data: modules }] = await Promise.all([
    supabase.from('workflows').select('*').eq('id', id).eq('user_id', userId).single(),
    supabase.from('module_definitions').select('*').order('sort_order', { ascending: true }),
  ]);
  if (!wf) notFound();

  const maskedWf: Workflow = {
    ...(wf as Workflow),
    steps: maskWorkflowSteps((wf.steps ?? []) as WorkflowStep[], (modules ?? []) as ModuleDefinition[]),
  };

  return (
    <WorkflowBuilder
      modules={((modules ?? []) as ModuleDefinition[]).filter((m) => m.is_active)}
      initialWorkflow={maskedWf}
    />
  );
}
