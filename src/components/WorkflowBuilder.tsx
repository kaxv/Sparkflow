'use client';
import { useEffect, useMemo, useState, type ComponentType } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowDown,
  Copy,
  Check,
  Radio,
  Save,
  Plus,
  Trash2,
  ArrowUp,
  Eye,
  EyeOff,
  Webhook,
  Download,
  Video,
  Blocks,
} from 'lucide-react';
import { flattenPayloadKeys } from '@/lib/template';
import type { ModuleDefinition, Workflow, WorkflowStep } from '@/lib/types';

const ICONS: Record<string, ComponentType<{ className?: string }>> = {
  Webhook,
  Download,
  Video,
  Blocks,
};

function makeStepId() {
  return `step_${Math.random().toString(36).slice(2, 10)}`;
}

export function WorkflowBuilder({
  modules,
  initialWorkflow,
}: {
  modules: ModuleDefinition[];
  initialWorkflow?: Workflow | null;
}) {
  const router = useRouter();
  const moduleMap = useMemo(() => new Map(modules.map((m) => [m.slug, m])), [modules]);

  const defaultSteps = useMemo<WorkflowStep[]>(() => {
    if (initialWorkflow?.steps?.length) return initialWorkflow.steps;
    const starter = ['webhook_trigger', 'http_downloader', 'facebook_video_uploader'];
    return starter
      .filter((s) => moduleMap.has(s))
      .map((slug): WorkflowStep => {
        const config: Record<string, string> =
          slug === 'http_downloader' ? { url_field: 'video_url' } : {};
        return {
          id: makeStepId(),
          module_slug: slug,
          label: moduleMap.get(slug)!.name,
          config,
        };
      });
  }, [initialWorkflow, moduleMap]);

  const [origin, setOrigin] = useState('');
  const [workflowId, setWorkflowId] = useState<string | null>(initialWorkflow?.id ?? null);
  const [webhookId, setWebhookId] = useState<string | null>(initialWorkflow?.webhook_id ?? null);
  const [name, setName] = useState(initialWorkflow?.name ?? 'Video Webhook to Facebook Page');
  const [isActive, setIsActive] = useState(initialWorkflow?.is_active ?? true);
  const [steps, setSteps] = useState<WorkflowStep[]>(defaultSteps);
  const [listening, setListening] = useState(initialWorkflow?.is_listening_test ?? false);
  const [testPayload, setTestPayload] = useState<Record<string, unknown> | null>(
    initialWorkflow?.last_test_payload ?? null
  );
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [revealMap, setRevealMap] = useState<Record<string, boolean>>({});
  const [addSlug, setAddSlug] = useState('');

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  // Lazy-load Firestore client SDK strictly in browser for secret-free test payload listener
  useEffect(() => {
    if (!workflowId || !listening) return;
    let active = true;
    let unsub: (() => void) | undefined;

    void (async () => {
      try {
        const [{ doc, onSnapshot }, { getFirebaseDb }] = await Promise.all([
          import('firebase/firestore'),
          import('@/lib/firebase/client'),
        ]);
        if (!active) return;

        const db = getFirebaseDb();
        unsub = onSnapshot(
          doc(db, 'workflow_test_listeners', workflowId),
          (snap) => {
            if (!active || !snap.exists()) return;
            const data = snap.data() as {
              last_test_payload?: Record<string, unknown> | null;
              is_listening_test?: boolean;
            };
            if (data.last_test_payload && data.is_listening_test === false) {
              setTestPayload(data.last_test_payload);
              setListening(false);
              setNotice('Test JSON payload received!');
            }
          },
          () => {
            if (active) {
              setNotice('Could not attach live test listener — check Firestore Rules.');
            }
          }
        );
      } catch {
        if (active) {
          setNotice('Could not initialize live test listener in browser.');
        }
      }
    })();

    return () => {
      active = false;
      unsub?.();
    };
  }, [workflowId, listening]);

  const webhookUrl =
    webhookId && origin
      ? `${origin}/api/webhook/${webhookId}`
      : webhookId
        ? `/api/webhook/${webhookId}`
        : '';

  const payloadFields = useMemo(() => flattenPayloadKeys(testPayload), [testPayload]);

  function updateField(stepId: string, key: string, value: string) {
    setSteps((prev) =>
      prev.map((s) => (s.id === stepId ? { ...s, config: { ...s.config, [key]: value } } : s))
    );
  }

  function addModuleStep() {
    if (!addSlug || !moduleMap.has(addSlug)) return;
    const def = moduleMap.get(addSlug)!;
    setSteps((prev) => [
      ...prev,
      { id: makeStepId(), module_slug: addSlug, label: def.name, config: {} },
    ]);
    setAddSlug('');
  }

  function moveStep(index: number, dir: -1 | 1) {
    const nextIdx = index + dir;
    if (nextIdx < 1 || nextIdx >= steps.length) return;
    setSteps((prev) => {
      const copy = [...prev];
      [copy[index], copy[nextIdx]] = [copy[nextIdx], copy[index]];
      return copy;
    });
  }

  async function saveWorkflow(enableListening?: boolean): Promise<Workflow | null> {
    setSaving(true);
    setNotice(null);
    const payloadBody = {
      name,
      is_active: isActive,
      steps,
      ...(typeof enableListening === 'boolean' ? { is_listening_test: enableListening } : {}),
    };

    const res = workflowId
      ? await fetch(`/api/workflows/${workflowId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payloadBody),
        })
      : await fetch('/api/workflows', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payloadBody),
        });

    const data = await res.json();
    setSaving(false);
    if (!res.ok) {
      setNotice(data.error || 'Failed to save workflow.');
      return null;
    }
    setWorkflowId(data.id);
    setWebhookId(data.webhook_id);
    setSteps(data.steps ?? steps);
    setNotice(
      enableListening
        ? 'Listening for POST test data on your Webhook URL…'
        : 'Workflow saved & secrets encrypted!'
    );
    return data as Workflow;
  }

  async function handleListenTest() {
    setListening(true);
    const saved = await saveWorkflow(true);
    if (!saved) setListening(false);
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex-1 min-w-[200px]">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Automation Name"
            className="w-full bg-transparent text-lg font-bold outline-none"
          />
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsActive((v) => !v)}
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium ${
              isActive
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                : 'bg-slate-500/15 text-slate-500'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${isActive ? 'bg-emerald-500' : 'bg-slate-400'}`}
            />
            {isActive ? 'Active' : 'Paused'}
          </button>
          <button
            onClick={async () => {
              const saved = await saveWorkflow();
              if (saved && !initialWorkflow) router.replace(`/workflows/${saved.id}`);
            }}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving…' : 'Save Workflow'}
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-4 py-2.5 text-sm text-indigo-700 dark:text-indigo-300">
          {notice}
        </div>
      )}

      <div className="flex flex-col items-center">
        {steps.map((step, idx) => {
          const def = moduleMap.get(step.module_slug);
          const Icon = ICONS[def?.icon || 'Blocks'] || Blocks;
          const isTrigger = step.module_slug === 'webhook_trigger';

          return (
            <div key={step.id} className="w-full flex flex-col items-center">
              {idx > 0 && (
                <div className="flex flex-col items-center py-2 text-slate-400">
                  <div className="h-5 w-0.5 bg-slate-300 dark:bg-slate-700" />
                  <ArrowDown className="h-4 w-4 -mt-1" />
                </div>
              )}

              <div className="w-full rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-lg text-white"
                      style={{ backgroundColor: def?.color || '#6366f1' }}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                        Module {idx + 1} · {def?.category || 'step'}
                      </p>
                      <h3 className="font-semibold">{def?.name || step.label}</h3>
                    </div>
                  </div>
                  {!isTrigger && (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => moveStep(idx, -1)}
                        className="rounded p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => moveStep(idx, 1)}
                        className="rounded p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => setSteps((prev) => prev.filter((s) => s.id !== step.id))}
                        className="rounded p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="space-y-4">
                  {(def?.config_schema ?? []).map((field) => {
                    const val = step.config?.[field.key] ?? '';
                    const revealKey = `${step.id}-${field.key}`;
                    const revealed = Boolean(revealMap[revealKey]);

                    return (
                      <div key={field.key}>
                        <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                          {field.label}{' '}
                          {field.required && <span className="text-rose-500">*</span>}
                        </label>
                        {field.type === 'textarea' ? (
                          <textarea
                            rows={3}
                            value={val}
                            onChange={(e) => updateField(step.id, field.key, e.target.value)}
                            placeholder={field.placeholder}
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                          />
                        ) : field.type === 'select' ? (
                          <select
                            value={val}
                            onChange={(e) => updateField(step.id, field.key, e.target.value)}
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                          >
                            <option value="">Select option…</option>
                            {(field.options ?? []).map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        ) : field.type === 'password_encrypted' ? (
                          <div className="relative">
                            <input
                              type={revealed ? 'text' : 'password'}
                              value={val}
                              onChange={(e) => updateField(step.id, field.key, e.target.value)}
                              placeholder={field.placeholder}
                              className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-3 pr-10 py-2 text-sm font-mono dark:border-slate-700 dark:bg-slate-950"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setRevealMap((r) => ({ ...r, [revealKey]: !r[revealKey] }))
                              }
                              className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                            >
                              {revealed ? (
                                <EyeOff className="h-4 w-4" />
                              ) : (
                                <Eye className="h-4 w-4" />
                              )}
                            </button>
                          </div>
                        ) : (
                          <input
                            type="text"
                            value={val}
                            onChange={(e) => updateField(step.id, field.key, e.target.value)}
                            placeholder={field.placeholder}
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                          />
                        )}

                        {payloadFields.length > 0 &&
                          (field.type === 'variable_mapper' || field.type === 'textarea') && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {payloadFields.map((pf) => (
                                <button
                                  key={pf.path}
                                  type="button"
                                  onClick={() =>
                                    updateField(
                                      step.id,
                                      field.key,
                                      field.type === 'textarea' ? `${val}{{${pf.path}}}` : pf.path
                                    )
                                  }
                                  className="rounded bg-indigo-500/10 px-2 py-0.5 text-[11px] font-mono text-indigo-600 hover:bg-indigo-500/20 dark:text-indigo-300"
                                >
                                  {`{{${pf.path}}}`}
                                </button>
                              ))}
                            </div>
                          )}
                      </div>
                    );
                  })}

                  {isTrigger && (
                    <div className="space-y-3 rounded-lg border border-dashed border-indigo-400/50 bg-indigo-50/50 p-4 dark:bg-indigo-950/20">
                      <label className="block text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                        Unique Webhook Endpoint URL
                      </label>
                      {webhookUrl ? (
                        <div className="flex gap-2">
                          <input
                            readOnly
                            value={webhookUrl}
                            className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-950"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(webhookUrl);
                              setCopied(true);
                              setTimeout(() => setCopied(false), 1500);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white dark:bg-slate-100 dark:text-slate-900"
                          >
                            {copied ? (
                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            {copied ? 'Copied' : 'Copy URL'}
                          </button>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500">
                          Click <b>Listen for Test Data</b> or <b>Save Workflow</b> to generate your
                          unique endpoint URL.
                        </p>
                      )}

                      <button
                        type="button"
                        onClick={handleListenTest}
                        disabled={saving}
                        className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                          listening
                            ? 'bg-amber-500 text-white animate-pulse'
                            : 'bg-indigo-600 text-white hover:bg-indigo-700'
                        }`}
                      >
                        <Radio className="h-3.5 w-3.5" />
                        {listening ? 'Listening for POST Test Data…' : 'Listen for Test Data'}
                      </button>

                      {testPayload && (
                        <div className="mt-2">
                          <p className="mb-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                            Latest Captured JSON Payload:
                          </p>
                          <pre className="max-h-40 overflow-auto rounded-lg bg-slate-950 p-3 text-xs text-emerald-300">
                            {JSON.stringify(testPayload, null, 2)}
                          </pre>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        <div className="mt-6 flex w-full items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white/60 p-4 dark:border-slate-700 dark:bg-slate-900/50">
          <select
            value={addSlug}
            onChange={(e) => setAddSlug(e.target.value)}
            className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="">+ Add another module (managed by Admin)…</option>
            {modules
              .filter((m) => m.category !== 'trigger')
              .map((m) => (
                <option key={m.slug} value={m.slug}>
                  {m.name} ({m.category})
                </option>
              ))}
          </select>
          <button
            type="button"
            onClick={addModuleStep}
            disabled={!addSlug}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-40 dark:bg-indigo-600"
          >
            <Plus className="h-4 w-4" />
            Add
          </button>
        </div>
      </div>
    </div>
  );
}
