'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Braces, Check, Search, X } from 'lucide-react';
import { getModuleIcon } from '@/lib/icons';
import { CustomSelect } from './CustomSelect';

export interface VariableGroupItem {
  token: string;
  label: string;
  preview?: string;
  type?: string;
}

export interface VariableGroup {
  stepId: string;
  title: string;
  icon: string;
  color: string;
  items: VariableGroupItem[];
}

const TYPE_FILTER_OPTIONS = [
  { label: 'All Types', value: 'all' },
  { label: 'URLs / Links', value: 'url' },
  { label: 'Text / String', value: 'string' },
  { label: 'Numbers', value: 'number' },
  { label: 'Arrays / Lists', value: 'array' },
  { label: 'Boolean', value: 'boolean' },
];

export interface PickDataPanelProps {
  groups: VariableGroup[];
  targetModuleTitle: string;
  targetFieldLabel: string;
  onPick: (token: string) => void;
  onClose: () => void;
  variant?: 'side' | 'floating';
}

export function PickDataPanel({
  groups,
  targetModuleTitle,
  targetFieldLabel,
  onPick,
  onClose,
  variant = 'side',
}: PickDataPanelProps) {
  const [query, setQuery] = useState('');
  const [selectedStepId, setSelectedStepId] = useState('all');
  const [selectedType, setSelectedType] = useState('all');
  const [lastInserted, setLastInserted] = useState<string | null>(null);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (selectedStepId !== 'all' && !groups.some((g) => g.stepId === selectedStepId)) {
      setSelectedStepId('all');
    }
  }, [groups, selectedStepId]);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    };
  }, []);

  const totalCount = useMemo(
    () => groups.reduce((s, g) => s + g.items.length, 0),
    [groups]
  );

  const sourceOptions = useMemo(
    () => [
      { label: `All Modules (${totalCount})`, value: 'all', description: 'Show data from every previous step' },
      ...groups.map((g) => ({
        label: `${g.title} (${g.items.length})`,
        value: g.stepId,
      })),
    ],
    [groups, totalCount]
  );

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return groups
      .filter((g) => selectedStepId === 'all' || g.stepId === selectedStepId)
      .map((g) => ({
        ...g,
        items: g.items.filter((item) => {
          if (selectedType !== 'all') {
            const t = (item.type || '').toLowerCase();
            if (selectedType === 'string') {
              if (!t.includes('string') && !t.includes('text') && t !== 'any') return false;
            } else if (!t.includes(selectedType)) {
              return false;
            }
          }
          if (!q) return true;
          return (
            item.label.toLowerCase().includes(q) ||
            (item.preview || '').toLowerCase().includes(q) ||
            item.token.toLowerCase().includes(q) ||
            g.title.toLowerCase().includes(q)
          );
        }),
      }))
      .filter((g) => g.items.length > 0);
  }, [groups, query, selectedStepId, selectedType]);

  function handleInsert(keyId: string, token: string) {
    onPick(token);
    setLastInserted(keyId);
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    flashTimerRef.current = setTimeout(() => setLastInserted(null), 900);
  }

  const containerCls =
    variant === 'floating'
      ? 'flex max-h-[52vh] flex-col overflow-hidden rounded-2xl border-2 border-indigo-500/50 bg-white shadow-2xl dark:bg-slate-900'
      : 'relative flex max-h-[76vh] flex-col overflow-hidden rounded-2xl border-2 border-indigo-500/40 bg-white shadow-2xl dark:bg-slate-900';

  return (
    <div data-pick-data-panel="true" className={containerCls}>
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-slate-200 bg-indigo-50/70 px-3.5 py-2.5 dark:border-slate-800 dark:bg-indigo-950/30">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
              <Braces className="h-3.5 w-3.5" />
            </span>
            <p className="text-xs font-bold text-indigo-700 dark:text-indigo-300">
              Pick Data ({totalCount})
            </p>
          </div>
          <p className="mt-1 flex items-center gap-1 truncate text-[10px] text-slate-500 dark:text-slate-400">
            <ArrowLeft className="h-3 w-3 shrink-0 text-indigo-500" />
            <span className="truncate">
              <b className="text-slate-700 dark:text-slate-200">{targetModuleTitle}</b> → {targetFieldLabel}
            </span>
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          title="Close Pick Data"
          className="rounded-lg p-1 text-slate-400 hover:bg-white hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Search & Custom Dropdown Filters */}
      <div className="space-y-2 border-b border-slate-200 p-3 dark:border-slate-800">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search field or value..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-7 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2 top-2 text-slate-400 hover:text-slate-600"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <CustomSelect
            compact
            value={selectedStepId}
            onChange={setSelectedStepId}
            options={sourceOptions}
            placeholder="Source module"
            searchable={sourceOptions.length > 4}
          />
          <CustomSelect
            compact
            value={selectedType}
            onChange={setSelectedType}
            options={TYPE_FILTER_OPTIONS}
            placeholder="Data type"
          />
        </div>
      </div>

      {/* Variables List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {filteredGroups.map((grp) => {
          const Icon = getModuleIcon(grp.icon);
          return (
            <div key={grp.stepId} className="space-y-1.5">
              <div className="flex items-center gap-2 px-0.5">
                <span
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-white shadow-sm"
                  style={{ backgroundColor: grp.color || '#6366f1' }}
                >
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <span className="truncate text-[11px] font-bold text-slate-700 dark:text-slate-200">
                  {grp.title}
                </span>
                <span className="ml-auto rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                  {grp.items.length}
                </span>
              </div>

              <div className="space-y-1 pl-1">
                {grp.items.map((item) => {
                  const keyId = `${grp.stepId}-${item.token}`;
                  const inserted = lastInserted === keyId;
                  return (
                    <button
                      key={keyId}
                      type="button"
                      onClick={() => handleInsert(keyId, item.token)}
                      className={`group flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left transition ${
                        inserted
                          ? 'border-emerald-500 bg-emerald-500/10'
                          : 'border-slate-200/80 bg-slate-50/70 hover:border-indigo-400 hover:bg-indigo-50/60 dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-indigo-500 dark:hover:bg-indigo-950/40'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-mono text-[11px] font-semibold text-indigo-600 dark:text-indigo-300">
                          {item.label}
                        </p>
                        {item.preview && (
                          <p className="mt-0.5 truncate text-[10px] text-slate-400">
                            {item.preview}
                          </p>
                        )}
                      </div>
                      {inserted ? (
                        <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-emerald-500 px-2 py-0.5 text-[9px] font-bold text-white">
                          <Check className="h-2.5 w-2.5" /> Added
                        </span>
                      ) : (
                        item.type && (
                          <span className="shrink-0 rounded-md bg-slate-200/70 px-1.5 py-0.5 text-[9px] font-medium uppercase text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                            {item.type}
                          </span>
                        )
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}

        {filteredGroups.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-200 px-3 py-6 text-center dark:border-slate-800">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {totalCount === 0
                ? 'Pichhle module se abhi koi data nahi mila.'
                : 'Search/filter se koi variable match nahi hua.'}
            </p>
            <p className="mt-1 text-[10px] text-slate-400">
              {totalCount === 0
                ? 'Trigger module mein Wait for New Data chalayein ya JSON test run karein.'
                : 'Source module ya type dropdown reset karke dekhein.'}
            </p>
          </div>
        )}
      </div>

      {/* Footer Hint */}
      <div className="border-t border-slate-100 bg-slate-50/70 px-3.5 py-2 text-[10px] text-slate-400 dark:border-slate-800 dark:bg-slate-950/60">
        Tap karte hi cursor position par insert hoga — multiple items ek saath add kar sakte hain.
      </div>
    </div>
  );
}

