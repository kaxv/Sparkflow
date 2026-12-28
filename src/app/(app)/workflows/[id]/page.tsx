import { notFound, redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';
import { ensureSeedData } from '@/lib/firebase/bootstrap';
import { fsGetDoc, fsQuery } from '@/lib/firebase/firestore-rest';
import { maskAlertConfig, maskWorkflowSteps } from '@/lib/workflow-secrets';
import { WorkflowBuilder } from '@/components/WorkflowBuilder';
import { PageErrorBanner } from '@/components/PageErrorBanner';
import type { ModuleDefinition, Profile, Workflow, WorkflowStep } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function EditWorkflowPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let session: { userId: string; profile: Profile } | null = null;
  let wf: Workflow | null = null;
  let modules: ModuleDefinition[] = [];
  let loadError: string | null = null;

  try {
    session = await getSessionProfile();
  } catch (err) {
    loadError = err instanceof Error ? err.message : String(err);
  }

  if (loadError) return <PageErrorBanner title="Workflow Session Error" message={loadError} />;
  if (!session) redirect('/login');

  try {
    await ensureSeedData();
    const [wfRes, modRes] = await Promise.all([
      fsGetDoc<Workflow>(`workflows/${id}`),
      fsQuery<ModuleDefinition>('module_definitions', {
        orderBy: [{ field: 'sort_order', direction: 'ASCENDING' }],
      }),
    ]);
    wf = wfRes;
    modules = modRes;
  } catch (err) {
    console.error('[workflows/[id]] load error:', err);
    loadError = err instanceof Error ? err.message : String(err);
  }

  if (loadError) return <PageErrorBanner title="Could not load workflow" message={loadError} />;
  if (!wf || wf.user_id !== session.userId) notFound();

  const maskedWf: Workflow = {
    ...wf,
    steps: maskWorkflowSteps((wf.steps ?? []) as WorkflowStep[], modules),
    alert_config: maskAlertConfig(wf.alert_config),
  };

  return (
    <WorkflowBuilder
      modules={modules.filter((m) => m.is_active)}
      initialWorkflow={maskedWf}
    />
  );
}
