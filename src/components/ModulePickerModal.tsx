'use client';
import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { getModuleIcon } from '@/lib/icons';
import type { ModuleCategory, ModuleDefinition } from '@/lib/types';

const CATEGORY_TABS: { key: 'all' | ModuleCategory; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'trigger', label: 'Triggers' },
  { key: 'http', label: 'HTTP & Files' },
  { key: 'flow', label: 'Router & Flow' },
  { key: 'telegram', label: 'Telegram' },
  { key: 'social', label: 'Social' },
  { key: 'email', label: 'Email' },
  { key: 'ai', label: 'AI' },
  { key: 'utility', label: 'Utility' },
];

export function ModulePickerModal({
  modules,
  title = 'Select a Module',
  onlyTriggers = false,
  hideTriggers = false,
  onSelect,
  onClose,
}: {
  modules: ModuleDefinition[];
  title?: string;
  onlyTriggers?: boolean;
  hideTriggers?: boolean;
  onSelect: (mod: ModuleDefinition) => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'all' | ModuleCategory>(onlyTriggers ? 'trigger' : 'all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return modules.filter((m) => {
      if (onlyTriggers && m.category !== 'trigger') return false;
      if (hideTriggers && m.category === 'trigger') return false;
      if (category !== 'all' && m.category !== category) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.slug.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q)
      );
    });
  }, [modules, search, category, onlyTriggers, hideTriggers]);

  const visibleTabs = useMemo(() => {
    if (onlyTriggers) return CATEGORY_TABS.filter((t) => t.key === 'trigger');
    if (hideTriggers) return CATEGORY_TABS.filter((t) => t.key !== 'trigger');
    return CATEGORY_TABS;
  }, [onlyTriggers, hideTriggers]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-[1px]">
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold">{title}</h2>
            <p className="text-xs text-slate-400">
              {onlyTriggers
                ? 'Choose how your automation should start.'
                : 'Pick the next app, flow router, or action to connect.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search & Categories */}
        <div className="space-y-3 border-b border-slate-200 px-5 py-3 dark:border-slate-800">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Webhook, Telegram, Router, HTTP, Facebook, Email..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {visibleTabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setCategory(tab.key)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  category === tab.key
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Compact Module Grid */}
        <div className="flex-1 overflow-y-auto p-4">
          <div className="grid gap-2.5 sm:grid-cols-2">
            {filtered.map((mod) => {
              const Icon = getModuleIcon(mod.icon);
              return (
                <button
                  key={mod.slug}
                  type="button"
                  onClick={() => onSelect(mod)}
                  className="group flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-left transition hover:border-indigo-500 hover:bg-indigo-50/40 dark:border-slate-800 dark:bg-slate-950/50 dark:hover:border-indigo-500/70 dark:hover:bg-indigo-950/20"
                >
                  <div
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-white shadow-sm"
                    style={{ backgroundColor: mod.color || '#6366f1' }}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-semibold text-slate-800 group-hover:text-indigo-600 dark:text-slate-100 dark:group-hover:text-indigo-300">
                        {mod.name}
                      </p>
                      <span className="shrink-0 rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-medium capitalize text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                        {mod.category}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                      {mod.description}
                    </p>
                  </div>
                </button>
              );
            })}
            {filtered.length === 0 && (
              <p className="col-span-full py-10 text-center text-xs text-slate-400">
                No modules match &ldquo;{search}&rdquo;. Add custom modules from Admin → Module Manager (JSON Import).
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
