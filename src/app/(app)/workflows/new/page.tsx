import { createClient } from '@/lib/supabase/server';
import { WorkflowBuilder } from '@/components/WorkflowBuilder';
import type { ModuleDefinition } from '@/lib/types';

export default async function NewWorkflowPage() {
  const supabase = await createClient();
  const { data: modules } = await supabase
    .from('module_definitions')
    .select('*')
    .eq('is_active', true)
    .order('sort_order', { ascending: true });

  return <WorkflowBuilder modules={(modules ?? []) as ModuleDefinition[]} />;
}
