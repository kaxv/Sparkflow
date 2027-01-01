'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  X,
  XCircle,
} from 'lucide-react';
import type { ScenarioRunResult } from '@/lib/types';

export interface ExecutionOutputPanelProps {
  run: ScenarioRunResult | null;
  selectedNodeId?: string | null;
  open: boolean;
  onToggleOpen: () => void;
  onClose: () => void;
  onSelectStep: (nodeId: string) => void;
}

export function ExecutionOutputPanel({
  run,
  selectedNodeId,
  open,
  onToggleOpen,
  onClose,
  onSelectStep,
}: ExecutionOutputPanelProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!run) return null;

  const activeStep =
    run.steps.find((s) => s.nodeId === selectedNodeId) ?? run.steps[run.steps.length - 1] ?? null;

  const copyJson = async (key: string, data: unknown) => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed bottom-16 left-4 right-4 z-[45] mx-auto max-w-4xl overflow-hidden rounded-2xl border border-slate-200 bg-white/95 shadow-2xl backdrop-blur-md dark:border-slate-700 dark:bg-slate-900/95">
      {/* Header Bar */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5 dark:border-slate-800">
        <button
          type="button"
          onClick={onToggleOpen}
          className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100"
        >
          {run.status === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          ) : run.status === 'warning' ? (
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          ) : (
            <XCircle className="h-4 w-4 text-rose-500" />
          )}
          <span>Execution Output</span>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
              run.status === 'success'
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                : run.status === 'warning'
                  ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                  : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
            }`}
          >
            {run.status}
          </span>
          <span className="font-mono text-[10px] font-normal text-slate-400">
            {run.steps.length} step(s) · {run.durationMs} ms
          </span>
          {open ? (
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          ) : (
            <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
          )}
        </button>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close output panel"
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {open && (
        <div className="grid max-h-64 gap-3 overflow-y-auto p-3 sm:grid-cols-12">
          {/* Step List */}
          <div className="space-y-1 sm:col-span-4">
            {run.steps.map((s) => {
              const isSelected = activeStep?.nodeId === s.nodeId;
              return (
                <button
                  key={`${s.nodeId}_${s.startedAt}`}
                  type="button"
                  onClick={() => onSelectStep(s.nodeId)}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left text-xs transition ${
                    isSelected
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-200'
                      : 'border-slate-100 bg-slate-50 text-slate-700 hover:border-slate-200 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-1.5 font-semibold">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        s.status === 'success'
                          ? 'bg-emerald-500'
                          : s.status === 'error'
                            ? 'bg-rose-500'
                            : 'bg-amber-500'
                      }`}
                    />
                    <span className="truncate">{s.label}</span>
                  </span>
                  <span className="shrink-0 font-mono text-[10px] text-slate-400">
                    {s.durationMs}ms
                  </span>
                </button>
              );
            })}
          </div>

          {/* Input / Output JSON Inspector */}
          <div className="grid gap-2.5 sm:col-span-8 sm:grid-cols-2">
            {activeStep?.error && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[11px] font-medium text-rose-600 sm:col-span-2 dark:text-rose-300">
                {activeStep.error}
              </div>
            )}

            <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-950 dark:border-slate-800">
              <div className="flex items-center justify-between border-b border-slate-800 px-3 py-1.5 text-[10px] font-bold uppercase text-slate-400">
                <span>Input Bundle</span>
                <button
                  type="button"
                  onClick={() => void copyJson('in', activeStep?.input ?? {})}
                  className="inline-flex items-center gap-1 text-slate-300 hover:text-white"
                >
                  {copiedKey === 'in' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                  Copy
                </button>
              </div>
              <pre className="max-h-40 overflow-auto p-2.5 font-mono text-[10px] text-sky-300">
                {JSON.stringify(activeStep?.input ?? {}, null, 2)}
              </pre>
            </div>

            <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-950 dark:border-slate-800">
              <div className="flex items-center justify-between border-b border-slate-800 px-3 py-1.5 text-[10px] font-bold uppercase text-slate-400">
                <span>Output Bundle</span>
                <button
                  type="button"
                  onClick={() => void copyJson('out', activeStep?.output ?? {})}
                  className="inline-flex items-center gap-1 text-slate-300 hover:text-white"
                >
                  {copiedKey === 'out' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                  Copy
                </button>
              </div>
              <pre className="max-h-40 overflow-auto p-2.5 font-mono text-[10px] text-emerald-300">
                {JSON.stringify(activeStep?.output ?? {}, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
