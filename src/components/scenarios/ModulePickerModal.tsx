'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, Sparkles, X } from 'lucide-react';
import { resolveModuleIcon } from '@/lib/scenarios/catalog';
import type { CatalogGroup, ModuleCatalogItem } from '@/lib/types';

const GROUPS: CatalogGroup[] = [
  'Triggers',
  'Flow Control',
  'Utilities',
  'Connected Apps',
];

export interface ModulePickerModalProps {
  open: boolean;
  title?: string;
  subtitle?: string;
  catalog: ModuleCatalogItem[];
  preferTriggers?: boolean;
  onClose: () => void;
  onSelect: (item: ModuleCatalogItem) => void;
}

export function ModulePickerModal({
  open,
  title = 'Choose a module',
  subtitle = 'Select an exact module to add to your scenario.',
  catalog,
  preferTriggers = false,
  onClose,
  onSelect,
}: ModulePickerModalProps) {
  const [query, setQuery] = useState('');
  const [activeGroup, setActiveGroup] = useState<CatalogGroup | 'All'>(
    preferTriggers ? 'Triggers' : 'All'
  );
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveGroup(preferTriggers ? 'Triggers' : 'All');
    const timer = window.setTimeout(() => searchInputRef.current?.focus(), 30);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, preferTriggers, onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog.filter((item) => {
      if (activeGroup !== 'All' && item.group !== activeGroup) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.app.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q)
      );
    });
  }, [catalog, query, activeGroup]);

  const grouped = useMemo(() => {
    const map = new Map<CatalogGroup, ModuleCatalogItem[]>();
    for (const g of GROUPS) map.set(g, []);
    for (const item of filtered) {
      const list = map.get(item.group) ?? [];
      list.push(item);
      map.set(item.group, list);
    }
    return GROUPS.map((g) => ({ group: g, items: map.get(g) ?? [] })).filter(
      (entry) => entry.items.length > 0
    );
  }, [filtered]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-slate-100">
              <Sparkles className="h-4 w-4 text-indigo-500" />
              {title}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close module picker"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search & Group Filter Tabs */}
        <div className="space-y-3 border-b border-slate-100 px-5 py-3 dark:border-slate-800/80">
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 focus-within:border-indigo-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:focus-within:bg-slate-900">
            <Search className="h-4 w-4 shrink-0 text-slate-400" />
            <input
              ref={searchInputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search triggers, router, HTTP, Telegram, Google Sheets..."
              className="w-full bg-transparent text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="rounded p-0.5 text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(['All', ...GROUPS] as const).map((grp) => {
              const active = activeGroup === grp;
              return (
                <button
                  key={grp}
                  type="button"
                  onClick={() => setActiveGroup(grp)}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                    active
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  {grp}
                </button>
              );
            })}
          </div>
        </div>

        {/* Categorized Module Grid */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {grouped.length === 0 ? (
            <div className="py-14 text-center text-xs text-slate-400">
              No modules match &ldquo;{query}&rdquo;. Try another keyword or switch tab.
            </div>
          ) : (
            grouped.map(({ group, items }) => (
              <div key={group}>
                <p className="mb-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {group} ({items.length})
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {items.map((item) => {
                    const Icon = resolveModuleIcon(item.icon);
                    return (
                      <button
                        key={item.moduleId}
                        type="button"
                        onClick={() => onSelect(item)}
                        className="group flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left transition hover:border-indigo-500 hover:bg-indigo-50/40 hover:shadow-sm dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-indigo-500 dark:hover:bg-indigo-500/10"
                      >
                        <span
                          style={{ backgroundColor: item.color }}
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-sm transition group-hover:scale-105"
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                            {item.name}
                          </span>
                          <span className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                            {item.description}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
