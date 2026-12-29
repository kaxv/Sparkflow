'use client';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  BellRing,
  Braces,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Files,
  GitBranch,
  Loader2,
  Play,
  Plus,
  Power,
  Radio,
  RotateCcw,
  Save,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { getModuleIcon } from '@/lib/icons';
import { flattenPayloadKeys } from '@/lib/template';
import type {
  AlertChannel,
  BranchCondition,
  ConditionOperator,
  ModuleDefinition,
  ModuleFieldSchema,
  RouterBranch,
  StepTraceEntry,
  WebhookCaptureMode,
  WebhookCaptureRecord,
  Workflow,
  WorkflowAlertConfig,
  WorkflowStep,
} from '@/lib/types';
import { CustomMultiSelect, CustomSelect } from './CustomSelect';
import { ModulePickerModal } from './ModulePickerModal';
import { PickDataPanel, type VariableGroup } from './VariablePickerPopover';

function uid(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

const META_KEYS = new Set(['raw_body', 'webhook_type', 'method', 'received_at']);

const CONDITION_OPS: { label: string; value: ConditionOperator }[] = [
  { label: 'Equals', value: 'equals' },
  { label: 'Not Equals', value: 'not_equals' },
  { label: 'Contains', value: 'contains' },
  { label: 'Does Not Contain', value: 'not_contains' },
  { label: 'Starts With', value: 'starts_with' },
  { label: 'Ends With', value: 'ends_with' },
  { label: 'Exists (Not Empty)', value: 'exists' },
  { label: 'Is Empty', value: 'not_exists' },
  { label: 'Greater Than (>)', value: 'greater_than' },
  { label: 'Less Than (<)', value: 'less_than' },
  { label: 'Matches Regex', value: 'regex' },
];

const BRANCH_MODES: { label: string; value: RouterBranch['mode']; description?: string }[] = [
  { label: 'Always Run', value: 'always', description: 'Send every item down this route' },
  { label: 'Match ALL Rules (AND)', value: 'all', description: 'Every condition must match' },
  { label: 'Match ANY Rule (OR)', value: 'any', description: 'At least one condition matches' },
  { label: 'Fallback (If others fail)', value: 'fallback', description: 'Runs only if no other route matched' },
];

const ALERT_CHANNELS: { label: string; value: AlertChannel; description?: string }[] = [
  { label: 'Use Account Default (/alerts)', value: 'none', description: 'Follow /alerts default or silent' },
  { label: 'Telegram Alert Only', value: 'telegram' },
  { label: 'Email Alert Only (Gmail/SMTP)', value: 'email' },
  { label: 'Both (Telegram + Email)', value: 'both' },
];

const CAPTURE_MODE_LABEL: Record<string, { label: string; cls: string }> = {
  live: { label: 'Live 24/7 Caught', cls: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' },
  test_listen: { label: 'Test Listen Caught', cls: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300' },
  paused: { label: 'Caught While Paused', cls: 'bg-amber-500/15 text-amber-600 dark:text-amber-300' },
  manual_test: { label: 'Manual Test Data', cls: 'bg-sky-500/15 text-sky-600 dark:text-sky-300' },
  cloned: { label: 'Cloned Reference', cls: 'bg-slate-500/15 text-slate-500 dark:text-slate-300' },
};

function createStepFromModule(mod: ModuleDefinition): WorkflowStep {
  const config: Record<string, string> = {};
  for (const field of mod.config_schema ?? []) {
    if (field.default_value !== undefined) config[field.key] = field.default_value;
  }
  const step: WorkflowStep = { id: uid('step'), module_slug: mod.slug, label: mod.name, config };
  if (mod.slug === 'flow_router' || mod.slug === 'flow_switch') {
    step.branches = [
      { id: uid('br'), label: 'Route 1', mode: 'always', conditions: [], steps: [] },
      { id: uid('br'), label: 'Route 2', mode: 'always', conditions: [], steps: [] },
    ];
  }
  if (mod.slug === 'flow_split_iterator') step.children = [];
  return step;
}

type PickerTarget =
  | { kind: 'root'; insertIndex: number }
  | { kind: 'branch'; routerPath: string; branchId: string; insertIndex: number }
  | { kind: 'children'; stepId: string; insertIndex: number };

interface ActivePickTarget {
  stepId: string;
  fieldKey: string;
  fieldLabel: string;
  isVariableMapper?: boolean;
  conditionRef?: {
    routerId: string;
    branchId: string;
    cIdx: number;
    part: 'field' | 'value';
  };
}

interface FoundStepEntry {
  step: WorkflowStep;
  index: number;
  siblings: WorkflowStep[];
  isRoot: boolean;
  parentStepId?: string;
  parentLabel?: string;
  branchLabel?: string;
}

function findStepEntry(steps: WorkflowStep[], targetId: string): FoundStepEntry | null {
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    if (s.id === targetId) {
      return { step: s, index: i, siblings: steps, isRoot: true };
    }
    if (s.branches) {
      for (const br of s.branches) {
        const bSteps = br.steps ?? [];
        for (let b = 0; b < bSteps.length; b++) {
          if (bSteps[b].id === targetId) {
            return {
              step: bSteps[b],
              index: b,
              siblings: bSteps,
              isRoot: false,
              parentStepId: s.id,
              parentLabel: s.label,
              branchLabel: br.label,
            };
          }
          const nested = findStepEntry([bSteps[b]], targetId);
          if (nested) return nested;
        }
      }
    }
    if (s.children) {
      for (let c = 0; c < s.children.length; c++) {
        if (s.children[c].id === targetId) {
          return {
            step: s.children[c],
            index: c,
            siblings: s.children,
            isRoot: false,
            parentStepId: s.id,
            parentLabel: s.label,
            branchLabel: 'Loop Item',
          };
        }
        const nested = findStepEntry([s.children[c]], targetId);
        if (nested) return nested;
      }
    }
  }
  return null;
}

function updateStepInTree(
  steps: WorkflowStep[],
  targetId: string,
  updater: (s: WorkflowStep) => WorkflowStep
): WorkflowStep[] {
  return steps.map((s) => {
    if (s.id === targetId) return updater(s);
    let next = s;
    if (s.branches) {
      next = {
        ...next,
        branches: s.branches.map((br) => ({
          ...br,
          steps: updateStepInTree(br.steps ?? [], targetId, updater),
        })),
      };
    }
    if (next.children) {
      next = { ...next, children: updateStepInTree(next.children, targetId, updater) };
    }
    return next;
  });
}

function removeStepInTree(steps: WorkflowStep[], targetId: string): WorkflowStep[] {
  return steps
    .filter((s) => s.id !== targetId)
    .map((s) => ({
      ...s,
      branches: s.branches?.map((br) => ({
        ...br,
        steps: removeStepInTree(br.steps ?? [], targetId),
      })),
      children: s.children ? removeStepInTree(s.children, targetId) : undefined,
    }));
}

function insertIntoBranch(
  steps: WorkflowStep[],
  routerId: string,
  branchId: string,
  insertIndex: number,
  newStep: WorkflowStep
): WorkflowStep[] {
  return updateStepInTree(steps, routerId, (router) => ({
    ...router,
    branches: (router.branches ?? []).map((br) => {
      if (br.id !== branchId) return br;
      const copy = [...(br.steps ?? [])];
      copy.splice(insertIndex, 0, newStep);
      return { ...br, steps: copy };
    }),
  }));
}

function insertIntoChildren(
  steps: WorkflowStep[],
  parentId: string,
  insertIndex: number,
  newStep: WorkflowStep
): WorkflowStep[] {
  return updateStepInTree(steps, parentId, (parent) => {
    const copy = [...(parent.children ?? [])];
    copy.splice(insertIndex, 0, newStep);
    return { ...parent, children: copy };
  });
}

function countModuleUsage(
  steps: WorkflowStep[],
  counts: Record<string, number> = {}
): Record<string, number> {
  for (const s of steps) {
    counts[s.module_slug] = (counts[s.module_slug] || 0) + 1;
    if (s.branches) for (const br of s.branches) countModuleUsage(br.steps ?? [], counts);
    if (s.children) countModuleUsage(s.children, counts);
  }
  return counts;
}

function fieldVisible(field: ModuleFieldSchema, config: Record<string, string>): boolean {
  if (!field.show_if) return true;
  const current = config[field.show_if.key] ?? '';
  return Array.isArray(field.show_if.equals)
    ? field.show_if.equals.includes(current)
    : current === field.show_if.equals;
}

function formatShortTime(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString();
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

  const [origin, setOrigin] = useState('');
  const [workflowId, setWorkflowId] = useState<string | null>(initialWorkflow?.id ?? null);
  const [webhookId, setWebhookId] = useState<string | null>(initialWorkflow?.webhook_id ?? null);
  const [name, setName] = useState(initialWorkflow?.name ?? '');
  const [isActive, setIsActive] = useState(initialWorkflow?.is_active ?? false);
  const [pausedReason, setPausedReason] = useState<string | null>(initialWorkflow?.paused_reason ?? null);
  const [steps, setSteps] = useState<WorkflowStep[]>(initialWorkflow?.steps ?? []);
  const [alertConfig, setAlertConfig] = useState<WorkflowAlertConfig>(
    initialWorkflow?.alert_config ?? {
      auto_pause_on_failure: true,
      channel: 'none',
      use_account_defaults: true,
      telegram_bot_token: '',
      telegram_chat_id: '',
      telegram_thread_id: '',
      email_to: '',
    }
  );
  const [showAlertsPanel, setShowAlertsPanel] = useState(false);

  // Persistent 24/7 caught webhook state
  const [listening, setListening] = useState(initialWorkflow?.is_listening_test ?? false);
  const [testPayload, setTestPayload] = useState<Record<string, unknown> | null>(
    initialWorkflow?.last_test_payload ?? null
  );
  const [lastReceivedAt, setLastReceivedAt] = useState<string | null>(
    initialWorkflow?.last_test_received_at ?? null
  );
  const [captureMode, setCaptureMode] = useState<WebhookCaptureMode | null>(
    initialWorkflow?.last_capture_mode ?? null
  );
  const [capturedCount, setCapturedCount] = useState<number>(
    Number(initialWorkflow?.captured_count || (initialWorkflow?.last_test_payload ? 1 : 0))
  );
  const [recentCaptures, setRecentCaptures] = useState<WebhookCaptureRecord[]>(
    initialWorkflow?.recent_webhook_payloads ?? []
  );
  const [selectedCaptureId, setSelectedCaptureId] = useState<string>('latest');
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [stepOutputs, setStepOutputs] = useState<Record<string, Record<string, unknown>>>(
    initialWorkflow?.last_step_outputs ?? {}
  );

  // Selected rounded-square node & side-by-side Pick Data state
  const [activeStepId, setActiveStepId] = useState<string | null>(null);
  const [activePickTarget, setActivePickTarget] = useState<ActivePickTarget | null>(null);
  const fieldRefs = useRef<Record<string, HTMLInputElement | HTMLTextAreaElement | null>>({});
  const caretMap = useRef<Record<string, { start: number; end: number }>>({});
  const editorSectionRef = useRef<HTMLDivElement>(null);

  // Inline execution state (Green/Red borders directly around each rounded-square module)
  const [testing, setTesting] = useState(false);
  const [stepStatusMap, setStepStatusMap] = useState<Record<string, StepTraceEntry>>({});
  const [showInlineDataChoice, setShowInlineDataChoice] = useState(false);
  const [showInlineJsonEditor, setShowInlineJsonEditor] = useState(false);
  const [testJsonText, setTestJsonText] = useState(
    JSON.stringify(
      initialWorkflow?.last_test_payload ?? {
        title: 'Demo Post',
        description: 'Test payload',
        video_url: 'https://example.com/sample.mp4',
      },
      null,
      2
    )
  );
  const [showOutputForStep, setShowOutputForStep] = useState<Record<string, boolean>>({});

  const lastSeenTsRef = useRef<string | null>(initialWorkflow?.last_test_received_at ?? null);
  const wasListeningRef = useRef<boolean>(initialWorkflow?.is_listening_test ?? false);

  const [pickerTarget, setPickerTarget] = useState<PickerTarget | null>(null);
  const [revealMap, setRevealMap] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'info' | 'ok' | 'err'; text: string } | null>(null);

  const [showCloneModal, setShowCloneModal] = useState(false);
  const [cloneName, setCloneName] = useState('');
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const usageCounts = useMemo(() => countModuleUsage(steps), [steps]);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  // Close Pick Data popup when clicking outside inputs, Pick Data panel, or CustomSelect dropdowns
  useEffect(() => {
    if (!activePickTarget) return;
    function onDocDown(e: MouseEvent) {
      const el = e.target as HTMLElement | null;
      if (!el) return;
      if (
        el.closest('[data-pick-data-panel="true"]') ||
        el.closest('[data-custom-select="true"]') ||
        el.closest('[data-pick-input="true"]') ||
        el.closest('[data-pick-trigger="true"]')
      ) {
        return;
      }
      setActivePickTarget(null);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        const hasOpenDropdown = document.querySelector('[data-custom-select="true"] [role="listbox"]');
        if (!hasOpenDropdown) setActivePickTarget(null);
      }
    }
    document.addEventListener('mousedown', onDocDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [activePickTarget]);

  // Always-on Firestore listener (catches Live, Paused & Test catches in real time)
  useEffect(() => {
    if (!workflowId) return;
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
              last_test_received_at?: string | null;
              last_capture_mode?: WebhookCaptureMode | null;
              captured_count?: number;
              recent_webhook_payloads?: WebhookCaptureRecord[];
              last_step_outputs?: Record<string, Record<string, unknown>> | null;
              is_listening_test?: boolean;
            };
            if (typeof data.is_listening_test === 'boolean') setListening(data.is_listening_test);
            if (typeof data.captured_count === 'number') setCapturedCount(data.captured_count);
            if (Array.isArray(data.recent_webhook_payloads)) {
              setRecentCaptures(data.recent_webhook_payloads);
            }
            if (data.last_step_outputs && typeof data.last_step_outputs === 'object') {
              setStepOutputs(data.last_step_outputs);
            }

            if (data.last_test_payload) {
              const incomingTs = data.last_test_received_at ?? null;
              const isNew = Boolean(incomingTs && incomingTs !== lastSeenTsRef.current);
              setTestPayload(data.last_test_payload);
              setLastReceivedAt(incomingTs);
              setCaptureMode(data.last_capture_mode ?? null);
              if (isNew) {
                lastSeenTsRef.current = incomingTs;
                setSelectedCaptureId('latest');
                setTestJsonText(JSON.stringify(data.last_test_payload, null, 2));
                setNotice({
                  kind: 'ok',
                  text:
                    data.last_capture_mode === 'test_listen'
                      ? 'Naya webhook data catch ho gaya! Next module ke input box par click karte hi Pick Data bagal mein khulega.'
                      : 'Live webhook data caught! Preview aur Pick Data ready hain.',
                });
                if (wasListeningRef.current && data.is_listening_test === false) setListening(false);
              }
            } else if (data.last_test_payload === null && data.captured_count === 0) {
              setTestPayload(null);
              setLastReceivedAt(null);
              setCaptureMode(null);
              lastSeenTsRef.current = null;
            }
            wasListeningRef.current = Boolean(data.is_listening_test);
          },
          () => {}
        );
      } catch {
        /* ignore */
      }
    })();

    return () => {
      active = false;
      unsub?.();
    };
  }, [workflowId]);

  const webhookUrl =
    webhookId && origin
      ? `${origin}/api/webhook/${webhookId}`
      : webhookId
        ? `/api/webhook/${webhookId}`
        : '';

  const activeCaughtPayload = useMemo(() => {
    if (selectedCaptureId !== 'latest') {
      const m = recentCaptures.find((r) => r.id === selectedCaptureId);
      if (m) return m.payload;
    }
    return testPayload;
  }, [selectedCaptureId, recentCaptures, testPayload]);

  const caughtFieldsPreview = useMemo(() => {
    if (!activeCaughtPayload) return [];
    const all = flattenPayloadKeys(activeCaughtPayload);
    const userFields = all.filter((f) => !META_KEYS.has(f.path.split('.')[0]));
    return userFields.length > 0 ? userFields : all;
  }, [activeCaughtPayload]);

  const captureDropdownOptions = useMemo(() => {
    if (recentCaptures.length === 0) return [];
    return [
      {
        label: `Latest (${formatShortTime(lastReceivedAt) || 'current'})`,
        value: 'latest',
        description: `${captureMode || 'caught'} · ${caughtFieldsPreview.length} fields`,
      },
      ...recentCaptures.map((r, i) => ({
        label: `#${i + 1} · ${formatShortTime(r.received_at)}`,
        value: r.id,
        description: `${r.method} (${r.mode}) · ${r.keys.slice(0, 4).join(', ')}`,
      })),
    ];
  }, [recentCaptures, lastReceivedAt, captureMode, caughtFieldsPreview.length]);

  const activeEntry = useMemo(
    () => (activeStepId ? findStepEntry(steps, activeStepId) : null),
    [steps, activeStepId]
  );

  useEffect(() => {
    if (activeStepId && !activeEntry) {
      setActiveStepId(null);
      setActivePickTarget(null);
    }
  }, [activeStepId, activeEntry]);

  function getVariableGroupsBefore(
    targetStepId: string,
    rootList: WorkflowStep[] = steps
  ): VariableGroup[] {
    const groups: VariableGroup[] = [];
    let found = false;
    const visit = (list: WorkflowStep[]) => {
      for (const s of list) {
        if (s.id === targetStepId) {
          found = true;
          return;
        }
        const def = moduleMap.get(s.module_slug);
        const isTrig =
          s.module_slug === 'webhook_trigger' ||
          s.module_slug === 'schedule_trigger' ||
          s.module_slug === 'manual_trigger';
        const liveOut = stepOutputs[s.id] || (isTrig ? activeCaughtPayload : null);
        const itemMap = new Map<
          string,
          { token: string; label: string; preview?: string; type?: string }
        >();
        if (liveOut) {
          const fl = flattenPayloadKeys(liveOut);
          for (const fk of [
            ...fl.filter((x) => !META_KEYS.has(x.path.split('.')[0])),
            ...fl.filter((x) => META_KEYS.has(x.path.split('.')[0])),
          ]) {
            itemMap.set(fk.path, {
              token: `{{${fk.path}}}`,
              label: fk.path,
              preview: fk.preview,
              type: fk.valueType,
            });
          }
        }
        for (const ofield of def?.output_fields ?? []) {
          if (!itemMap.has(ofield.key)) {
            itemMap.set(ofield.key, {
              token: `{{${ofield.key}}}`,
              label: ofield.key,
              preview: ofield.label,
              type: ofield.type,
            });
          }
        }
        if (itemMap.size > 0) {
          groups.push({
            stepId: s.id,
            title:
              s.config?.webhook_name ||
              s.config?.trigger_name ||
              s.label ||
              def?.name ||
              s.module_slug,
            icon: def?.icon || 'Blocks',
            color: def?.color || '#6366f1',
            items: Array.from(itemMap.values()),
          });
        }
        if (s.branches) {
          for (const br of s.branches) {
            if (JSON.stringify(br.steps ?? []).includes(`"${targetStepId}"`)) {
              visit(br.steps ?? []);
              if (found) return;
            }
          }
        }
        if (s.children && JSON.stringify(s.children).includes(`"${targetStepId}"`)) {
          groups.push({
            stepId: `${s.id}_item`,
            title: `${s.label} (Loop Item)`,
            icon: 'Layers',
            color: '#ca8a04',
            items: [
              { token: '{{item}}', label: 'item', type: 'any' },
              { token: '{{item_index}}', label: 'item_index', type: 'number' },
            ],
          });
          visit(s.children);
          if (found) return;
        }
      }
    };
    visit(rootList);
    return groups;
  }

  function selectStep(stepId: string | null) {
    setActivePickTarget(null);
    setActiveStepId((prev) => (stepId === prev ? null : stepId));
    if (stepId) {
      setTimeout(() => {
        editorSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 60);
    }
  }

  function handleSelectModule(mod: ModuleDefinition) {
    if (!pickerTarget) return;
    const newStep = createStepFromModule(mod);
    if (pickerTarget.kind === 'root') {
      setSteps((prev) => {
        const c = [...prev];
        c.splice(pickerTarget.insertIndex, 0, newStep);
        return c;
      });
    } else if (pickerTarget.kind === 'branch') {
      setSteps((prev) =>
        insertIntoBranch(
          prev,
          pickerTarget.routerPath,
          pickerTarget.branchId,
          pickerTarget.insertIndex,
          newStep
        )
      );
    } else if (pickerTarget.kind === 'children') {
      setSteps((prev) =>
        insertIntoChildren(prev, pickerTarget.stepId, pickerTarget.insertIndex, newStep)
      );
    }
    setPickerTarget(null);
    setActivePickTarget(null);
    setActiveStepId(newStep.id);
    setTimeout(() => {
      editorSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 80);
  }

  function updateStepConfig(stepId: string, key: string, value: string) {
    setSteps((prev) =>
      updateStepInTree(prev, stepId, (s) => ({
        ...s,
        config: { ...s.config, [key]: value },
      }))
    );
  }

  function toggleStepDisabled(stepId: string) {
    setSteps((prev) =>
      updateStepInTree(prev, stepId, (s) => ({ ...s, disabled: !s.disabled }))
    );
  }

  function removeStep(stepId: string) {
    setSteps((prev) => removeStepInTree(prev, stepId));
    if (activeStepId === stepId) {
      setActiveStepId(null);
      setActivePickTarget(null);
    }
  }

  function moveRootStep(index: number, dir: -1 | 1) {
    const nextIdx = index + dir;
    if (nextIdx < 0 || nextIdx >= steps.length) return;
    setSteps((prev) => {
      const c = [...prev];
      [c[index], c[nextIdx]] = [c[nextIdx], c[index]];
      return c;
    });
  }

  function addBranch(routerId: string) {
    setSteps((prev) =>
      updateStepInTree(prev, routerId, (s) => ({
        ...s,
        branches: [
          ...(s.branches ?? []),
          {
            id: uid('br'),
            label: `Route ${(s.branches?.length ?? 0) + 1}`,
            mode: 'all',
            conditions: [{ field: '{{file_type}}', operator: 'equals', value: 'video' }],
            steps: [],
          },
        ],
      }))
    );
  }

  function updateBranch(routerId: string, branchId: string, patch: Partial<RouterBranch>) {
    setSteps((prev) =>
      updateStepInTree(prev, routerId, (s) => ({
        ...s,
        branches: (s.branches ?? []).map((b) =>
          b.id === branchId ? { ...b, ...patch } : b
        ),
      }))
    );
  }

  function deleteBranch(routerId: string, branchId: string) {
    setSteps((prev) =>
      updateStepInTree(prev, routerId, (s) => ({
        ...s,
        branches: (s.branches ?? []).filter((b) => b.id !== branchId),
      }))
    );
  }

  function saveCaret(refKey: string, el: HTMLInputElement | HTMLTextAreaElement) {
    try {
      caretMap.current[refKey] = {
        start: el.selectionStart ?? el.value.length,
        end: el.selectionEnd ?? el.value.length,
      };
    } catch {
      caretMap.current[refKey] = { start: el.value.length, end: el.value.length };
    }
  }

  function openPickDataForField(target: ActivePickTarget, hasGroups: boolean) {
    if (!hasGroups) return;
    setActivePickTarget(target);
  }

  function insertTokenAtTarget(token: string) {
    if (!activePickTarget) return;
    const { stepId, fieldKey, isVariableMapper, conditionRef } = activePickTarget;
    const refKey = conditionRef
      ? `${conditionRef.routerId}::${conditionRef.branchId}::${conditionRef.cIdx}::${conditionRef.part}`
      : `${stepId}::${fieldKey}`;
    const el = fieldRefs.current[refKey];

    const insertIntoString = (current: string, replaceIfEmpty: boolean): { next: string; caret: number } => {
      if (replaceIfEmpty && current.trim().length === 0) {
        return { next: token, caret: token.length };
      }
      const savedCaret = caretMap.current[refKey];
      const start = savedCaret ? Math.min(savedCaret.start, current.length) : current.length;
      const end = savedCaret ? Math.min(savedCaret.end, current.length) : current.length;
      const next = current.slice(0, start) + token + current.slice(end);
      return { next, caret: start + token.length };
    };

    let nextCaret = 0;

    if (conditionRef) {
      setSteps((prev) =>
        updateStepInTree(prev, conditionRef.routerId, (s) => ({
          ...s,
          branches: (s.branches ?? []).map((br) => {
            if (br.id !== conditionRef.branchId) return br;
            const nextConds = [...br.conditions];
            const c = nextConds[conditionRef.cIdx];
            if (!c) return br;
            const curVal = conditionRef.part === 'field' ? c.field : c.value;
            const res = insertIntoString(curVal || '', conditionRef.part === 'field');
            nextCaret = res.caret;
            nextConds[conditionRef.cIdx] =
              conditionRef.part === 'field'
                ? { ...c, field: res.next }
                : { ...c, value: res.next };
            return { ...br, conditions: nextConds };
          }),
        }))
      );
    } else {
      setSteps((prev) =>
        updateStepInTree(prev, stepId, (s) => {
          const curVal = s.config?.[fieldKey] ?? '';
          const res = insertIntoString(curVal, Boolean(isVariableMapper));
          nextCaret = res.caret;
          return { ...s, config: { ...s.config, [fieldKey]: res.next } };
        })
      );
    }

    caretMap.current[refKey] = { start: nextCaret, end: nextCaret };
    if (el) {
      requestAnimationFrame(() => {
        try {
          el.focus();
          el.setSelectionRange(nextCaret, nextCaret);
        } catch {
          // ignore
        }
      });
    }
  }

  async function saveWorkflow(opts?: {
    enableListening?: boolean;
    clearCaughtData?: boolean;
    silentRedirect?: boolean;
  }): Promise<Workflow | null> {
    if (!name.trim()) {
      setNotice({ kind: 'err', text: 'Pehle upar Automation Name likhein.' });
      return null;
    }
    setSaving(true);
    setNotice(null);
    const body = {
      name: name.trim(),
      is_active: isActive,
      steps,
      alert_config: alertConfig,
      ...(typeof opts?.enableListening === 'boolean'
        ? { is_listening_test: opts.enableListening }
        : {}),
      ...(opts?.clearCaughtData ? { clear_caught_data: true } : {}),
    };
    const res = workflowId
      ? await fetch(`/api/workflows/${workflowId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })
      : await fetch('/api/workflows', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
    const data = (await res.json().catch(() => ({}))) as Workflow & { error?: string };
    setSaving(false);
    if (!res.ok) {
      setNotice({ kind: 'err', text: data.error || 'Could not save automation.' });
      return null;
    }
    setWorkflowId(data.id);
    setWebhookId(data.webhook_id);
    setIsActive(data.is_active);
    if (data.is_active) setPausedReason(null);
    setSteps(data.steps ?? steps);
    if (data.alert_config) setAlertConfig(data.alert_config);
    if (opts?.clearCaughtData) {
      setTestPayload(null);
      setLastReceivedAt(null);
      setCaptureMode(null);
      setCapturedCount(0);
      setRecentCaptures([]);
      setSelectedCaptureId('latest');
      lastSeenTsRef.current = null;
    }
    setNotice({
      kind: opts?.enableListening ? 'info' : 'ok',
      text: opts?.enableListening
        ? 'Waiting for new webhook data (purana caught data safe hai)...'
        : opts?.clearCaughtData
          ? 'Caught data cleared.'
          : 'Automation saved & encrypted!',
    });
    if (!initialWorkflow && !opts?.silentRedirect && data.id) {
      router.replace(`/workflows/${data.id}`);
    }
    return data;
  }

  async function startWaitingForNewData() {
    setShowInlineDataChoice(false);
    setShowInlineJsonEditor(false);
    setListening(true);
    wasListeningRef.current = true;
    const saved = await saveWorkflow({ enableListening: true, silentRedirect: true });
    if (!saved) {
      setListening(false);
      wasListeningRef.current = false;
    }
  }

  async function cancelWaitingForNewData() {
    setListening(false);
    wasListeningRef.current = false;
    if (workflowId) {
      await fetch(`/api/workflows/${workflowId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_listening_test: false }),
      }).catch(() => {});
    }
    setNotice({ kind: 'info', text: 'Waiting cancelled. Purana caught data safe hai.' });
  }

  async function runInlineTest(
    usePayloadObj?: Record<string, unknown>,
    rawJsonOverride?: string
  ) {
    setShowInlineDataChoice(false);
    setShowInlineJsonEditor(false);
    const saved = await saveWorkflow({ silentRedirect: true });
    if (!saved) return;

    let payloadObj: Record<string, unknown> = {};
    if (usePayloadObj) {
      payloadObj = usePayloadObj;
      setTestJsonText(JSON.stringify(usePayloadObj, null, 2));
    } else {
      try {
        payloadObj = JSON.parse((rawJsonOverride ?? testJsonText) || '{}') as Record<
          string,
          unknown
        >;
      } catch {
        setNotice({ kind: 'err', text: 'Invalid JSON syntax in inline test box.' });
        return;
      }
    }

    setTesting(true);
    setStepStatusMap({});
    setNotice({ kind: 'info', text: 'Running all rounded-square modules inline on canvas...' });

    const res = await fetch(`/api/workflows/${saved.id}/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ payload: payloadObj }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      errorMessage?: string;
      failedStepLabel?: string;
      durationMs?: number;
      stepOutputs?: Record<string, Record<string, unknown>>;
      trace?: StepTraceEntry[];
    };
    setTesting(false);

    const statusObj: Record<string, StepTraceEntry> = {};
    const expandOutputs: Record<string, boolean> = {};
    let firstFailedId: string | null = null;
    for (const tr of data.trace ?? []) {
      statusObj[tr.step_id] = tr;
      if (tr.status === 'failed' || tr.status === 'success') {
        expandOutputs[tr.step_id] = true;
      }
      if (tr.status === 'failed' && !firstFailedId) {
        firstFailedId = tr.step_id;
      }
    }
    setStepStatusMap(statusObj);
    setShowOutputForStep(expandOutputs);
    if (data.stepOutputs) setStepOutputs(data.stepOutputs);
    if (firstFailedId) {
      setActiveStepId(firstFailedId);
      setActivePickTarget(null);
    }

    setNotice({
      kind: res.ok ? 'ok' : 'err',
      text: res.ok
        ? `Test Run Successful (${data.durationMs ?? 0} ms)! Green border wale sabhi modules pass hue.`
        : `Failed at ${data.failedStepLabel || 'module'}: ${data.errorMessage || 'Error'} (Red border wala module open kar diya hai).`,
    });
  }

  function handleRunButtonClick() {
    if (activeCaughtPayload) {
      setShowInlineDataChoice((v) => !v);
    } else {
      setShowInlineJsonEditor((v) => !v);
    }
  }

  async function handleClone() {
    if (!workflowId) return;
    const res = await fetch(`/api/workflows/${workflowId}/clone`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: cloneName.trim() || `${name} (Copy)` }),
    });
    const data = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
    if (res.ok && data.id) {
      setShowCloneModal(false);
      router.push(`/workflows/${data.id}`);
    } else {
      setNotice({ kind: 'err', text: data.error || 'Clone failed.' });
    }
  }

  async function handleDelete() {
    if (!workflowId) return;
    await fetch(`/api/workflows/${workflowId}`, { method: 'DELETE' });
    router.push('/workflows');
  }

  function renderSquareNode(
    step: WorkflowStep,
    index: number,
    opts?: { mini?: boolean }
  ) {
    const def = moduleMap.get(step.module_slug);
    const Icon = getModuleIcon(def?.icon);
    const isTrigger = def?.category === 'trigger';
    const isSelected = activeStepId === step.id;
    const runEntry = stepStatusMap[step.id];
    const runStatus = testing ? 'running' : runEntry?.status ?? null;
    const mini = Boolean(opts?.mini);
    const title =
      step.config?.webhook_name ||
      step.config?.trigger_name ||
      def?.name ||
      step.label;

    const ringClass =
      runStatus === 'success'
        ? 'border-[3px] border-emerald-500 ring-4 ring-emerald-500/25 shadow-lg shadow-emerald-500/20'
        : runStatus === 'failed'
          ? 'border-[3px] border-rose-500 ring-4 ring-rose-500/30 shadow-lg shadow-rose-500/25'
          : runStatus === 'running'
            ? 'border-[3px] border-indigo-500 ring-4 ring-indigo-500/25 animate-pulse'
            : isSelected
              ? 'border-[3px] border-indigo-500 ring-4 ring-indigo-500/25 shadow-xl shadow-indigo-500/20 scale-[1.03]'
              : runStatus === 'skipped'
                ? 'border-2 border-dashed border-amber-400/70'
                : 'border-2 border-slate-200 hover:border-indigo-400 dark:border-slate-700 dark:hover:border-indigo-500';

    const tileSize = mini
      ? 'h-16 w-16 rounded-[20px]'
      : 'h-[86px] w-[86px] sm:h-[96px] sm:w-[96px] rounded-[26px]';
    const iconSize = mini ? 'h-6 w-6' : 'h-8 w-8';
    const cardWidth = mini ? 'w-[84px]' : 'w-[112px] sm:w-[126px]';

    return (
      <div className={`group relative flex flex-col items-center ${cardWidth} shrink-0`}>
        <button
          type="button"
          onClick={() => selectStep(step.id)}
          className={`relative flex ${tileSize} items-center justify-center bg-white transition-all dark:bg-slate-900 ${ringClass} ${
            step.disabled ? 'opacity-50 grayscale' : ''
          }`}
          title={`Click to configure ${title}`}
        >
          <div
            className={`flex items-center justify-center text-white shadow-inner ${
              mini ? 'h-12 w-12 rounded-[14px]' : 'h-[66px] w-[66px] sm:h-[74px] sm:w-[74px] rounded-[20px]'
            }`}
            style={{ backgroundColor: def?.color || '#6366f1' }}
          >
            <Icon className={iconSize} />
          </div>

          <span className="absolute -left-2 -top-2 flex h-6 min-w-[24px] items-center justify-center rounded-full border-2 border-white bg-slate-900 px-1 text-[10px] font-bold text-white shadow dark:border-slate-950 dark:bg-slate-100 dark:text-slate-900">
            {index + 1}
          </span>

          {runStatus === 'success' && (
            <span className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white ring-2 ring-white dark:ring-slate-950">
              <CheckCircle2 className="h-3.5 w-3.5" />
            </span>
          )}
          {runStatus === 'failed' && (
            <span className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-rose-500 text-white ring-2 ring-white dark:ring-slate-950">
              <XCircle className="h-3.5 w-3.5" />
            </span>
          )}
          {runStatus === 'running' && (
            <span className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-white ring-2 ring-white dark:ring-slate-950">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            </span>
          )}
          {!runStatus && isTrigger && activeCaughtPayload && (
            <span className="absolute -right-2 -top-2 rounded-full bg-emerald-500 px-1.5 py-0.5 text-[9px] font-bold text-white ring-2 ring-white dark:ring-slate-950">
              {capturedCount > 0 ? capturedCount : 'OK'}
            </span>
          )}
          {step.branches && step.branches.length > 0 && !mini && (
            <span className="absolute -bottom-2 rounded-full border border-amber-400 bg-amber-500 px-2 py-0.5 text-[9px] font-bold text-white shadow-sm">
              {step.branches.length} routes
            </span>
          )}
        </button>

        <p className="mt-2.5 line-clamp-2 w-full text-center text-[11px] font-bold leading-tight text-slate-800 dark:text-slate-100">
          {title}
        </p>
        <p className="mt-0.5 truncate w-full text-center text-[10px] text-slate-400">
          {def?.app_name || def?.category || 'Module'}
        </p>
        {runEntry && !testing && (
          <span
            className={`mt-1 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${
              runEntry.status === 'success'
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                : runEntry.status === 'failed'
                  ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                  : 'bg-slate-500/15 text-slate-400'
            }`}
          >
            {runEntry.duration_ms}ms
          </span>
        )}
      </div>
    );
  }

  function renderField(step: WorkflowStep, field: ModuleFieldSchema, varGroups: VariableGroup[]) {
    const val = step.config?.[field.key] ?? '';
    const revealKey = `${step.id}-${field.key}`;
    const revealed = Boolean(revealMap[revealKey]);
    const refKey = `${step.id}::${field.key}`;
    const supportsDataPick = [
      'text',
      'textarea',
      'url',
      'variable_mapper',
      'key_value',
      'json',
      'number',
    ].includes(field.type);
    const isPickActive =
      activePickTarget?.stepId === step.id &&
      activePickTarget?.fieldKey === field.key &&
      !activePickTarget?.conditionRef;

    const triggerPick = () =>
      openPickDataForField(
        {
          stepId: step.id,
          fieldKey: field.key,
          fieldLabel: field.label,
          isVariableMapper: field.type === 'variable_mapper',
        },
        varGroups.length > 0
      );

    return (
      <div key={field.key} className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            {field.label} {field.required && <span className="text-rose-500">*</span>}
          </label>
          {supportsDataPick && varGroups.length > 0 && (
            <button
              type="button"
              data-pick-trigger="true"
              onClick={() => {
                if (isPickActive) {
                  setActivePickTarget(null);
                } else {
                  triggerPick();
                  fieldRefs.current[refKey]?.focus();
                }
              }}
              className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold transition ${
                isPickActive
                  ? 'border-indigo-500 bg-indigo-600 text-white'
                  : 'border-indigo-500/30 bg-indigo-500/10 text-indigo-600 hover:bg-indigo-500/20 dark:text-indigo-300'
              }`}
            >
              <Braces className="h-3 w-3" />
              {isPickActive ? 'Picking Data →' : 'Pick Data'}
            </button>
          )}
        </div>

        {field.type === 'select' ? (
          <CustomSelect
            value={val}
            onChange={(v) => updateStepConfig(step.id, field.key, v)}
            options={field.options ?? []}
            placeholder={field.placeholder || 'Choose an option...'}
            searchable={(field.options?.length ?? 0) > 4}
            compact
          />
        ) : field.type === 'multi_select' ? (
          <CustomMultiSelect
            values={(() => {
              try {
                return val ? (JSON.parse(val) as string[]) : [];
              } catch {
                return [];
              }
            })()}
            onChange={(arr) => updateStepConfig(step.id, field.key, JSON.stringify(arr))}
            options={field.options ?? []}
          />
        ) : field.type === 'toggle' ? (
          <button
            type="button"
            onClick={() => updateStepConfig(step.id, field.key, val === 'true' ? 'false' : 'true')}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
          >
            <span
              className={`h-4 w-7 rounded-full p-0.5 transition ${
                val === 'true' ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`block h-3 w-3 rounded-full bg-white transition-transform ${
                  val === 'true' ? 'translate-x-3' : 'translate-x-0'
                }`}
              />
            </span>
            <span>{val === 'true' ? 'Enabled' : 'Disabled'}</span>
          </button>
        ) : field.type === 'password_encrypted' ? (
          <div className="relative">
            <input
              type={revealed ? 'text' : 'password'}
              value={val}
              onChange={(e) => updateStepConfig(step.id, field.key, e.target.value)}
              placeholder={field.placeholder}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-3 pr-9 font-mono text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="button"
              onClick={() => setRevealMap((r) => ({ ...r, [revealKey]: !r[revealKey] }))}
              className="absolute right-2.5 top-2.5 text-slate-400"
            >
              {revealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
          </div>
        ) : field.type === 'textarea' || field.type === 'json' || field.type === 'key_value' ? (
          <textarea
            ref={(el) => {
              fieldRefs.current[refKey] = el;
            }}
            data-pick-input={supportsDataPick ? 'true' : undefined}
            rows={field.type === 'json' ? 3 : 2}
            value={val}
            onFocus={(e) => {
              saveCaret(refKey, e.currentTarget);
              triggerPick();
            }}
            onClick={(e) => {
              saveCaret(refKey, e.currentTarget);
              triggerPick();
            }}
            onKeyUp={(e) => saveCaret(refKey, e.currentTarget)}
            onSelect={(e) => saveCaret(refKey, e.currentTarget)}
            onChange={(e) => {
              saveCaret(refKey, e.currentTarget);
              updateStepConfig(step.id, field.key, e.target.value);
            }}
            placeholder={field.placeholder}
            className={`w-full rounded-xl border bg-slate-50 px-3 py-2 text-xs outline-none transition dark:bg-slate-950 ${
              isPickActive
                ? 'border-indigo-500 ring-2 ring-indigo-500/20'
                : 'border-slate-200 focus:border-indigo-500 dark:border-slate-700'
            } ${field.type === 'json' || field.type === 'key_value' ? 'font-mono' : ''}`}
          />
        ) : (
          <input
            ref={(el) => {
              fieldRefs.current[refKey] = el;
            }}
            data-pick-input={supportsDataPick ? 'true' : undefined}
            type="text"
            inputMode={field.type === 'number' ? 'decimal' : undefined}
            value={val}
            onFocus={(e) => {
              saveCaret(refKey, e.currentTarget);
              triggerPick();
            }}
            onClick={(e) => {
              saveCaret(refKey, e.currentTarget);
              triggerPick();
            }}
            onKeyUp={(e) => saveCaret(refKey, e.currentTarget)}
            onSelect={(e) => saveCaret(refKey, e.currentTarget)}
            onChange={(e) => {
              saveCaret(refKey, e.currentTarget);
              updateStepConfig(step.id, field.key, e.target.value);
            }}
            placeholder={field.placeholder}
            className={`w-full rounded-xl border bg-slate-50 px-3 py-2 text-xs outline-none transition dark:bg-slate-950 ${
              isPickActive
                ? 'border-indigo-500 ring-2 ring-indigo-500/20'
                : 'border-slate-200 focus:border-indigo-500 dark:border-slate-700'
            }`}
          />
        )}
        {field.description && (
          <p className="text-[10px] text-slate-400">{field.description}</p>
        )}
      </div>
    );
  }

  function renderActiveModuleWorkspace(entry: FoundStepEntry) {
    const { step, index, siblings, isRoot, parentStepId, parentLabel, branchLabel } = entry;
    const def = moduleMap.get(step.module_slug);
    const Icon = getModuleIcon(def?.icon);
    const isTrigger = def?.category === 'trigger';
    const isRouter = step.module_slug === 'flow_router' || step.module_slug === 'flow_switch';
    const isSplit = step.module_slug === 'flow_split_iterator';
    const varGroups = getVariableGroupsBefore(step.id);
    const modeMeta = captureMode ? CAPTURE_MODE_LABEL[captureMode] : null;
    const runEntry = stepStatusMap[step.id];
    const runStatus = testing ? 'running' : runEntry?.status ?? null;
    const outOpen = Boolean(showOutputForStep[step.id]);
    const showPickPanel =
      Boolean(activePickTarget) &&
      activePickTarget?.stepId === step.id &&
      varGroups.length > 0;
    const stepTitle =
      step.config?.webhook_name ||
      step.config?.trigger_name ||
      def?.name ||
      step.label;

    const cardBorder =
      runStatus === 'success'
        ? 'border-2 border-emerald-500 ring-2 ring-emerald-500/20'
        : runStatus === 'failed'
          ? 'border-2 border-rose-500 ring-2 ring-rose-500/25'
          : 'border-2 border-indigo-500/40';

    return (
      <div
        ref={editorSectionRef}
        className={`relative mt-2 ${showPickPanel ? 'pb-56 lg:pb-0' : ''}`}
      >
        <div className="flex flex-col items-stretch justify-center gap-4 lg:flex-row lg:items-start">
          {/* LEFT: Selected Module Settings Card */}
          <div
            className={`w-full rounded-3xl bg-white shadow-xl transition-all dark:bg-slate-900 ${cardBorder} ${
              showPickPanel ? 'lg:flex-1 lg:max-w-xl' : 'max-w-2xl'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <div
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-md"
                  style={{ backgroundColor: def?.color || '#6366f1' }}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {!isRoot && parentStepId && (
                      <button
                        type="button"
                        onClick={() => selectStep(parentStepId)}
                        className="inline-flex items-center gap-0.5 rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold text-amber-700 hover:bg-amber-500/25 dark:text-amber-300"
                      >
                        <ArrowLeft className="h-2.5 w-2.5" />
                        {parentLabel} / {branchLabel}
                      </button>
                    )}
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                      #{index + 1} · {def?.app_name || def?.category || 'Module'}
                    </span>
                    {varGroups.length > 0 && (
                      <span className="rounded-full bg-indigo-500/10 px-2 py-0.5 text-[9px] font-semibold text-indigo-600 dark:text-indigo-300">
                        Input click = Pick Data
                      </span>
                    )}
                  </div>
                  <p className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                    {stepTitle}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                {isRoot && !isTrigger && index > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => moveRootStep(index, -1)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                      title="Move Left"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveRootStep(index, 1)}
                      disabled={index === siblings.length - 1}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
                      title="Move Right"
                    >
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => toggleStepDisabled(step.id)}
                  className={`rounded-lg p-1.5 transition ${
                    step.disabled
                      ? 'bg-amber-500/15 text-amber-500'
                      : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                  title={step.disabled ? 'Enable Module' : 'Disable Module'}
                >
                  <Power className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => removeStep(step.id)}
                  className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                  title="Delete Module"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveStepId(null);
                    setActivePickTarget(null);
                  }}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                  title="Close Panel"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {runEntry && !testing && (
              <div
                className={`border-b px-4 py-2.5 text-xs ${
                  runEntry.status === 'failed'
                    ? 'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-200'
                    : runEntry.status === 'success'
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200'
                      : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">
                    {runEntry.status === 'failed'
                      ? `Error: ${runEntry.error || 'Module failed'}`
                      : runEntry.status === 'success'
                        ? `Executed successfully in ${runEntry.duration_ms}ms`
                        : 'Skipped'}
                  </span>
                  {runEntry.output && (
                    <button
                      type="button"
                      onClick={() =>
                        setShowOutputForStep((p) => ({ ...p, [step.id]: !outOpen }))
                      }
                      className="shrink-0 text-[11px] font-medium underline"
                    >
                      {outOpen ? 'Hide Output' : 'View Output'}
                    </button>
                  )}
                </div>
                {outOpen && runEntry.output && (
                  <pre className="mt-2 max-h-36 overflow-auto rounded-lg bg-slate-950 p-2.5 text-[10px] text-emerald-300">
                    {JSON.stringify(runEntry.output, null, 2)}
                  </pre>
                )}
              </div>
            )}

            <div className="space-y-3.5 p-4">
              {(def?.config_schema ?? [])
                .filter((f) => fieldVisible(f, step.config ?? {}))
                .map((f) => renderField(step, f, varGroups))}

              {(step.module_slug === 'webhook_trigger' ||
                step.module_slug === 'schedule_trigger') && (
                <div className="space-y-3 rounded-2xl border border-dashed border-indigo-400/50 bg-indigo-50/50 p-3 dark:bg-indigo-950/20">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                      Webhook Endpoint URL
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        listening
                          ? 'animate-pulse bg-amber-500/20 text-amber-600'
                          : isActive
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : 'bg-slate-500/15 text-slate-500'
                      }`}
                    >
                      {listening
                        ? 'Waiting for New Data...'
                        : isActive
                          ? '24/7 Live & Catching'
                          : 'Paused (Still Catching)'}
                    </span>
                  </div>

                  {webhookUrl ? (
                    <div className="flex gap-1.5">
                      <input
                        readOnly
                        value={webhookUrl}
                        className="flex-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-[11px] dark:border-slate-700 dark:bg-slate-950"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(webhookUrl);
                          setCopied(true);
                          setTimeout(() => setCopied(false), 1500);
                        }}
                        className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 text-[11px] font-medium text-white dark:bg-slate-100 dark:text-slate-900"
                      >
                        {copied ? (
                          <Check className="h-3 w-3 text-emerald-400" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        {copied ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-500">
                      Click <b>Save</b> or <b>Wait for New Data</b> to generate URL.
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        listening ? void cancelWaitingForNewData() : void startWaitingForNewData()
                      }
                      disabled={saving}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-semibold transition ${
                        listening
                          ? 'bg-amber-500 text-white'
                          : 'bg-indigo-600 text-white hover:bg-indigo-700'
                      }`}
                    >
                      <Radio className={`h-3 w-3 ${listening ? 'animate-pulse' : ''}`} />
                      {listening ? 'Cancel Waiting' : 'Wait for New Data'}
                    </button>
                    {activeCaughtPayload && (
                      <>
                        <button
                          type="button"
                          disabled={testing}
                          onClick={() => void runInlineTest(activeCaughtPayload)}
                          className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-500/20 disabled:opacity-50 dark:text-emerald-300"
                        >
                          <Play className="h-3 w-3" /> Run Existing Data
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void saveWorkflow({ clearCaughtData: true, silentRedirect: true })
                          }
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-2.5 py-1.5 text-[11px] text-slate-500 hover:text-rose-500 dark:border-slate-700"
                        >
                          <RotateCcw className="h-3 w-3" /> Clear
                        </button>
                      </>
                    )}
                  </div>

                  {activeCaughtPayload && (
                    <div className="space-y-2 rounded-xl border border-emerald-500/30 bg-white/80 p-2.5 dark:bg-slate-950/80">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400">
                            Caught Data
                          </span>
                          {modeMeta && (
                            <span
                              className={`rounded-full px-2 py-0.5 text-[9px] font-semibold ${modeMeta.cls}`}
                            >
                              {modeMeta.label}
                            </span>
                          )}
                          {lastReceivedAt && (
                            <span className="text-[10px] text-slate-400">
                              {formatShortTime(lastReceivedAt)}
                            </span>
                          )}
                        </div>
                        {captureDropdownOptions.length > 1 && (
                          <div className="w-full sm:w-56">
                            <CustomSelect
                              compact
                              value={selectedCaptureId}
                              onChange={setSelectedCaptureId}
                              options={captureDropdownOptions}
                            />
                          </div>
                        )}
                      </div>
                      {caughtFieldsPreview.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {caughtFieldsPreview.slice(0, 18).map((f) => {
                            const isC = copiedField === f.path;
                            return (
                              <button
                                key={f.path}
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText(`{{${f.path}}}`);
                                  setCopiedField(f.path);
                                  setTimeout(() => setCopiedField(null), 1200);
                                }}
                                className="inline-flex items-center gap-1 rounded-md border border-indigo-500/25 bg-indigo-500/10 px-2 py-0.5 font-mono text-[10px] text-indigo-700 dark:text-indigo-300"
                              >
                                <b>{isC ? 'Copied!' : f.path}</b>
                                {!isC && f.preview && (
                                  <span className="max-w-[110px] truncate text-slate-400">
                                    = {f.preview}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                      <pre className="max-h-36 overflow-auto rounded-lg bg-slate-950 p-2.5 text-[10px] text-emerald-300">
                        {JSON.stringify(activeCaughtPayload, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              )}

              {isRouter && (
                <div className="space-y-3 rounded-2xl border border-amber-400/40 bg-amber-50/40 p-3 dark:bg-amber-950/10">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-300">
                      <GitBranch className="h-3.5 w-3.5" /> Branches ({step.branches?.length ?? 0})
                    </span>
                    <button
                      type="button"
                      onClick={() => addBranch(step.id)}
                      className="inline-flex items-center gap-1 rounded-xl bg-amber-500 px-2.5 py-1 text-[11px] font-semibold text-white"
                    >
                      <Plus className="h-3 w-3" /> Add Route
                    </button>
                  </div>

                  <div className="space-y-3">
                    {(step.branches ?? []).map((br) => (
                      <div
                        key={br.id}
                        className="space-y-2.5 rounded-2xl border border-amber-300/60 bg-white p-3 dark:border-amber-800/50 dark:bg-slate-950/80"
                      >
                        <div className="flex items-center gap-1.5">
                          <input
                            value={br.label}
                            onChange={(e) =>
                              updateBranch(step.id, br.id, { label: e.target.value })
                            }
                            className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900"
                          />
                          <button
                            type="button"
                            onClick={() => deleteBranch(step.id, br.id)}
                            className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <CustomSelect
                          compact
                          value={br.mode}
                          onChange={(m) => {
                            const mode = m as RouterBranch['mode'];
                            updateBranch(step.id, br.id, {
                              mode,
                              conditions:
                                (mode === 'all' || mode === 'any') && br.conditions.length === 0
                                  ? [{ field: '{{file_type}}', operator: 'equals', value: 'video' }]
                                  : br.conditions,
                            });
                          }}
                          options={BRANCH_MODES}
                        />

                        {(br.mode === 'all' || br.mode === 'any') && (
                          <div className="space-y-1.5">
                            {br.conditions.map((cond: BranchCondition, cIdx: number) => {
                              const fRefKey = `${step.id}::${br.id}::${cIdx}::field`;
                              const vRefKey = `${step.id}::${br.id}::${cIdx}::value`;
                              const fTarget: ActivePickTarget = {
                                stepId: step.id,
                                fieldKey: fRefKey,
                                fieldLabel: `${br.label} · Rule #${cIdx + 1} Field`,
                                isVariableMapper: true,
                                conditionRef: { routerId: step.id, branchId: br.id, cIdx, part: 'field' },
                              };
                              const vTarget: ActivePickTarget = {
                                stepId: step.id,
                                fieldKey: vRefKey,
                                fieldLabel: `${br.label} · Rule #${cIdx + 1} Value`,
                                conditionRef: { routerId: step.id, branchId: br.id, cIdx, part: 'value' },
                              };
                              return (
                                <div
                                  key={cIdx}
                                  className="space-y-1.5 rounded-xl border border-slate-200 p-2 dark:border-slate-800"
                                >
                                  <input
                                    ref={(el) => {
                                      fieldRefs.current[fRefKey] = el;
                                    }}
                                    data-pick-input="true"
                                    value={cond.field}
                                    onFocus={(e) => {
                                      saveCaret(fRefKey, e.currentTarget);
                                      openPickDataForField(fTarget, varGroups.length > 0);
                                    }}
                                    onClick={(e) => {
                                      saveCaret(fRefKey, e.currentTarget);
                                      openPickDataForField(fTarget, varGroups.length > 0);
                                    }}
                                    onKeyUp={(e) => saveCaret(fRefKey, e.currentTarget)}
                                    onSelect={(e) => saveCaret(fRefKey, e.currentTarget)}
                                    onChange={(e) => {
                                      saveCaret(fRefKey, e.currentTarget);
                                      const n = [...br.conditions];
                                      n[cIdx] = { ...cond, field: e.target.value };
                                      updateBranch(step.id, br.id, { conditions: n });
                                    }}
                                    placeholder="{{file_type}} (click to Pick Data)"
                                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900"
                                  />
                                  <div className="flex flex-wrap gap-1.5">
                                    <CustomSelect
                                      compact
                                      searchable
                                      className="flex-1 min-w-[140px]"
                                      value={cond.operator}
                                      onChange={(op) => {
                                        const n = [...br.conditions];
                                        n[cIdx] = { ...cond, operator: op as ConditionOperator };
                                        updateBranch(step.id, br.id, { conditions: n });
                                      }}
                                      options={CONDITION_OPS}
                                    />
                                    {cond.operator !== 'exists' && cond.operator !== 'not_exists' && (
                                      <input
                                        ref={(el) => {
                                          fieldRefs.current[vRefKey] = el;
                                        }}
                                        data-pick-input="true"
                                        value={cond.value}
                                        onFocus={(e) => {
                                          saveCaret(vRefKey, e.currentTarget);
                                          openPickDataForField(vTarget, varGroups.length > 0);
                                        }}
                                        onClick={(e) => {
                                          saveCaret(vRefKey, e.currentTarget);
                                          openPickDataForField(vTarget, varGroups.length > 0);
                                        }}
                                        onKeyUp={(e) => saveCaret(vRefKey, e.currentTarget)}
                                        onSelect={(e) => saveCaret(vRefKey, e.currentTarget)}
                                        onChange={(e) => {
                                          saveCaret(vRefKey, e.currentTarget);
                                          const n = [...br.conditions];
                                          n[cIdx] = { ...cond, value: e.target.value };
                                          updateBranch(step.id, br.id, { conditions: n });
                                        }}
                                        placeholder="value"
                                        className="w-28 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900"
                                      />
                                    )}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateBranch(step.id, br.id, {
                                          conditions: br.conditions.filter((_, i) => i !== cIdx),
                                        })
                                      }
                                      className="rounded-lg px-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                            <button
                              type="button"
                              onClick={() =>
                                updateBranch(step.id, br.id, {
                                  conditions: [
                                    ...br.conditions,
                                    { field: '{{file_extension}}', operator: 'equals', value: '.mp4' },
                                  ],
                                })
                              }
                              className="text-[11px] font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                            >
                              + Add Filter Rule
                            </button>
                          </div>
                        )}

                        <div className="flex flex-wrap items-start gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                          {(br.steps ?? []).map((bStep, bIdx) => (
                            <Fragment key={bStep.id}>
                              {bIdx > 0 && (
                                <ArrowRight className="mt-7 h-4 w-4 shrink-0 text-amber-400" />
                              )}
                              {renderSquareNode(bStep, bIdx, { mini: true })}
                            </Fragment>
                          ))}
                          <button
                            type="button"
                            onClick={() =>
                              setPickerTarget({
                                kind: 'branch',
                                routerPath: step.id,
                                branchId: br.id,
                                insertIndex: br.steps?.length ?? 0,
                              })
                            }
                            className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-[20px] border-2 border-dashed border-amber-400 bg-amber-50/40 text-amber-600 transition hover:bg-amber-500 hover:text-white dark:bg-amber-950/20 dark:text-amber-300"
                            title={`Add module to ${br.label}`}
                          >
                            <Plus className="h-5 w-5" />
                            <span className="text-[9px] font-bold">Add</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {isSplit && (
                <div className="space-y-2.5 rounded-2xl border border-yellow-400/40 bg-yellow-50/40 p-3 dark:bg-yellow-950/10">
                  <p className="text-[11px] font-bold text-yellow-700 dark:text-yellow-300">
                    Loop Steps (runs for every {'{{item}}'})
                  </p>
                  <div className="flex flex-wrap items-start gap-2">
                    {(step.children ?? []).map((cStep, cIdx) => (
                      <Fragment key={cStep.id}>
                        {cIdx > 0 && (
                          <ArrowRight className="mt-7 h-4 w-4 shrink-0 text-yellow-500" />
                        )}
                        {renderSquareNode(cStep, cIdx, { mini: true })}
                      </Fragment>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        setPickerTarget({
                          kind: 'children',
                          stepId: step.id,
                          insertIndex: step.children?.length ?? 0,
                        })
                      }
                      className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-[20px] border-2 border-dashed border-yellow-500/70 text-yellow-700 transition hover:bg-yellow-500 hover:text-white dark:text-yellow-300"
                      title="Add step inside loop"
                    >
                      <Plus className="h-5 w-5" />
                      <span className="text-[9px] font-bold">Add</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {showPickPanel && activePickTarget && (
            <>
              <div className="hidden lg:block lg:w-[330px] xl:w-[360px] shrink-0 lg:sticky lg:top-4">
                <PickDataPanel
                  groups={varGroups}
                  targetModuleTitle={stepTitle}
                  targetFieldLabel={activePickTarget.fieldLabel}
                  onPick={insertTokenAtTarget}
                  onClose={() => setActivePickTarget(null)}
                  variant="side"
                />
              </div>

              <div className="fixed inset-x-3 bottom-3 z-[65] lg:hidden">
                <PickDataPanel
                  groups={varGroups}
                  targetModuleTitle={stepTitle}
                  targetFieldLabel={activePickTarget.fieldLabel}
                  onPick={insertTokenAtTarget}
                  onClose={() => setActivePickTarget(null)}
                  variant="floating"
                />
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-4 pb-16">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="min-w-[200px] flex-1">
          <label className="block text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Automation Name *
          </label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Video Auto-Post (FB + YouTube + Telegram)"
            className="w-full bg-transparent text-base font-bold outline-none placeholder:text-slate-400"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsActive((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ${
              isActive
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                : 'bg-slate-500/15 text-slate-500'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${isActive ? 'bg-emerald-500' : 'bg-slate-400'}`}
            />
            {isActive ? 'Live' : 'Paused'}
          </button>
          <button
            type="button"
            onClick={() => setShowAlertsPanel((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-medium ${
              showAlertsPanel || alertConfig.channel !== 'none'
                ? 'border-amber-500/50 bg-amber-500/10 text-amber-600'
                : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
            }`}
          >
            <BellRing className="h-3.5 w-3.5" /> Alerts
          </button>
          <button
            type="button"
            disabled={steps.length === 0 || testing}
            onClick={handleRunButtonClick}
            className="inline-flex items-center gap-1 rounded-xl border border-indigo-500/40 bg-indigo-500/10 px-2.5 py-1.5 text-xs font-semibold text-indigo-600 hover:bg-indigo-500/20 disabled:opacity-40 dark:text-indigo-300"
          >
            {testing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            {testing ? 'Running…' : 'Run / Test'}
          </button>
          {workflowId && (
            <>
              <button
                type="button"
                title="Clone"
                onClick={() => {
                  setCloneName(`${name} (Copy)`);
                  setShowCloneModal(true);
                }}
                className="rounded-xl border border-slate-200 p-1.5 text-slate-500 dark:border-slate-700"
              >
                <Files className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Delete"
                onClick={() => setShowDeleteModal(true)}
                className="rounded-xl border border-rose-200 p-1.5 text-rose-500 dark:border-rose-900/50"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => void saveWorkflow()}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" /> {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>

      {showInlineDataChoice && activeCaughtPayload && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-indigo-500/40 bg-indigo-50/70 p-3.5 dark:bg-indigo-950/30">
          <div className="text-xs">
            <p className="font-bold text-indigo-700 dark:text-indigo-300">
              Caught data available ({formatShortTime(lastReceivedAt) || 'latest'})
            </p>
            <p className="text-[11px] text-slate-500">
              Test results har rounded-square module ke upar Green / Red border ke saath dikhenge.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void runInlineTest(activeCaughtPayload)}
              className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <Play className="h-3 w-3" /> Run Existing Data
            </button>
            <button
              type="button"
              onClick={() => void startWaitingForNewData()}
              className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Radio className="h-3 w-3" /> Wait for New Data
            </button>
            <button
              type="button"
              onClick={() => {
                setShowInlineDataChoice(false);
                setShowInlineJsonEditor(true);
              }}
              className="rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs dark:border-slate-700"
            >
              Edit JSON
            </button>
            <button
              type="button"
              onClick={() => setShowInlineDataChoice(false)}
              className="p-1 text-slate-400"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {showInlineJsonEditor && (
        <div className="space-y-2.5 rounded-2xl border border-indigo-500/40 bg-white p-4 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold">Custom Test Payload JSON (Runs inline on canvas)</p>
            <button type="button" onClick={() => setShowInlineJsonEditor(false)}>
              <X className="h-4 w-4 text-slate-400" />
            </button>
          </div>
          <textarea
            rows={5}
            value={testJsonText}
            onChange={(e) => setTestJsonText(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-950 p-3 font-mono text-xs text-emerald-300 dark:border-slate-700"
          />
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => void startWaitingForNewData()}
              className="rounded-xl border border-indigo-400/50 px-3 py-1.5 text-xs text-indigo-600 dark:text-indigo-300"
            >
              Wait for New Webhook Data
            </button>
            <button
              type="button"
              disabled={testing}
              onClick={() => void runInlineTest(undefined, testJsonText)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white"
            >
              <Play className="h-3.5 w-3.5" /> Run Now
            </button>
          </div>
        </div>
      )}

      {pausedReason && !isActive && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs text-amber-700 dark:text-amber-300">
          <b>Paused:</b> {pausedReason}
        </div>
      )}

      {notice && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
            notice.kind === 'err'
              ? 'border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-300'
              : notice.kind === 'ok'
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-indigo-500/40 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
          }`}
        >
          {notice.text}
        </div>
      )}

      {showAlertsPanel && (
        <div className="space-y-3 rounded-2xl border border-amber-400/40 bg-white p-4 dark:border-amber-800/50 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-600">
              Failure Auto-Pause &amp; Alert Channel
            </h3>
            <button type="button" onClick={() => setShowAlertsPanel(false)}>
              <X className="h-4 w-4 text-slate-400" />
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium">Alert Channel</label>
              <CustomSelect
                compact
                value={alertConfig.channel}
                onChange={(v) =>
                  setAlertConfig((c) => ({ ...c, channel: v as AlertChannel }))
                }
                options={ALERT_CHANNELS}
              />
            </div>
            <div className="flex flex-col justify-center gap-2 pt-3">
              <button
                type="button"
                onClick={() =>
                  setAlertConfig((c) => ({
                    ...c,
                    auto_pause_on_failure: !c.auto_pause_on_failure,
                  }))
                }
                className="flex items-center gap-2 text-xs"
              >
                <span
                  className={`h-4 w-7 rounded-full p-0.5 ${
                    alertConfig.auto_pause_on_failure
                      ? 'bg-rose-500'
                      : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`block h-3 w-3 rounded-full bg-white transition-transform ${
                      alertConfig.auto_pause_on_failure ? 'translate-x-3' : 'translate-x-0'
                    }`}
                  />
                </span>
                Auto-Pause on Failure
              </button>
              <button
                type="button"
                onClick={() =>
                  setAlertConfig((c) => ({
                    ...c,
                    use_account_defaults: !c.use_account_defaults,
                  }))
                }
                className="flex items-center gap-2 text-xs text-slate-500"
              >
                <span
                  className={`h-4 w-7 rounded-full p-0.5 ${
                    alertConfig.use_account_defaults
                      ? 'bg-indigo-600'
                      : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`block h-3 w-3 rounded-full bg-white transition-transform ${
                      alertConfig.use_account_defaults ? 'translate-x-3' : 'translate-x-0'
                    }`}
                  />
                </span>
                Use defaults from Alerts menu (/alerts)
              </button>
            </div>
          </div>
        </div>
      )}

      {steps.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-slate-300 bg-white/70 px-6 py-16 text-center dark:border-slate-700 dark:bg-slate-900/50">
          <button
            type="button"
            onClick={() => setPickerTarget({ kind: 'root', insertIndex: 0 })}
            className="flex h-20 w-20 items-center justify-center rounded-[26px] bg-indigo-600 text-white shadow-xl transition hover:scale-105 hover:bg-indigo-700"
          >
            <Plus className="h-8 w-8" />
          </button>
          <h2 className="mt-4 text-sm font-bold">Create Automation From Blank Canvas</h2>
          <p className="mt-1 max-w-sm text-xs text-slate-500">
            Upar <b>Automation Name</b> likhein aur <b>+</b> dabakar pehla rounded-square module select karein (Webhooks, Telegram, YouTube, Facebook, Router, etc.).
          </p>
          <button
            type="button"
            onClick={() => setPickerTarget({ kind: 'root', insertIndex: 0 })}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" /> Select First Module
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Rounded-Square Visual Flow Canvas */}
          <div className="rounded-3xl border border-slate-200 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] p-5 [background-size:20px_20px] dark:border-slate-800 dark:bg-[radial-gradient(#334155_1px,transparent_1px)] sm:p-7">
            <p className="mb-4 text-center text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Kisi bhi rounded-square module par click karein → neeche settings open hongi aur input box par click karte hi <b>Pick Data</b> bagal mein pop-up hoga.
            </p>
            <div className="flex flex-wrap items-start justify-center gap-x-1 gap-y-6">
              {steps.map((step, idx) => (
                <Fragment key={step.id}>
                  {idx > 0 && (
                    <div className="flex h-[86px] sm:h-[96px] items-center">
                      <div className="h-0.5 w-3 bg-slate-300 dark:bg-slate-600 sm:w-4" />
                      <button
                        type="button"
                        onClick={() => setPickerTarget({ kind: 'root', insertIndex: idx })}
                        title="Insert module here"
                        className="flex h-6 w-6 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-400 shadow-sm transition hover:scale-110 hover:border-indigo-500 hover:bg-indigo-600 hover:text-white dark:border-slate-600 dark:bg-slate-900"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                      <div className="h-0.5 w-2 bg-slate-300 dark:bg-slate-600 sm:w-3" />
                      <ArrowRight className="-ml-1.5 h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
                    </div>
                  )}

                  <div className="flex flex-col items-center">
                    {renderSquareNode(step, idx)}
                    {step.branches && step.branches.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap items-start justify-center gap-2 rounded-2xl border border-dashed border-amber-400/70 bg-white/90 p-2.5 shadow-sm dark:bg-slate-900/90">
                        {step.branches.map((br) => (
                          <div
                            key={br.id}
                            className="flex flex-col items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50/50 p-2 dark:border-amber-900/60 dark:bg-amber-950/20"
                          >
                            <span className="max-w-[96px] truncate text-[9px] font-bold uppercase text-amber-700 dark:text-amber-300">
                              {br.label}
                            </span>
                            <div className="flex items-start gap-1.5">
                              {(br.steps ?? []).map((bStep, bIdx) => (
                                <Fragment key={bStep.id}>
                                  {bIdx > 0 && (
                                    <ArrowRight className="mt-6 h-3 w-3 shrink-0 text-amber-400" />
                                  )}
                                  {renderSquareNode(bStep, bIdx, { mini: true })}
                                </Fragment>
                              ))}
                              <button
                                type="button"
                                onClick={() =>
                                  setPickerTarget({
                                    kind: 'branch',
                                    routerPath: step.id,
                                    branchId: br.id,
                                    insertIndex: br.steps?.length ?? 0,
                                  })
                                }
                                className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-[20px] border-2 border-dashed border-amber-400/80 text-amber-600 transition hover:bg-amber-500 hover:text-white dark:text-amber-300"
                                title={`Add module to ${br.label}`}
                              >
                                <Plus className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </Fragment>
              ))}

              <div className="flex h-[86px] sm:h-[96px] items-center">
                <div className="h-0.5 w-3 bg-slate-300 dark:bg-slate-600 sm:w-5" />
                <ArrowRight className="-ml-1.5 h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
              </div>
              <div className="flex w-[112px] shrink-0 flex-col items-center sm:w-[126px]">
                <button
                  type="button"
                  onClick={() => setPickerTarget({ kind: 'root', insertIndex: steps.length })}
                  className="flex h-[86px] w-[86px] flex-col items-center justify-center rounded-[26px] border-2 border-dashed border-indigo-400 bg-white/80 text-indigo-600 shadow-sm transition hover:scale-105 hover:bg-indigo-600 hover:text-white dark:bg-slate-900/80 dark:text-indigo-300 sm:h-[96px] sm:w-[96px]"
                >
                  <Plus className="h-7 w-7" />
                </button>
                <p className="mt-2.5 text-center text-[11px] font-bold text-indigo-600 dark:text-indigo-300">
                  Add Module
                </p>
              </div>
            </div>
          </div>

          {activeEntry && renderActiveModuleWorkspace(activeEntry)}
        </div>
      )}

      {pickerTarget && (
        <ModulePickerModal
          modules={modules}
          usageCounts={usageCounts}
          preferTriggersFirst={
            pickerTarget.kind === 'root' && pickerTarget.insertIndex === 0
          }
          title={
            pickerTarget.kind === 'root' && pickerTarget.insertIndex === 0
              ? 'Select First App / Trigger'
              : 'Add Module (All Apps Reusable)'
          }
          onSelect={handleSelectModule}
          onClose={() => setPickerTarget(null)}
        />
      )}

      {showCloneModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
            <h3 className="text-sm font-bold">Clone Automation</h3>
            <input
              value={cloneName}
              onChange={(e) => setCloneName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowCloneModal(false)}
                className="rounded-xl border px-3 py-1.5 text-xs dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={() => void handleClone()}
                className="rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white"
              >
                Clone
              </button>
            </div>
          </div>
        </div>
      )}

      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
            <h3 className="text-sm font-bold text-rose-500">Delete Automation?</h3>
            <p className="text-xs text-slate-500">
              <b>{name}</b> permanently delete ho jayega.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowDeleteModal(false)}
                className="rounded-xl border px-3 py-1.5 text-xs dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={() => void handleDelete()}
                className="rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
