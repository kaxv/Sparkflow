'use client';
import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ChevronRight, Search, X } from 'lucide-react';
import { getModuleIcon } from '@/lib/icons';
import type { ModuleCategory, ModuleDefinition } from '@/lib/types';
import { CustomSelect } from './CustomSelect';

const CATEGORY_OPTIONS: { value: 'all' | ModuleCategory; label: string; description?: string }[] = [
  { value: 'all', label: 'All Apps', description: 'Show every app & module' },
  { value: 'trigger', label: 'Triggers', description: 'Webhooks, Schedule, Manual' },
  { value: 'social', label: 'Social Media', description: 'Facebook, Instagram, X, LinkedIn, etc.' },
  { value: 'video', label: 'YouTube / Video', description: 'Long Video, Shorts, Comments' },
  { value: 'telegram', label: 'Telegram', description: 'Messages, Photos, Videos, Files' },
  { value: 'http', label: 'HTTP & Files', description: 'Auto downloader & REST requests' },
  { value: 'flow', label: 'Router & Flow', description: 'Router, Switch, Filter, Loops' },
  { value: 'email', label: 'Gmail / Email', description: 'Personal Gmail & REST email' },
  { value: 'ai', label: 'AI Models', description: 'OpenAI-compatible generators' },
  { value: 'utility', label: 'Apps & Utilities', description: 'Blogger, WordPress, Sheets, Notion' },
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
  const name =
    mod.app_name ||
    (key === 'telegram'
      ? 'Telegram'
      : key === 'facebook'
        ? 'Facebook'
        : key === 'youtube'
          ? 'YouTube'
          : key === 'instagram'
            ? 'Instagram'
            : mod.name.split(' ')[0] || 'Custom');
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
  const [category, setCategory] = useState<'all' | ModuleCategory>('all');
  const [selectedAppKey, setSelectedAppKey] = useState<string | null>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        const hasOpenDropdown = document.querySelector('[data-custom-select="true"] [role="listbox"]');
        if (!hasOpenDropdown) onClose();
      }
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div className="flex min-w-0 items-center gap-2.5">
            {activeGroup && (
              <button
                type="button"
                onClick={() => {
                  setSelectedAppKey(null);
                  setSearch('');
                }}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                title="Back to All Apps"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            {activeGroup && (() => {
              const Icon = getModuleIcon(activeGroup.appIcon);
              return (
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-white shadow-md"
                  style={{ backgroundColor: activeGroup.appColor }}
                >
                  <Icon className="h-5 w-5" />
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
                  : 'Rounded-square app picker: pehle App chunein, phir uska exact action select karein.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search & Custom Dropdown Category Filter */}
        <div className="border-b border-slate-200 px-5 py-3 dark:border-slate-800">
          <div className={`grid gap-2.5 ${!activeGroup ? 'sm:grid-cols-12' : ''}`}>
            <div className={`relative ${!activeGroup ? 'sm:col-span-7' : ''}`}>
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                autoFocus
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  activeGroup
                    ? `Search ${activeGroup.appName} actions...`
                    : 'Search Telegram, Facebook, YouTube, Gmail, Router...'
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-8 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {!activeGroup && (
              <div className="sm:col-span-5">
                <CustomSelect
                  compact
                  searchable
                  value={category}
                  onChange={(v) => setCategory(v as 'all' | ModuleCategory)}
                  options={CATEGORY_OPTIONS}
                  placeholder="Filter by category..."
                  searchPlaceholder="Search category..."
                />
              </div>
            )}
          </div>
        </div>

        {/* Body: Rounded-Square App Grid (Step 1) | Rounded-Square Action Grid (Step 2) */}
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
                      if (grp.actions.length === 1) {
                        onSelect(grp.actions[0]);
                      } else {
                        setSelectedAppKey(grp.appKey);
                        setSearch('');
                      }
                    }}
                    className="group relative flex aspect-square flex-col items-center justify-center rounded-[26px] border border-slate-200 bg-slate-50/80 p-3 text-center transition hover:scale-[1.03] hover:border-indigo-500 hover:bg-indigo-50/60 hover:shadow-md dark:border-slate-800 dark:bg-slate-950/70 dark:hover:border-indigo-500 dark:hover:bg-indigo-950/30"
                  >
                    {totalUsed > 0 && (
                      <span className="absolute right-2.5 top-2.5 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-bold text-emerald-600 dark:text-emerald-400">
                        {totalUsed}x
                      </span>
                    )}
                    <div
                      className="flex h-14 w-14 items-center justify-center rounded-[20px] text-white shadow-md transition group-hover:scale-105"
                      style={{ backgroundColor: grp.appColor }}
                    >
                      <Icon className="h-6 w-6" />
                    </div>
                    <p className="mt-2.5 line-clamp-1 text-xs font-bold text-slate-800 dark:text-slate-100">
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
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {filteredActions.map((mod) => {
                const Icon = getModuleIcon(mod.icon);
                const used = usageCounts[mod.slug] || 0;
                return (
                  <button
                    key={mod.slug}
                    type="button"
                    onClick={() => onSelect(mod)}
                    className="group flex flex-col items-start gap-2.5 rounded-[24px] border border-slate-200 bg-slate-50/70 p-4 text-left transition hover:scale-[1.01] hover:border-indigo-500 hover:bg-indigo-50/50 hover:shadow-md dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-indigo-500 dark:hover:bg-indigo-950/25"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <div
                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[16px] text-white shadow-md transition group-hover:scale-105"
                        style={{ backgroundColor: mod.color || activeGroup.appColor }}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="flex items-center gap-1.5">
                        {used > 0 && (
                          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[9px] font-bold text-emerald-600 dark:text-emerald-400">
                            Used {used}x
                          </span>
                        )}
                        <span className="rounded-lg bg-slate-200/70 px-2 py-0.5 text-[9px] font-medium capitalize text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                          {mod.category}
                        </span>
                      </div>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-800 group-hover:text-indigo-600 dark:text-slate-100 dark:group-hover:text-indigo-300">
                        {mod.name}
                      </p>
                      <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                        {mod.description}
                      </p>
                    </div>
                  </button>
                );
              })}
              {filteredActions.length === 0 && (
                <p className="col-span-full py-10 text-center text-xs text-slate-400">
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
