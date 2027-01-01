'use client';

import { useEffect, useState } from 'react';
import { Settings, X } from 'lucide-react';
import type { ScenarioSettings } from '@/lib/types';

export interface ScenarioSettingsModalProps {
  open: boolean;
  settings: ScenarioSettings;
  onClose: () => void;
  onSave: (settings: ScenarioSettings) => void;
}

export function ScenarioSettingsModal({
  open,
  settings,
  onClose,
  onSave,
}: ScenarioSettingsModalProps) {
  const [draft, setDraft] = useState<ScenarioSettings>(settings);

  useEffect(() => {
    if (open) setDraft({ ...settings });
  }, [open, settings]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[125] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Scenario settings"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
            <Settings className="h-4 w-4 text-indigo-500" />
            Scenario Settings
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-xs">
          <div>
            <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
              Auto-pause after consecutive errors
            </label>
            <input
              type="number"
              min={1}
              max={50}
              value={draft.autoPauseAfterErrors}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  autoPauseAfterErrors: Math.max(1, Number(e.target.value) || 1),
                }))
              }
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
              Execution data retention (days)
            </label>
            <input
              type="number"
              min={1}
              max={365}
              value={draft.retentionDays}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  retentionDays: Math.max(1, Number(e.target.value) || 30),
                }))
              }
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div className="space-y-2.5">
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950">
              <span>
                <span className="block font-semibold text-slate-800 dark:text-slate-200">
                  Sequential processing
                </span>
                <span className="text-[10px] text-slate-500">
                  Queue incoming triggers strictly one at a time.
                </span>
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={draft.sequential}
                onClick={() =>
                  setDraft((prev) => ({ ...prev, sequential: !prev.sequential }))
                }
                className={`relative h-5 w-9 shrink-0 rounded-full transition ${
                  draft.sequential ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition ${
                    draft.sequential ? 'translate-x-4 left-0.5' : 'left-0.5'
                  }`}
                />
              </button>
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950">
              <span>
                <span className="block font-semibold text-slate-800 dark:text-slate-200">
                  Alert on failure
                </span>
                <span className="text-[10px] text-slate-500">
                  Flag failure alerts when a run ends in error.
                </span>
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={draft.alertOnFailure}
                onClick={() =>
                  setDraft((prev) => ({ ...prev, alertOnFailure: !prev.alertOnFailure }))
                }
                className={`relative h-5 w-9 shrink-0 rounded-full transition ${
                  draft.alertOnFailure ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition ${
                    draft.alertOnFailure ? 'translate-x-4 left-0.5' : 'left-0.5'
                  }`}
                />
              </button>
            </label>
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(draft);
              onClose();
            }}
            className="rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            Save Settings
          </button>
        </div>
      </div>
    </div>
  );
}
