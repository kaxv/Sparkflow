import { WorkflowBuilder } from '@/components/scenarios/WorkflowBuilder';

export const dynamic = 'force-dynamic';

export default function NewScenarioPage() {
  return <WorkflowBuilder mode="create" />;
}
