import { redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';
import { ensureSeedData } from '@/lib/firebase/bootstrap';
import { fsGetDoc, fsQuery } from '@/lib/firebase/firestore-rest';
import { maskAlertConfig, maskWorkflowSteps } from '@/lib/workflow-secrets';
import { WorkflowBuilder } from '@/components/WorkflowBuilder';
import { PageErrorBanner } from '@/components/PageErrorBanner';
import type { ModuleDefinition, Workflow, WorkflowStep } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function EditScenarioPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let session = null;
  let loadError: string | null = null;
  let workflow: Workflow | null = null;
  let modules: ModuleDefinition[] = [];

  try {
    session = await getSessionProfile();
  } catch (err) {
    loadError = err instanceof Error ? err.message : String(err);
  }

  if (loadError) return <PageErrorBanner title="Scenario Session Error" message={loadError} />;
  if (!session) redirect('/login');

  try {
    await ensureSeedData();
    const [wf, modRows] = await Promise.all([
      fsGetDoc<Workflow>(`workflows/${id}`),
      fsQuery<ModuleDefinition>('module_definitions', {
        where: [{ field: 'is_active', op: 'EQUAL', value: true }],
        orderBy: [{ field: 'sort_order', direction: 'ASCENDING' }],
      }),
    ]);
    modules = modRows;
    if (wf && (wf.user_id === session.userId || session.profile.role === 'admin')) {
      workflow = {
        ...wf,
        steps: maskWorkflowSteps((wf.steps ?? []) as WorkflowStep[], modules),
        unlinked_steps: maskWorkflowSteps((wf.unlinked_steps ?? []) as WorkflowStep[], modules),
        alert_config: maskAlertConfig(wf.alert_config),
      };
    } else {
      loadError = 'Scenario not found or access denied.';
    }
  } catch (err) {
    loadError = err instanceof Error ? err.message : String(err);
  }

  if (loadError || !workflow) {
    return <PageErrorBanner title="Could not load scenario" message={loadError || 'Scenario not found.'} />;
  }

  return <WorkflowBuilder modules={modules} initialWorkflow={workflow} />;
}
