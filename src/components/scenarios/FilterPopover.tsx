'use client';

import { useEffect, useState } from 'react';
import { Filter, Plus, Trash2, X } from 'lucide-react';
import { CustomSelect } from '@/components/ui/CustomSelect';
import type {
  FilterOperator,
  FilterRule,
  NodeFilter,
  ScenarioEdge,
} from '@/lib/types';

const OPERATOR_OPTIONS: { value: FilterOperator; label: string }[] = [
  { value: 'equals', label: 'Equals' },
  { value: 'not_equals', label: 'Does not equal' },
  { value: 'contains', label: 'Contains' },
  { value: 'not_contains', label: 'Does not contain' },
  { value: 'starts_with', label: 'Starts with' },
  { value: 'ends_with', label: 'Ends with' },
  { value: 'exists', label: 'Exists' },
  { value: 'not_exists', label: 'Does not exist' },
  { value: 'greater_than', label: 'Greater than (>)' },
  { value: 'less_than', label: 'Less than (<)' },
  { value: 'regex', label: 'Matches regex' },
];

export interface UpstreamFieldChip {
  token: string;
  label: string;
  nodeLabel: string;
}

export interface FilterPopoverProps {
  edge: ScenarioEdge | null;
  upstreamFields: UpstreamFieldChip[];
  onClose: () => void;
  onSave: (edgeId: string, filter: NodeFilter | undefined, label?: string) => void;
}

function makeRule(): FilterRule {
  return {
    id: `rule_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    field: '',
    operator: 'equals',
    value: '',
  };
}

export function FilterPopover({
  edge,
  upstreamFields,
  onClose,
  onSave,
}: FilterPopoverProps) {
  const [label, setLabel] = useState('');
  const [logic, setLogic] = useState<'AND' | 'OR'>('AND');
  const [rules, setRules] = useState<FilterRule[]>([]);
  const [activeRuleId, setActiveRuleId] = useState<string | null>(null);

  useEffect(() => {
    if (!edge) return;
    setLabel(edge.filter?.label || edge.label || '');
    setLogic(edge.filter?.logic === 'OR' ? 'OR' : 'AND');
    const existingRules = edge.filter?.rules ?? [];
    setRules(existingRules.length > 0 ? existingRules : [makeRule()]);
    setActiveRuleId(existingRules[0]?.id ?? null);
  }, [edge]);

  useEffect(() => {
    if (!edge) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [edge, onClose]);

  if (!edge) return null;

  const updateRule = (id: string, patch: Partial<FilterRule>) => {
    setRules((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const handleApply = () => {
    const cleanRules = rules.filter((r) => r.field.trim() !== '');
    if (cleanRules.length === 0) {
      onSave(edge.id, undefined, label.trim() || undefined);
    } else {
      onSave(
        edge.id,
        {
          label: label.trim() || undefined,
          logic,
          rules: cleanRules,
        },
        label.trim() || undefined
      );
    }
    onClose();
  };

  const handleClear = () => {
    onSave(edge.id, undefined, undefined);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[115] flex items-center justify-center bg-slate-950/35 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Connector filter rules"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
              <Filter className="h-3.5 w-3.5" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Set up a filter
              </h3>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                Only bundles matching these rules will pass through this wire.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[70vh] space-y-4 overflow-y-auto p-5 text-xs">
          {/* Label + Logic */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                Filter Label
              </label>
              <input
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g. Only High Priority"
                className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                Match Mode
              </label>
              <CustomSelect
                value={logic}
                onChange={(v) => setLogic(v === 'OR' ? 'OR' : 'AND')}
                options={[
                  { value: 'AND', label: 'All rules (AND)' },
                  { value: 'OR', label: 'Any rule (OR)' },
                ]}
              />
            </div>
          </div>

          {/* Condition Rules */}
          <div className="space-y-2.5">
            {rules.map((rule, idx) => {
              const needsValue =
                rule.operator !== 'exists' && rule.operator !== 'not_exists';
              return (
                <div
                  key={rule.id}
                  onFocus={() => setActiveRuleId(rule.id)}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {idx === 0 ? 'Condition 1' : `${logic} Condition ${idx + 1}`}
                    </span>
                    {rules.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setRules((prev) => prev.filter((r) => r.id !== rule.id))
                        }
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-500/15"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <input
                      value={rule.field}
                      onChange={(e) => updateRule(rule.id, { field: e.target.value })}
                      placeholder="{{trigger.status}}"
                      className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 font-mono text-[11px] focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
                    />
                    <CustomSelect
                      value={rule.operator}
                      onChange={(val) =>
                        updateRule(rule.id, { operator: val as FilterOperator })
                      }
                      options={OPERATOR_OPTIONS}
                    />
                    {needsValue ? (
                      <input
                        value={rule.value}
                        onChange={(e) => updateRule(rule.id, { value: e.target.value })}
                        placeholder="Value"
                        className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
                      />
                    ) : (
                      <div className="flex h-9 items-center rounded-xl border border-dashed border-slate-200 px-2.5 text-[10px] text-slate-400 dark:border-slate-700">
                        No value needed
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              onClick={() => {
                const nr = makeRule();
                setRules((prev) => [...prev, nr]);
                setActiveRuleId(nr.id);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-indigo-400/70 px-3 py-1.5 text-xs font-semibold text-indigo-600 transition hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-500/10"
            >
              <Plus className="h-3.5 w-3.5" /> Add {logic} rule
            </button>
          </div>

          {/* Upstream Variable Chips */}
          {upstreamFields.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Insert upstream field into active rule
              </p>
              <div className="flex flex-wrap gap-1.5">
                {upstreamFields.map((chip) => (
                  <button
                    key={chip.token}
                    type="button"
                    onClick={() => {
                      const targetId = activeRuleId ?? rules[0]?.id;
                      if (!targetId) return;
                      updateRule(targetId, { field: chip.token });
                    }}
                    className="rounded-lg border border-indigo-200 bg-white px-2 py-1 font-mono text-[10px] font-semibold text-indigo-700 transition hover:border-indigo-500 hover:bg-indigo-50 dark:border-indigo-500/30 dark:bg-slate-900 dark:text-indigo-300"
                  >
                    {chip.nodeLabel}: {chip.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <button
            type="button"
            onClick={handleClear}
            className="rounded-xl px-3 py-1.5 text-xs font-semibold text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
          >
            Remove Filter
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700"
            >
              Save Filter
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
