import { ensureSeedData } from '@/lib/firebase/bootstrap';
import { fsQuery } from '@/lib/firebase/firestore-rest';
import { WorkflowBuilder } from '@/components/WorkflowBuilder';
import { PageErrorBanner } from '@/components/PageErrorBanner';
import type { ModuleDefinition } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function NewWorkflowPage() {
  let modules: ModuleDefinition[] = [];
  let loadError: string | null = null;

  try {
    await ensureSeedData();
    modules = await fsQuery<ModuleDefinition>('module_definitions', {
      where: [{ field: 'is_active', op: 'EQUAL', value: true }],
      orderBy: [{ field: 'sort_order', direction: 'ASCENDING' }],
    });
  } catch (err) {
    console.error('[workflows/new] load error:', err);
    loadError = err instanceof Error ? err.message : String(err);
  }

  return (
    <div className="space-y-4">
      {loadError && (
        <PageErrorBanner
          title="Could not load workflow modules"
          message={loadError}
          hint="Check Firebase Console -> Firestore Database or open /api/debug/health."
        />
      )}
      <WorkflowBuilder modules={modules} />
    </div>
  );
}
