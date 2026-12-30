'use client';
import { useMemo, useState } from 'react';
import { ArrowRight, Loader2, Search, Sparkles, Star, X } from 'lucide-react';
import { getModuleIcon } from '@/lib/icons';
import { SEED_TEMPLATES } from '@/lib/workspace-seed';
import type { TemplateItem } from '@/lib/workspace-types';
import { CustomMultiSelect, CustomSelect } from './CustomSelect';
import { useWorkspace } from './WorkspaceProvider';

const CATEGORIES = ['All', 'CRM', 'Marketing', 'E-commerce', 'Slack/Notifications', 'Databases', 'AI Workflows', 'Finance'] as const;
const DIFFICULTIES = [
  { value: 'all', label: 'All Levels' },
  { value: 'Beginner', label: 'Beginner' },
  { value: 'Intermediate', label: 'Intermediate' },
  { value: 'Advanced', label: 'Advanced' },
];

export function TemplatesClient() {
  const { connections, quickCreateScenario, pushToast } = useWorkspace();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All');
  const [difficulty, setDifficulty] = useState('all');
  const [selectedApps, setSelectedApps] = useState<string[]>([]);
  const [wizardTemplate, setWizardTemplate] = useState<TemplateItem | null>(null);
  const [scName, setScName] = useState('');
  const [scPurpose, setScPurpose] = useState('');
  const [connMap, setConnMap] = useState<Record<string, string>>({});
  const [creating, setCreating] = useState(false);

  const appOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of SEED_TEMPLATES) for (const a of t.apps) map.set(a.key, a.name);
    return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SEED_TEMPLATES.filter((t) => {
      if (category !== 'All' && t.category !== category) return false;
      if (difficulty !== 'all' && t.difficulty !== difficulty) return false;
      if (selectedApps.length > 0 && !selectedApps.some((k) => t.apps.some((a) => a.key === k))) return false;
      if (q && !t.title.toLowerCase().includes(q) && !t.description.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [search, category, difficulty, selectedApps]);

  const openWizard = (tpl: TemplateItem) => {
    setWizardTemplate(tpl);
    setScName(tpl.title);
    setScPurpose(tpl.defaultPurpose);
    setConnMap({});
  };

  async function launchTemplate() {
    if (!wizardTemplate) return;
    if (!scName.trim() || !scPurpose.trim()) {
      pushToast('error', 'Name and Purpose are required');
      return;
    }
    setCreating(true);
    const steps = wizardTemplate.apps.map((app, i) => ({
      id: `step_tpl_${i}_${Date.now()}`,
      module_slug: app.slug,
      label: app.name,
      config: {},
      position: { x: 80 + i * 240, y: 230 },
      connection_id: connMap[app.key] || undefined,
      ...(app.slug === 'flow_router'
        ? {
            branches: [
              { id: `br_1_${Date.now()}`, label: 'Route 1', mode: 'always', conditions: [], placeholder_pos: { x: 80 + i * 240 + 240, y: 140 }, steps: [] },
              { id: `br_2_${Date.now()}`, label: 'Route 2', mode: 'always', conditions: [], placeholder_pos: { x: 80 + i * 240 + 240, y: 320 }, steps: [] },
            ],
          }
        : {}),
    }));
    await quickCreateScenario({
      name: scName.trim(),
      purpose: scPurpose.trim(),
      schedule: wizardTemplate.schedule,
      steps,
    });
    setCreating(false);
    setWizardTemplate(null);
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      <div className="space-y-3 rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search templates (Shopify, AI, Slack, RSS...)" className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950" />
          </div>
          <div className="md:col-span-4">
            <CustomMultiSelect values={selectedApps} onChange={setSelectedApps} options={appOptions} placeholder="Filter by apps used..." />
          </div>
          <div className="md:col-span-3">
            <CustomSelect value={difficulty} onChange={setDifficulty} options={DIFFICULTIES} />
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => (
            <button key={c} type="button" onClick={() => setCategory(c)} className={`rounded-full px-3 py-1 text-xs font-semibold transition ${category === c ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'}`}>
              {c}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-3xl border-2 border-dashed border-slate-300 p-12 text-center text-xs text-slate-400 dark:border-slate-700">
          <Sparkles className="mx-auto mb-2 h-8 w-8 opacity-40" /> No templates match your filters.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((tpl) => (
            <div key={tpl.id} className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-400 dark:border-slate-800 dark:bg-slate-900">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {tpl.apps.map((app, i) => {
                      const Icon = getModuleIcon(app.icon);
                      return (
                        <div key={`${tpl.id}-${app.key}-${i}`} className="flex items-center gap-1">
                          <span className="flex h-8 w-8 items-center justify-center rounded-xl text-white shadow-sm" style={{ backgroundColor: app.color }} title={app.name}>
                            <Icon className="h-4 w-4" />
                          </span>
                          {i < tpl.apps.length - 1 && <ArrowRight className="h-3 w-3 text-slate-300 dark:text-slate-600" />}
                        </div>
                      );
                    })}
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-300">
                    <Star className="h-3 w-3 fill-amber-500" /> {tpl.popularity}
                  </span>
                </div>

                <h3 className="mt-4 text-sm font-bold">{tpl.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{tpl.description}</p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5 dark:border-slate-800">
                <div className="flex items-center gap-1.5">
                  <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">{tpl.category}</span>
                  <span className={`rounded-lg px-2 py-0.5 text-[10px] font-semibold ${tpl.difficulty === 'Beginner' ? 'bg-emerald-500/15 text-emerald-600' : tpl.difficulty === 'Intermediate' ? 'bg-amber-500/15 text-amber-600' : 'bg-rose-500/15 text-rose-500'}`}>{tpl.difficulty}</span>
                </div>
                <button type="button" onClick={() => openWizard(tpl)} className="rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700">
                  Use template
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Guided Setup Wizard */}
      {wizardTemplate && (
        <div className="fixed inset-0 z-[105] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-lg space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-start justify-between">
              <div><h3 className="text-base font-bold">Setup Template Wizard</h3><p className="text-xs text-slate-500">Confirm name, purpose, and map connections.</p></div>
              <button type="button" onClick={() => setWizardTemplate(null)} className="text-slate-400"><X className="h-4 w-4" /></button>
            </div>
            <div className="space-y-3 text-xs">
              <div><label className="mb-1 block font-semibold">Scenario Name *</label><input value={scName} onChange={(e) => setScName(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
              <div><label className="mb-1 block font-semibold">Purpose *</label><textarea rows={2} value={scPurpose} onChange={(e) => setScPurpose(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
              <div className="space-y-2 rounded-2xl border border-slate-200 p-3 dark:border-slate-800">
                <p className="text-[11px] font-bold">Map Workspace Connections (Optional)</p>
                {wizardTemplate.apps.filter((a) => a.key !== 'flow' && a.key !== 'webhooks').map((app) => (
                  <div key={app.key} className="flex items-center gap-3">
                    <span className="w-28 shrink-0 text-[11px] font-semibold">{app.name}</span>
                    <div className="flex-1">
                      <CustomSelect
                        compact
                        value={connMap[app.key] || ''}
                        onChange={(v) => setConnMap((p) => ({ ...p, [app.key]: v }))}
                        options={[{ value: '', label: 'Configure inside builder' }, ...connections.map((c) => ({ value: c.id, label: `${c.name} (${c.appName})` }))]}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setWizardTemplate(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs dark:border-slate-700">Cancel</button>
              <button type="button" disabled={creating} onClick={() => void launchTemplate()} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white">
                {creating && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Create Scenario &amp; Open Canvas
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
