import { ensureSeedData } from '@/lib/firebase/bootstrap';
import { fsQuery } from '@/lib/firebase/firestore-rest';
import { PageErrorBanner } from '@/components/PageErrorBanner';
import type { ModuleDefinition } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function ModuleCatalogPage() {
  let modules: ModuleDefinition[] = [];
  let loadError: string | null = null;

  try {
    await ensureSeedData();
    modules = await fsQuery<ModuleDefinition>('module_definitions', {
      where: [{ field: 'is_active', op: 'EQUAL', value: true }],
      orderBy: [{ field: 'sort_order', direction: 'ASCENDING' }],
    });
  } catch (err) {
    console.error('[modules] load error:', err);
    loadError = err instanceof Error ? err.message : String(err);
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Available Modules</h1>
      {loadError && <PageErrorBanner title="Could not load modules" message={loadError} />}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {modules.map((m) => (
          <div key={m.id} className="rounded-xl border bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full" style={{ backgroundColor: m.color }} />
              <h3 className="font-semibold">{m.name}</h3>
            </div>
            <p className="mt-2 text-xs text-slate-500">{m.description}</p>
            <p className="mt-3 text-[11px] font-mono text-indigo-500 capitalize">
              {m.category} · {m.config_schema?.length ?? 0} fields
            </p>
          </div>
        ))}
        {modules.length === 0 && !loadError && (
          <p className="text-sm text-slate-500">No active modules found.</p>
        )}
      </div>
    </div>
  );
}
