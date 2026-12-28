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
  } catch (err) { loadError = err instanceof Error ? err.message : String(err); }

  const grouped = new Map<string, { name: string; color: string; icon: string; items: ModuleDefinition[] }>();
  for (const m of modules) {
    const key = m.app_key || m.category;
    if (!grouped.has(key)) grouped.set(key, { name: m.app_name || m.category, color: m.app_color || m.color, icon: m.app_icon || m.icon, items: [] });
    grouped.get(key)!.items.push(m);
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">Apps &amp; Modules Catalog ({modules.length} actions across {grouped.size} apps)</h1>
        <p className="text-xs text-slate-500">All modules can be selected and reused unlimited times inside any workflow.</p>
      </div>
      {loadError && <PageErrorBanner title="Could not load modules" message={loadError} />}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from(grouped.entries()).map(([key, grp]) => {
          const Icon = getModuleIcon(grp.icon);
          return (
            <div key={key} className="rounded-2xl border bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm" style={{ backgroundColor: grp.color || '#6366f1' }}><Icon className="h-5 w-5" /></span>
                <div><h3 className="text-sm font-bold">{grp.name}</h3><p className="text-[11px] text-indigo-500">{grp.items.length} actions available</p></div>
              </div>
              <ul className="mt-3 space-y-1 text-[11px] text-slate-500">
                {grp.items.map((a) => <li key={a.slug} className="truncate">• {a.name}</li>)}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}
