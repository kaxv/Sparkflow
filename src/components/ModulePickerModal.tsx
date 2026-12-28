'use client';
import { useMemo, useState } from 'react';
import { ArrowLeft, ChevronRight, Search, X } from 'lucide-react';
import { getModuleIcon } from '@/lib/icons';
import type { ModuleCategory, ModuleDefinition } from '@/lib/types';

const CATEGORY_TABS: { key: 'all' | ModuleCategory; label: string }[] = [
  { key: 'all', label: 'All Apps' },
  { key: 'trigger', label: 'Triggers' },
  { key: 'social', label: 'Social Media' },
  { key: 'video', label: 'YouTube / Video' },
  { key: 'telegram', label: 'Telegram' },
  { key: 'http', label: 'HTTP & Files' },
  { key: 'flow', label: 'Router & Flow' },
  { key: 'email', label: 'Gmail / Email' },
  { key: 'ai', label: 'AI' },
  { key: 'utility', label: 'Apps' },
];

interface AppGroup {
  appKey: string;
  appName: string;
  appColor: string;
  appIcon: string;
  categories: Set<ModuleCategory>;
  actions: ModuleDefinition[];
}

function deriveAppMeta(mod: ModuleDefinition) {
  const key = (mod.app_key || mod.category || mod.slug.split('_')[0] || 'custom').toLowerCase();
  const name = mod.app_name || (key === 'telegram' ? 'Telegram' : key === 'facebook' ? 'Facebook' : key === 'youtube' ? 'YouTube' : key === 'instagram' ? 'Instagram' : mod.name.split(' ')[0] || 'Custom');
  return {
    appKey: key,
    appName: name,
    appColor: mod.app_color || mod.color || '#6366f1',
    appIcon: mod.app_icon || mod.icon || 'Blocks',
  };
}

