import { ensureSeedData } from '@/lib/firebase/bootstrap';
import { fsQuery } from '@/lib/firebase/firestore-rest';
import { WorkflowBuilder } from '@/components/WorkflowBuilder';
import type { ModuleDefinition } from '@/lib/types';

export default async function NewWorkflowPage() {
  await ensureSeedData();
  const modules = await fsQuery<ModuleDefinition>('module_definitions', {
    where: [{ field: 'is_active', op: 'EQUAL', value: true }],
    orderBy: [{ field: 'sort_order', direction: 'ASCENDING' }],
  });

  return <WorkflowBuilder modules={modules} />;
}
