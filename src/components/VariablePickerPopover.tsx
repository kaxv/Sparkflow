'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Braces } from 'lucide-react';
import { getModuleIcon } from '@/lib/icons';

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

export function VariablePickerPopover({
  groups,
  onPick,
}: {
  groups: VariableGroup[];
  onPick: (token: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const totalCount = useMemo(
    () => groups.reduce((sum, g) => sum + g.items.length, 0),
    [groups]
  );

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  if (groups.length === 0 || totalCount === 0) return null;

  return (
    <div ref={rootRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title="Insert caught data from previous module (no code needed)"
        className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium transition ${
          open
            ? 'border-indigo-500 bg-indigo-600 text-white'
            : 'border-indigo-500/30 bg-indigo-500/10 text-indigo-600 hover:bg-indigo-500/20 dark:text-indigo-300'
        }`}
      >
        <Braces className="h-3 w-3" />
        Pick Data ({totalCount})
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-1.5 max-h-72 w-72 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
          <p className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Caught Data from Previous Modules
          </p>
          <div className="space-y-2.5">
            {groups.map((grp) => {
              const Icon = getModuleIcon(grp.icon);
              return (
                <div key={grp.stepId} className="space-y-1">
                  <div className="flex items-center gap-1.5 px-1.5">
                    <span
                      className="flex h-4 w-4 items-center justify-center rounded text-white"
                      style={{ backgroundColor: grp.color || '#6366f1' }}
                    >
                      <Icon className="h-2.5 w-2.5" />
                    </span>
                    <span className="truncate text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                      {grp.title}
                    </span>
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
                        className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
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
                          <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[9px] uppercase text-slate-500 dark:bg-slate-800 dark:text-slate-400">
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
