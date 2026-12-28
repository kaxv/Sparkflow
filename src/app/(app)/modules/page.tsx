import { ensureSeedData } from '@/lib/firebase/bootstrap';
import { fsQuery } from '@/lib/firebase/firestore-rest';
import { getModuleIcon } from '@/lib/icons';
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
      <div>
        <h1 className="text-xl font-bold">Module Catalog ({modules.length})</h1>
        <p className="text-xs text-slate-500">Make.com &amp; n8n-style triggers, flow routers, Telegram, HTTP, social media, AI, and custom JSON modules.</p>
      </div>
      {loadError && <PageErrorBanner title="Could not load modules" message={loadError} />}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {modules.map((m) => {
          const Icon = getModuleIcon(m.icon);
          return (
            <div key={m.id} className="rounded-xl border bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-white" style={{ backgroundColor: m.color || '#6366f1' }}>
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0">
                  <h3 className="truncate text-xs font-semibold">{m.name}</h3>
                  <p className="text-[10px] capitalize text-indigo-500">{m.category} · {m.config_schema?.length ?? 0} value boxes</p>
                </div>
              </div>
              <p className="mt-2 line-clamp-2 text-[11px] text-slate-500">{m.description}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