export function ModulePickerModal({
  modules,
  title = 'Select Module',
  usageCounts = {},
  preferTriggersFirst = false,
  onSelect,
  onClose,
}: {
  modules: ModuleDefinition[];
  title?: string;
  usageCounts?: Record<string, number>;
  preferTriggersFirst?: boolean;
  onSelect: (mod: ModuleDefinition) => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'all' | ModuleCategory>(preferTriggersFirst ? 'all' : 'all');
  const [selectedAppKey, setSelectedAppKey] = useState<string | null>(null);

  // Build app groups from ALL active modules (never hide already-used modules!)
  const appGroups = useMemo<AppGroup[]>(() => {
    const map = new Map<string, AppGroup>();
    for (const mod of modules) {
      const meta = deriveAppMeta(mod);
      if (!map.has(meta.appKey)) {
        map.set(meta.appKey, {
          appKey: meta.appKey,
          appName: meta.appName,
          appColor: meta.appColor,
          appIcon: meta.appIcon,
          categories: new Set([mod.category]),
          actions: [],
        });
      }
      const grp = map.get(meta.appKey)!;
      grp.categories.add(mod.category);
      grp.actions.push(mod);
    }
    const list = Array.from(map.values());
    list.sort((a, b) => {
      if (preferTriggersFirst) {
        const aTrig = a.categories.has('trigger') ? 0 : 1;
        const bTrig = b.categories.has('trigger') ? 0 : 1;
        if (aTrig !== bTrig) return aTrig - bTrig;
      }
      const minA = Math.min(...a.actions.map((x) => x.sort_order ?? 100));
      const minB = Math.min(...b.actions.map((x) => x.sort_order ?? 100));
      return minA - minB;
    });
    return list;
  }, [modules, preferTriggersFirst]);

  const activeGroup = useMemo(
    () => (selectedAppKey ? appGroups.find((g) => g.appKey === selectedAppKey) ?? null : null),
    [appGroups, selectedAppKey]
  );

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    return appGroups.filter((g) => {
      if (category !== 'all' && !g.categories.has(category)) return false;
      if (!q) return true;
      return (
        g.appName.toLowerCase().includes(q) ||
        g.appKey.toLowerCase().includes(q) ||
        g.actions.some(
          (a) =>
            a.name.toLowerCase().includes(q) ||
            a.description.toLowerCase().includes(q) ||
            a.slug.toLowerCase().includes(q)
        )
      );
    });
  }, [appGroups, search, category]);

  const filteredActions = useMemo(() => {
    if (!activeGroup) return [];
    const q = search.trim().toLowerCase();
    if (!q) return activeGroup.actions;
    return activeGroup.actions.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        a.slug.toLowerCase().includes(q)
    );
  }, [activeGroup, search]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-[2px]">
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            {activeGroup && (
              <button
                type="button"
                onClick={() => { setSelectedAppKey(null); setSearch(''); }}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                title="Back to All Apps"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            {activeGroup && (() => {
              const Icon = getModuleIcon(activeGroup.appIcon);
              return (
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
                  style={{ backgroundColor: activeGroup.appColor }}
                >
                  <Icon className="h-4 w-4" />
                </div>
              );
            })()}
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold">
                {activeGroup ? `${activeGroup.appName} — Select Action` : title}
              </h2>
              <p className="truncate text-[11px] text-slate-400">
                {activeGroup
                  ? `Choose which ${activeGroup.appName} module to add (all modules reusable anytime).`
                  : 'Select an app first, then choose its exact action (Telegram -> Send Photo / Send Message, YouTube -> Long / Shorts).'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search & Category Tabs */}
        <div className="space-y-2.5 border-b border-slate-200 px-5 py-3 dark:border-slate-800">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                activeGroup
                  ? `Search ${activeGroup.appName} actions...`
                  : 'Search Telegram, Facebook, YouTube, Instagram, Gmail, Router, X...'
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          {!activeGroup && (
            <div className="flex flex-wrap gap-1.5">
              {CATEGORY_TABS.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setCategory(tab.key)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                    category === tab.key
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Body: Step 1 = Rounded-Square App Grid | Step 2 = Action List for Selected App */}
        <div className="flex-1 overflow-y-auto p-4">
          {!activeGroup ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {filteredGroups.map((grp) => {
                const Icon = getModuleIcon(grp.appIcon);
                const totalUsed = grp.actions.reduce((s, a) => s + (usageCounts[a.slug] || 0), 0);
                return (
                  <button
                    key={grp.appKey}
                    type="button"
                    onClick={() => {
                      // Always drill into action picker if >=2 actions, or even 1 action so user sees exact action clearly
                      if (grp.actions.length === 1) {
                        onSelect(grp.actions[0]);
                      } else {
                        setSelectedAppKey(grp.appKey);
                        setSearch('');
                      }
                    }}
                    className="group relative flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 text-center transition hover:scale-[1.02] hover:border-indigo-500 hover:bg-indigo-50/50 dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-indigo-500 dark:hover:bg-indigo-950/30"
                  >
                    {totalUsed > 0 && (
                      <span className="absolute right-2 top-2 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-600 dark:text-emerald-400">
                        {totalUsed}x
                      </span>
                    )}
                    <div
                      className="flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-md transition group-hover:scale-105"
                      style={{ backgroundColor: grp.appColor }}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <p className="mt-2.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                      {grp.appName}
                    </p>
                    <p className="mt-0.5 inline-flex items-center gap-0.5 text-[10px] text-slate-400">
                      {grp.actions.length} {grp.actions.length === 1 ? 'module' : 'actions'}
                      {grp.actions.length > 1 && <ChevronRight className="h-3 w-3" />}
                    </p>
                  </button>
                );
              })}
              {filteredGroups.length === 0 && (
                <p className="col-span-full py-10 text-center text-xs text-slate-400">
                  No apps match &ldquo;{search}&rdquo;. Add custom modules via Admin → Module Manager (JSON).
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {filteredActions.map((mod) => {
                const Icon = getModuleIcon(mod.icon);
                const used = usageCounts[mod.slug] || 0;
                return (
                  <button
                    key={mod.slug}
                    type="button"
                    onClick={() => onSelect(mod)}
                    className="group flex w-full items-center gap-3.5 rounded-2xl border border-slate-200 bg-slate-50/50 p-3 text-left transition hover:border-indigo-500 hover:bg-indigo-50/40 dark:border-slate-800 dark:bg-slate-950/50 dark:hover:border-indigo-500 dark:hover:bg-indigo-950/20"
                  >
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
                      style={{ backgroundColor: mod.color || activeGroup.appColor }}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-xs font-bold text-slate-800 group-hover:text-indigo-600 dark:text-slate-100 dark:group-hover:text-indigo-300">
                          {mod.name}
                        </p>
                        <span className="rounded bg-slate-200/70 px-1.5 py-0.5 text-[9px] font-medium capitalize text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                          {mod.category}
                        </span>
                        {used > 0 && (
                          <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-600 dark:text-emerald-400">
                            Already used {used}x (can add again)
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                        {mod.description}
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 group-hover:text-indigo-500" />
                  </button>
                );
              })}
              {filteredActions.length === 0 && (
                <p className="py-10 text-center text-xs text-slate-400">
                  No actions match &ldquo;{search}&rdquo;.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
