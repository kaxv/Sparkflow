'use client';
import { useEffect, useState } from 'react';
import { Loader2, Sparkles, X } from 'lucide-react';
import { CustomSelect } from './CustomSelect';
import { useWorkspace } from './WorkspaceProvider';

const SCHEDULE_OPTIONS = [
  { value: 'instant', label: 'Instant (Webhook / Event)', description: 'Runs immediately when data arrives' },
  { value: '15m', label: 'Every 15 Minutes', description: 'Scheduled polling interval' },
  { value: '1h', label: 'Every Hour', description: 'Runs once every hour' },
  { value: 'daily', label: 'Daily', description: 'Runs once per day' },
  { value: 'custom', label: 'Custom Cron', description: 'Configure exact schedule in builder' },
];

export function CreateScenarioModal() {
  const { createScenarioModalOpen, closeCreateScenarioModal, pendingFolderId, folders, quickCreateScenario } = useWorkspace();
  const [name, setName] = useState('');
  const [purpose, setPurpose] = useState('');
  const [folderId, setFolderId] = useState<string>('');
  const [schedule, setSchedule] = useState('instant');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (createScenarioModalOpen) {
      setName('');
      setPurpose('');
      setFolderId(pendingFolderId || '');
      setSchedule('instant');
      setError(null);
    }
  }, [createScenarioModalOpen, pendingFolderId]);

  if (!createScenarioModalOpen) return null;

  const folderOptions = [
    { value: '', label: 'Uncategorised', description: 'No folder assigned' },
    ...folders.map((f) => ({ value: f.id, label: f.name })),
  ];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter an Automation / Scenario Name.');
      return;
    }
    if (!purpose.trim()) {
      setError('Please describe the purpose of this automation before adding modules.');
      return;
    }
    setError(null);
    setSubmitting(true);
    await quickCreateScenario({
      name: name.trim(),
      purpose: purpose.trim(),
      folderId: folderId || null,
      schedule,
    });
    setSubmitting(false);
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => { if (e.target === e.currentTarget) closeCreateScenarioModal(); }}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="w-full max-w-lg space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-md">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Create New Scenario</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Step 1 of 2: Enter the automation name and purpose before adding modules.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeCreateScenarioModal}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Automation / Scenario Name <span className="text-rose-500">*</span>
            </label>
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Shopify Order -> Google Sheets -> Slack"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Purpose / What does this automation do? <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={3}
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="e.g., Captures new storefront orders via webhook, logs them into Google Sheets, and notifies the ops team on Slack."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">Folder</label>
              <CustomSelect value={folderId} onChange={setFolderId} options={folderOptions} placeholder="Uncategorised" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">Trigger Schedule</label>
              <CustomSelect value={schedule} onChange={setSchedule} options={SCHEDULE_OPTIONS} />
            </div>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={closeCreateScenarioModal}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Continue to Canvas &amp; Add Modules
          </button>
        </div>
      </form>
    </div>
  );
}
