import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { ensureSeedData } from '@/lib/firebase/bootstrap';
import { fsGetDoc, fsQuery } from '@/lib/firebase/firestore-rest';
import { maskWorkflowSteps } from '@/lib/workflow-secrets';
import { WorkflowBuilder } from '@/components/WorkflowBuilder';
import type { ModuleDefinition, Workflow, WorkflowStep } from '@/lib/types';

export default async function EditWorkflowPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { userId } = await requireUser();

  await ensureSeedData();
  const [wf, modules] = await Promise.all([
    fsGetDoc<Workflow>(`workflows/${id}`),
    fsQuery<ModuleDefinition>('module_definitions', {
      orderBy: [{ field: 'sort_order', direction: 'ASCENDING' }],
    }),
  ]);
  if (!wf || wf.user_id !== userId) notFound();

  const maskedWf: Workflow = {
    ...wf,
    steps: maskWorkflowSteps((wf.steps ?? []) as WorkflowStep[], modules),
  };

  return (
    <WorkflowBuilder
      modules={modules.filter((m) => m.is_active)}
      initialWorkflow={maskedWf}
    />
  );
}