export function VariablePickerPopover({
  groups,
  onPick,
}: {
  groups: VariableGroup[];
  onPick: (token: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [selectedStepId, setSelectedStepId] = useState('all');
  const rootRef = useRef<HTMLDivElement>(null);
  const totalCount = useMemo(
    () => groups.reduce((s, g) => s + g.items.length, 0),
    [groups]
  );

  const sourceOptions = useMemo(
    () => [
      { label: `All Modules (${totalCount})`, value: 'all' },
      ...groups.map((g) => ({ label: `${g.title} (${g.items.length})`, value: g.stepId })),
    ],
    [groups, totalCount]
  );

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-custom-select="true"]')) return;
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  if (groups.length === 0 || totalCount === 0) return null;

  const visibleGroups = groups.filter(
    (g) => selectedStepId === 'all' || g.stepId === selectedStepId
  );

  return (
    <div ref={rootRef} data-pick-data-panel="true" className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium transition ${
          open
            ? 'border-indigo-500 bg-indigo-600 text-white'
            : 'border-indigo-500/30 bg-indigo-500/10 text-indigo-600 hover:bg-indigo-500/20 dark:text-indigo-300'
        }`}
      >
        <Braces className="h-3 w-3" /> Pick Data ({totalCount})
      </button>
      {open && (
        <div className="absolute right-0 z-[80] mt-1.5 max-h-72 w-72 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2.5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
          <div className="mb-2 space-y-1.5">
            <p className="px-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Caught Data from Previous Modules
            </p>
            <CustomSelect
              compact
              value={selectedStepId}
              onChange={setSelectedStepId}
              options={sourceOptions}
            />
          </div>
          <div className="space-y-2.5">
            {visibleGroups.map((grp) => {
              const Icon = getModuleIcon(grp.icon);
              return (
                <div key={grp.stepId} className="space-y-1">
                  <div className="flex items-center gap-1.5 px-1">
                    <span
                      className="flex h-5 w-5 items-center justify-center rounded-md text-white"
                      style={{ backgroundColor: grp.color || '#6366f1' }}
                    >
                      <Icon className="h-3 w-3" />
                    </span>
                    <span className="truncate text-[11px] font-semibold">{grp.title}</span>
                  </div>
                  <div className="space-y-0.5 pl-1">
                    {grp.items.map((item) => (
                      <button
                        key={`${grp.stepId}-${item.token}`}
                        type="button"
                        onClick={() => {
                          onPick(item.token);
                          setOpen(false);
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-mono text-[11px] font-medium text-indigo-600 dark:text-indigo-300">
                            {item.label}
                          </p>
                          {item.preview && (
                            <p className="truncate text-[10px] text-slate-400">{item.preview}</p>
                          )}
                        </div>
                        {item.type && (
                          <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[9px] uppercase text-slate-500 dark:bg-slate-800">
                            {item.type}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
