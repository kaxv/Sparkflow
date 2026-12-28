'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowDown,
  ArrowUp,
  BellRing,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Files,
  GitBranch,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Save,
  Trash2,
  X,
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
import { VariablePickerPopover, type VariableGroup } from './VariablePickerPopover';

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
  { label: 'Use Account Default / None', value: 'none', description: 'Follow /settings default or silent' },
  { label: 'Telegram Alert Only', value: 'telegram', description: 'Send failure message to Telegram' },
  { label: 'Email Alert Only', value: 'email', description: 'Send failure email via Resend/Brevo' },
  { label: 'Both (Telegram + Email)', value: 'both', description: 'Alert on Telegram and Email together' },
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
    if (field.default_value !== undefined) {
      config[field.key] = field.default_value;
    }
  }
  const step: WorkflowStep = {
    id: uid('step'),
    module_slug: mod.slug,
    label: mod.name,
    config,
  };
  if (mod.slug === 'flow_router' || mod.slug === 'flow_switch') {
    step.branches = [
      { id: uid('br'), label: 'Route 1', mode: 'always', conditions: [], steps: [] },
      { id: uid('br'), label: 'Route 2', mode: 'always', conditions: [], steps: [] },
    ];
  }
  if (mod.slug === 'flow_split_iterator') {
    step.children = [];
  }
  return step;
}

type PickerTarget =
  | { kind: 'root'; insertIndex: number; onlyTriggers?: boolean }
  | { kind: 'branch'; routerPath: string; branchId: string; insertIndex: number }
  | { kind: 'children'; stepId: string; insertIndex: number };

function updateStepInTree(
  steps: WorkflowStep[],
  targetId: string,
  updater: (step: WorkflowStep) => WorkflowStep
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
      next = {
        ...next,
        children: updateStepInTree(next.children, targetId, updater),
      };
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

function fieldVisible(field: ModuleFieldSchema, config: Record<string, string>): boolean {
  if (!field.show_if) return true;
  const current = config[field.show_if.key] ?? '';
  if (Array.isArray(field.show_if.equals)) {
    return field.show_if.equals.includes(current);
  }
  return current === field.show_if.equals;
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
  const [pausedReason, setPausedReason] = useState<string | null>(
    initialWorkflow?.paused_reason ?? null
  );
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

  // Tracks already-seen timestamp so initial mount doesn't spam a toast, while NEW live catches notify immediately
  const lastSeenTsRef = useRef<string | null>(initialWorkflow?.last_test_received_at ?? null);
  const wasListeningRef = useRef<boolean>(initialWorkflow?.is_listening_test ?? false);

  const [pickerTarget, setPickerTarget] = useState<PickerTarget | null>(null);
  const [expandedMap, setExpandedMap] = useState<Record<string, boolean>>({});
  const [revealMap, setRevealMap] = useState<Record<string, boolean>>({});

  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'info' | 'ok' | 'err'; text: string } | null>(null);

  // Smart choice prompt: "Run Existing Data" vs "Wait for New Data"
  const [showDataChoiceModal, setShowDataChoiceModal] = useState(false);

  // Live Test Runner Modal
  const [showTestModal, setShowTestModal] = useState(false);
  const [testJsonText, setTestJsonText] = useState(
    JSON.stringify(
      initialWorkflow?.last_test_payload ?? {
        title: 'Demo Test Post',
        description: 'Sent from Sparkflow Live Tester',
        video_url: 'https://example.com/sample.mp4',
      },
      null,
      2
    )
  );
  const [testing, setTesting] = useState(false);
  const [testTrace, setTestTrace] = useState<StepTraceEntry[] | null>(null);
  const [testSummary, setTestSummary] = useState<string | null>(null);

  // Clone / Delete modals
  const [showCloneModal, setShowCloneModal] = useState(false);
  const [cloneName, setCloneName] = useState('');
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  // ALWAYS-ON Firestore listener (catches 24/7 Live, Paused, AND Test-Listen webhook data in real time!)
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

            if (typeof data.is_listening_test === 'boolean') {
              setListening(data.is_listening_test);
            }
            if (typeof data.captured_count === 'number') {
              setCapturedCount(data.captured_count);
            }
            if (Array.isArray(data.recent_webhook_payloads)) {
              setRecentCaptures(data.recent_webhook_payloads);
            }
            if (data.last_step_outputs && typeof data.last_step_outputs === 'object') {
              setStepOutputs(data.last_step_outputs);
            }

            if (data.last_test_payload) {
              const incomingTs = data.last_test_received_at ?? null;
              const isNewArrival = Boolean(incomingTs && incomingTs !== lastSeenTsRef.current);

              setTestPayload(data.last_test_payload);
              setLastReceivedAt(incomingTs);
              setCaptureMode(data.last_capture_mode ?? null);

              if (isNewArrival) {
                lastSeenTsRef.current = incomingTs;
                setSelectedCaptureId('latest');
                setTestJsonText(JSON.stringify(data.last_test_payload, null, 2));
                const modeText =
                  data.last_capture_mode === 'test_listen'
                    ? 'Naya test webhook data catch hua!'
                    : data.last_capture_mode === 'paused'
                      ? 'Paused mode mein webhook data catch hua!'
                      : 'Naya 24/7 live webhook data catch hua!';
                setNotice({
                  kind: 'ok',
                  text: `${modeText} Neeche preview dekhein ya agle module mein "Pick Data" dabakar map karein.`,
                });
                if (wasListeningRef.current && data.is_listening_test === false) {
                  setListening(false);
                }
              }
            } else if (data.last_test_payload === null && data.captured_count === 0) {
              setTestPayload(null);
              setLastReceivedAt(null);
              setCaptureMode(null);
              lastSeenTsRef.current = null;
            }

            wasListeningRef.current = Boolean(data.is_listening_test);
          },
          () => {
            // Silently ignore if Firestore client rules/offline temporarily block listener
          }
        );
      } catch {
        // Ignore browser lazy-load errors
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
      const match = recentCaptures.find((r) => r.id === selectedCaptureId);
      if (match) return match.payload;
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

  function getVariableGroupsBefore(targetStepId: string, rootAncestorList: WorkflowStep[] = steps): VariableGroup[] {
    const groups: VariableGroup[] = [];
    let found = false;

    const visit = (list: WorkflowStep[]) => {
      for (const s of list) {
        if (s.id === targetStepId) {
          found = true;
          return;
        }
        const def = moduleMap.get(s.module_slug);
        const isTriggerNode =
          s.module_slug === 'webhook_trigger' ||
          s.module_slug === 'schedule_trigger' ||
          s.module_slug === 'manual_trigger';
        const liveOut = stepOutputs[s.id] || (isTriggerNode ? activeCaughtPayload : null);
        const itemMap = new Map<string, { token: string; label: string; preview?: string; type?: string }>();

        if (liveOut) {
          const flattened = flattenPayloadKeys(liveOut);
          // Show real caught user fields first, metadata fields after
          const primary = flattened.filter((fk) => !META_KEYS.has(fk.path.split('.')[0]));
          const meta = flattened.filter((fk) => META_KEYS.has(fk.path.split('.')[0]));
          for (const fk of [...primary, ...meta]) {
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
            const insideBranch = JSON.stringify(br.steps ?? []).includes(`"${targetStepId}"`);
            if (insideBranch) {
              visit(br.steps ?? []);
              if (found) return;
            }
          }
        }
        if (s.children) {
          const insideChildren = JSON.stringify(s.children).includes(`"${targetStepId}"`);
          if (insideChildren) {
            groups.push({
              stepId: `${s.id}_item`,
              title: `${s.label} (Current Loop Item)`,
              icon: 'Layers',
              color: '#ca8a04',
              items: [
                { token: '{{item}}', label: 'item', preview: 'Current array item', type: 'any' },
                { token: '{{item_index}}', label: 'item_index', preview: '0, 1, 2...', type: 'number' },
              ],
            });
            visit(s.children);
            if (found) return;
          }
        }
      }
    };

    visit(rootAncestorList);
    return groups;
  }

  function handleSelectModule(mod: ModuleDefinition) {
    if (!pickerTarget) return;
    const newStep = createStepFromModule(mod);
    setExpandedMap((prev) => ({ ...prev, [newStep.id]: true }));

    if (pickerTarget.kind === 'root') {
      setSteps((prev) => {
        const copy = [...prev];
        copy.splice(pickerTarget.insertIndex, 0, newStep);
        return copy;
      });
    } else if (pickerTarget.kind === 'branch') {
      setSteps((prev) =>
        insertIntoBranch(prev, pickerTarget.routerPath, pickerTarget.branchId, pickerTarget.insertIndex, newStep)
      );
    } else if (pickerTarget.kind === 'children') {
      setSteps((prev) => insertIntoChildren(prev, pickerTarget.stepId, pickerTarget.insertIndex, newStep));
    }

    setPickerTarget(null);
  }

  function updateStepConfig(stepId: string, key: string, value: string) {
    setSteps((prev) =>
      updateStepInTree(prev, stepId, (s) => ({ ...s, config: { ...s.config, [key]: value } }))
    );
  }

  function moveRootStep(index: number, dir: -1 | 1) {
    const nextIdx = index + dir;
    if (nextIdx < 0 || nextIdx >= steps.length) return;
    setSteps((prev) => {
      const copy = [...prev];
      [copy[index], copy[nextIdx]] = [copy[nextIdx], copy[index]];
      return copy;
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
        branches: (s.branches ?? []).map((b) => (b.id === branchId ? { ...b, ...patch } : b)),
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

  async function saveWorkflow(opts?: {
    enableListening?: boolean;
    clearCaughtData?: boolean;
    overrideActive?: boolean;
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
      is_active: opts?.overrideActive ?? isActive,
      steps,
      alert_config: alertConfig,
      ...(typeof opts?.enableListening === 'boolean' ? { is_listening_test: opts.enableListening } : {}),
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
        ? 'Naye webhook data ka wait chal raha hai (purana caught data safe hai)...'
        : opts?.clearCaughtData
          ? 'Caught webhook data clear ho gaya.'
          : 'Automation saved & secrets encrypted!',
    });

    if (!initialWorkflow && !opts?.silentRedirect && data.id) {
      router.replace(`/workflows/${data.id}`);
    }
    return data;
  }

  async function startWaitingForNewData() {
    setShowDataChoiceModal(false);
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

  function handleSmartTestClick() {
    if (activeCaughtPayload) {
      setTestJsonText(JSON.stringify(activeCaughtPayload, null, 2));
      setTestTrace(null);
      setTestSummary(null);
      setShowDataChoiceModal(true);
    } else {
      setTestTrace(null);
      setTestSummary(null);
      setShowTestModal(true);
    }
  }

  function handleWebhookListenButtonClick() {
    if (listening) {
      void cancelWaitingForNewData();
      return;
    }
    if (activeCaughtPayload) {
      setTestJsonText(JSON.stringify(activeCaughtPayload, null, 2));
      setShowDataChoiceModal(true);
    } else {
      void startWaitingForNewData();
    }
  }

  async function runExistingDataNow(useDirectPayload?: Record<string, unknown>) {
    setShowDataChoiceModal(false);
    const chosen = useDirectPayload ?? activeCaughtPayload;
    if (chosen) {
      setTestJsonText(JSON.stringify(chosen, null, 2));
    }
    setShowTestModal(true);
    await runLiveTest(chosen ? JSON.stringify(chosen, null, 2) : testJsonText);
  }

  async function runLiveTest(overrideJsonText?: string) {
    const saved = await saveWorkflow({ silentRedirect: true });
    if (!saved) return;
    let payload: Record<string, unknown> = {};
    try {
      payload = JSON.parse((overrideJsonText ?? testJsonText) || '{}') as Record<string, unknown>;
    } catch {
      setTestSummary('Invalid JSON syntax in Test Payload box.');
      return;
    }

    setTesting(true);
    setTestTrace(null);
    setTestSummary(null);
    const res = await fetch(`/api/workflows/${saved.id}/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ payload }),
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
    setTestTrace(data.trace ?? []);
    if (data.stepOutputs) setStepOutputs(data.stepOutputs);
    setTestSummary(
      res.ok
        ? `Live Test Passed (${data.durationMs ?? 0} ms)! Sabhi module outputs "Pick Data" mein load ho chuke hain.`
        : `Failed at ${data.failedStepLabel || 'module'}: ${data.errorMessage || 'Error'}`
    );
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

  function renderField(step: WorkflowStep, field: ModuleFieldSchema, varGroups: VariableGroup[]) {
    const val = step.config?.[field.key] ?? '';
    const revealKey = `${step.id}-${field.key}`;
    const revealed = Boolean(revealMap[revealKey]);
    const supportsDataPick = [
      'text',
      'textarea',
      'url',
      'variable_mapper',
      'key_value',
      'json',
      'number',
    ].includes(field.type);

    return (
      <div key={field.key} className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <label className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
            {field.label} {field.required && <span className="text-rose-500">*</span>}
          </label>
          {supportsDataPick && varGroups.length > 0 && (
            <VariablePickerPopover
              groups={varGroups}
              onPick={(token) =>
                updateStepConfig(
                  step.id,
                  field.key,
                  field.type === 'variable_mapper' && !val.includes('{{') && val.length === 0
                    ? token
                    : `${val}${token}`
                )
              }
            />
          )}
        </div>

        {field.type === 'select' ? (
          <CustomSelect
            value={val}
            onChange={(v) => updateStepConfig(step.id, field.key, v)}
            options={field.options ?? []}
            placeholder={field.placeholder || 'Choose an option...'}
            searchable={(field.options?.length ?? 0) > 5}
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
            placeholder={field.placeholder || 'Choose options...'}
          />
        ) : field.type === 'toggle' ? (
          <button
            type="button"
            onClick={() => updateStepConfig(step.id, field.key, val === 'true' ? 'false' : 'true')}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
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
              className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-3 pr-9 py-1.5 text-xs font-mono outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="button"
              onClick={() => setRevealMap((r) => ({ ...r, [revealKey]: !r[revealKey] }))}
              className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
            >
              {revealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
          </div>
        ) : field.type === 'textarea' || field.type === 'json' || field.type === 'key_value' ? (
          <textarea
            rows={field.type === 'json' ? 3 : 2}
            value={val}
            onChange={(e) => updateStepConfig(step.id, field.key, e.target.value)}
            placeholder={field.placeholder}
            className={`w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 ${
              field.type === 'json' || field.type === 'key_value' ? 'font-mono' : ''
            }`}
          />
        ) : (
          <input
            type={field.type === 'number' ? 'number' : 'text'}
            value={val}
            onChange={(e) => updateStepConfig(step.id, field.key, e.target.value)}
            placeholder={field.placeholder}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
          />
        )}

        {field.description && <p className="text-[10px] text-slate-400">{field.description}</p>}
      </div>
    );
  }

  function renderStepNode(
    step: WorkflowStep,
    index: number,
    siblings: WorkflowStep[],
    contextOpts: { isRoot: boolean; branchInfo?: { routerId: string; branchId: string }; parentSplitId?: string }
  ) {
    const def = moduleMap.get(step.module_slug);
    const Icon = getModuleIcon(def?.icon);
    const isExpanded = expandedMap[step.id] ?? true;
    const isTrigger = def?.category === 'trigger';
    const isRouter = step.module_slug === 'flow_router' || step.module_slug === 'flow_switch';
    const isSplit = step.module_slug === 'flow_split_iterator';
    const varGroups = getVariableGroupsBefore(step.id);
    const modeMeta = captureMode ? CAPTURE_MODE_LABEL[captureMode] : null;

    return (
      <div key={step.id} className="w-full">
        <div
          className={`rounded-xl border bg-white shadow-sm transition dark:bg-slate-900 ${
            step.disabled
              ? 'border-dashed border-slate-300 opacity-60 dark:border-slate-700'
              : 'border-slate-200 dark:border-slate-800'
          }`}
        >
          {/* Compact Card Header */}
          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
            <button
              type="button"
              onClick={() => setExpandedMap((prev) => ({ ...prev, [step.id]: !isExpanded }))}
              className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
            >
              <div
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-white shadow-sm"
                style={{ backgroundColor: def?.color || '#6366f1' }}
              >
                <Icon className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    Step {index + 1} · {def?.category || 'module'}
                  </p>
                  {isTrigger && activeCaughtPayload && (
                    <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-600 dark:text-emerald-400">
                      {capturedCount > 0 ? `${capturedCount} caught` : 'Data Ready'}
                    </span>
                  )}
                </div>
                <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                  {step.config?.webhook_name || step.config?.trigger_name || def?.name || step.label}
                </p>
              </div>
              {isExpanded ? (
                <ChevronDown className="ml-1 h-3.5 w-3.5 shrink-0 text-slate-400" />
              ) : (
                <ChevronRight className="ml-1 h-3.5 w-3.5 shrink-0 text-slate-400" />
              )}
            </button>

            <div className="flex items-center gap-0.5">
              {contextOpts.isRoot && !isTrigger && index > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => moveRootStep(index, -1)}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
                    title="Move Up"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveRootStep(index, 1)}
                    disabled={index === siblings.length - 1}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
                    title="Move Down"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setSteps((prev) => removeStepInTree(prev, step.id))}
                className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                title="Remove Module"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Module Body & Dynamic Value Boxes */}
          {isExpanded && (
            <div className="space-y-3 border-t border-slate-100 p-3.5 dark:border-slate-800">
              {(def?.config_schema ?? [])
                .filter((field) => fieldVisible(field, step.config ?? {}))
                .map((field) => renderField(step, field, varGroups))}

              {/* Webhook Endpoint + 24/7 Live Caught Data Inspector */}
              {(step.module_slug === 'webhook_trigger' || step.module_slug === 'schedule_trigger') && (
                <div className="space-y-3 rounded-lg border border-dashed border-indigo-400/50 bg-indigo-50/50 p-3 dark:bg-indigo-950/20">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                      Unique Webhook Endpoint URL
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                        listening
                          ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300 animate-pulse'
                          : isActive
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : 'bg-slate-500/15 text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {listening
                        ? 'Waiting for New Data...'
                        : isActive
                          ? '24/7 Live & Catching'
                          : 'Paused (Still Catching Data)'}
                    </span>
                  </div>

                  {webhookUrl ? (
                    <div className="flex gap-1.5">
                      <input
                        readOnly
                        value={webhookUrl}
                        className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-mono dark:border-slate-700 dark:bg-slate-950"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(webhookUrl);
                          setCopied(true);
                          setTimeout(() => setCopied(false), 1500);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-white dark:bg-slate-100 dark:text-slate-900"
                      >
                        {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                        {copied ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-500">
                      <b>Listen for Test Data</b> ya <b>Save</b> dabate hi unique Webhook URL generate ho jayega.
                    </p>
                  )}

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleWebhookListenButtonClick}
                      disabled={saving}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold transition ${
                        listening
                          ? 'bg-amber-500 text-white hover:bg-amber-600'
                          : 'bg-indigo-600 text-white hover:bg-indigo-700'
                      }`}
                    >
                      <Radio className={`h-3 w-3 ${listening ? 'animate-pulse' : ''}`} />
                      {listening
                        ? 'Cancel Waiting'
                        : activeCaughtPayload
                          ? 'Test / Re-listen Webhook'
                          : 'Listen for Test Data'}
                    </button>

                    {activeCaughtPayload && (
                      <>
                        <button
                          type="button"
                          onClick={() => void runExistingDataNow(activeCaughtPayload)}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
                        >
                          <Play className="h-3 w-3" />
                          Run Existing Data
                        </button>
                        <button
                          type="button"
                          onClick={() => void saveWorkflow({ clearCaughtData: true, silentRedirect: true })}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-[11px] text-slate-500 hover:text-rose-500 dark:border-slate-700"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Clear
                        </button>
                      </>
                    )}
                  </div>

                  {/* Caught Data Display & History Switcher */}
                  {activeCaughtPayload ? (
                    <div className="space-y-2 rounded-lg border border-emerald-500/30 bg-white/80 p-2.5 dark:bg-slate-950/80">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-wide text-emerald-600 dark:text-emerald-400">
                            Caught Webhook Data
                          </span>
                          {modeMeta && (
                            <span className={`rounded-full px-2 py-0.5 text-[9px] font-semibold ${modeMeta.cls}`}>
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
                          <div className="w-52">
                            <CustomSelect
                              compact
                              value={selectedCaptureId}
                              onChange={setSelectedCaptureId}
                              options={captureDropdownOptions}
                              placeholder="Select caught payload"
                            />
                          </div>
                        )}
                      </div>

                      {/* Caught Fields Pills (1-click copy {{field}} — no coding!) */}
                      {caughtFieldsPreview.length > 0 && (
                        <div className="space-y-1">
                          <p className="text-[10px] text-slate-500">
                            Agle module mein seedha <b>Pick Data</b> dabayein, ya kisi pill par click karke variable copy karein:
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {caughtFieldsPreview.slice(0, 18).map((f) => {
                              const tok = `{{${f.path}}}`;
                              const isCopied = copiedField === f.path;
                              return (
                                <button
                                  key={f.path}
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard.writeText(tok);
                                    setCopiedField(f.path);
                                    setTimeout(() => setCopiedField(null), 1200);
                                  }}
                                  title={`${f.path}: ${f.preview}`}
                                  className="inline-flex max-w-full items-center gap-1 rounded-md border border-indigo-500/25 bg-indigo-500/10 px-2 py-0.5 text-[10px] font-mono text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300"
                                >
                                  <span className="font-semibold">{isCopied ? 'Copied!' : f.path}</span>
                                  {!isCopied && f.preview && (
                                    <span className="max-w-[120px] truncate text-slate-400">
                                      = {f.preview}
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <pre className="max-h-40 overflow-auto rounded-lg bg-slate-950 p-2.5 text-[10px] text-emerald-300">
                        {JSON.stringify(activeCaughtPayload, null, 2)}
                      </pre>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-500">
                      Abhi koi request catch nahi hui hai. Upar wala Webhook URL copy karke request bhejein — data yahan real-time mein automatically show ho jayega (chahe workflow Live ho ya Paused).
                    </p>
                  )}
                </div>
              )}

              {/* ROUTER / SWITCH MULTI-BRANCH EDITOR */}
              {isRouter && (
                <div className="space-y-3 rounded-xl border border-amber-400/40 bg-amber-50/40 p-3 dark:bg-amber-950/10">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                      <GitBranch className="h-3.5 w-3.5" />
                      Branches ({step.branches?.length ?? 0})
                    </span>
                    <button
                      type="button"
                      onClick={() => addBranch(step.id)}
                      className="inline-flex items-center gap-1 rounded-md bg-amber-500 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-600"
                    >
                      <Plus className="h-3 w-3" />
                      Add Route
                    </button>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    {(step.branches ?? []).map((br) => (
                      <div
                        key={br.id}
                        className="space-y-2.5 rounded-lg border border-amber-300/60 bg-white p-3 dark:border-amber-800/50 dark:bg-slate-950/80"
                      >
                        <div className="flex items-center gap-1.5">
                          <input
                            value={br.label}
                            onChange={(e) => updateBranch(step.id, br.id, { label: e.target.value })}
                            className="flex-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
                          />
                          <button
                            type="button"
                            onClick={() => deleteBranch(step.id, br.id)}
                            className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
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
                            {br.conditions.map((cond: BranchCondition, cIdx: number) => (
                              <div key={cIdx} className="space-y-1 rounded border border-slate-200 p-2 dark:border-slate-800">
                                <div className="flex items-center justify-between gap-1">
                                  <input
                                    value={cond.field}
                                    onChange={(e) => {
                                      const next = [...br.conditions];
                                      next[cIdx] = { ...cond, field: e.target.value };
                                      updateBranch(step.id, br.id, { conditions: next });
                                    }}
                                    placeholder="{{file_type}}"
                                    className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-mono dark:border-slate-700 dark:bg-slate-900"
                                  />
                                  <VariablePickerPopover
                                    groups={varGroups}
                                    onPick={(tok) => {
                                      const next = [...br.conditions];
                                      next[cIdx] = { ...cond, field: tok };
                                      updateBranch(step.id, br.id, { conditions: next });
                                    }}
                                  />
                                </div>
                                <div className="flex gap-1">
                                  <CustomSelect
                                    compact
                                    className="flex-1"
                                    value={cond.operator}
                                    onChange={(op) => {
                                      const next = [...br.conditions];
                                      next[cIdx] = { ...cond, operator: op as ConditionOperator };
                                      updateBranch(step.id, br.id, { conditions: next });
                                    }}
                                    options={CONDITION_OPS}
                                  />
                                  {cond.operator !== 'exists' && cond.operator !== 'not_exists' && (
                                    <input
                                      value={cond.value}
                                      onChange={(e) => {
                                        const next = [...br.conditions];
                                        next[cIdx] = { ...cond, value: e.target.value };
                                        updateBranch(step.id, br.id, { conditions: next });
                                      }}
                                      placeholder="value"
                                      className="w-24 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-900"
                                    />
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateBranch(step.id, br.id, {
                                        conditions: br.conditions.filter((_, i) => i !== cIdx),
                                      })
                                    }
                                    className="px-1 text-rose-500"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                </div>
                              </div>
                            ))}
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
                              className="text-[10px] font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                            >
                              + Add Filter Condition
                            </button>
                          </div>
                        )}

                        <div className="space-y-2 border-t border-slate-200 pt-2 dark:border-slate-800">
                          {(br.steps ?? []).map((bStep, bIdx) =>
                            renderStepNode(bStep, bIdx, br.steps, {
                              isRoot: false,
                              branchInfo: { routerId: step.id, branchId: br.id },
                            })
                          )}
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
                            className="flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-amber-400/70 py-1.5 text-[11px] font-medium text-amber-700 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-950/30"
                          >
                            <Plus className="h-3 w-3" />
                            Add Module to {br.label}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* SPLIT / ITERATOR CHILD STEPS */}
              {isSplit && (
                <div className="space-y-2 rounded-xl border border-yellow-400/40 bg-yellow-50/40 p-3 dark:bg-yellow-950/10">
                  <p className="text-[11px] font-semibold text-yellow-700 dark:text-yellow-300">
                    Loop Steps (runs for every item — use {'{{item}}'} inside)
                  </p>
                  {(step.children ?? []).map((cStep, cIdx) =>
                    renderStepNode(cStep, cIdx, step.children ?? [], {
                      isRoot: false,
                      parentSplitId: step.id,
                    })
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setPickerTarget({
                        kind: 'children',
                        stepId: step.id,
                        insertIndex: step.children?.length ?? 0,
                      })
                    }
                    className="flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-yellow-500/60 py-1.5 text-[11px] font-medium text-yellow-700 hover:bg-yellow-50 dark:text-yellow-300"
                  >
                    <Plus className="h-3 w-3" />
                    Add Step Inside Loop
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-12">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex-1 min-w-[200px]">
          <label className="block text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Automation Name *
          </label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Video Auto-Post (FB + Telegram)"
            className="w-full bg-transparent text-base font-bold outline-none placeholder:text-slate-400"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsActive((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
              isActive
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                : 'bg-slate-500/15 text-slate-500'
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${isActive ? 'bg-emerald-500' : 'bg-slate-400'}`} />
            {isActive ? 'Live' : 'Paused'}
          </button>

          <button
            type="button"
            onClick={() => setShowAlertsPanel((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
              showAlertsPanel || alertConfig.channel !== 'none'
                ? 'border-amber-500/50 bg-amber-500/10 text-amber-600 dark:text-amber-300'
                : 'border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300'
            }`}
          >
            <BellRing className="h-3.5 w-3.5" />
            Alerts
          </button>

          <button
            type="button"
            disabled={steps.length === 0}
            onClick={handleSmartTestClick}
            className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-2.5 py-1.5 text-xs font-medium text-indigo-600 hover:bg-indigo-500/20 disabled:opacity-40 dark:text-indigo-300"
          >
            <Play className="h-3.5 w-3.5" />
            Live Test
          </button>

          {workflowId && (
            <>
              <button
                type="button"
                title="Clone Automation"
                onClick={() => { setCloneName(`${name} (Copy)`); setShowCloneModal(true); }}
                className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                <Files className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Delete Automation"
                onClick={() => setShowDeleteModal(true)}
                className="rounded-lg border border-rose-200 p-1.5 text-rose-500 hover:bg-rose-50 dark:border-rose-900/50 dark:hover:bg-rose-950/30"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => void saveWorkflow()}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>

      {pausedReason && !isActive && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-700 dark:text-amber-300">
          <b>Paused:</b> {pausedReason}
        </div>
      )}

      {notice && (
        <div
          className={`rounded-lg border px-3.5 py-2 text-xs ${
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

      {/* Failure Handling & Alert Settings Panel */}
      {showAlertsPanel && (
        <div className="space-y-3 rounded-xl border border-amber-400/40 bg-white p-4 dark:border-amber-800/50 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              Failure Protection &amp; Alert System
            </h3>
            <button type="button" onClick={() => setShowAlertsPanel(false)} className="text-slate-400">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium">Alert Notification Channel</label>
              <CustomSelect
                compact
                value={alertConfig.channel}
                onChange={(v) => setAlertConfig((c) => ({ ...c, channel: v as AlertChannel }))}
                options={ALERT_CHANNELS}
              />
            </div>

            <div className="flex flex-col justify-center gap-2 pt-3">
              <button
                type="button"
                onClick={() =>
                  setAlertConfig((c) => ({ ...c, auto_pause_on_failure: !c.auto_pause_on_failure }))
                }
                className="flex items-center gap-2 text-xs"
              >
                <span
                  className={`h-4 w-7 rounded-full p-0.5 transition ${
                    alertConfig.auto_pause_on_failure ? 'bg-rose-500' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`block h-3 w-3 rounded-full bg-white transition-transform ${
                      alertConfig.auto_pause_on_failure ? 'translate-x-3' : 'translate-x-0'
                    }`}
                  />
                </span>
                <span>Auto-Pause automation immediately on failure</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setAlertConfig((c) => ({ ...c, use_account_defaults: !c.use_account_defaults }))
                }
                className="flex items-center gap-2 text-xs text-slate-500"
              >
                <span
                  className={`h-4 w-7 rounded-full p-0.5 transition ${
                    alertConfig.use_account_defaults ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`block h-3 w-3 rounded-full bg-white transition-transform ${
                      alertConfig.use_account_defaults ? 'translate-x-3' : 'translate-x-0'
                    }`}
                  />
                </span>
                <span>Use Telegram/Email defaults from Settings</span>
              </button>
            </div>
          </div>

          {(alertConfig.channel === 'telegram' || alertConfig.channel === 'both') && !alertConfig.use_account_defaults && (
            <div className="grid gap-2.5 sm:grid-cols-3 border-t border-slate-100 pt-3 dark:border-slate-800">
              <input
                type="password"
                value={alertConfig.telegram_bot_token ?? ''}
                onChange={(e) => setAlertConfig((c) => ({ ...c, telegram_bot_token: e.target.value }))}
                placeholder="Telegram Bot Token (Encrypted)"
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-mono dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                value={alertConfig.telegram_chat_id ?? ''}
                onChange={(e) => setAlertConfig((c) => ({ ...c, telegram_chat_id: e.target.value }))}
                placeholder="Chat ID (e.g. -100...)"
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                value={alertConfig.telegram_thread_id ?? ''}
                onChange={(e) => setAlertConfig((c) => ({ ...c, telegram_thread_id: e.target.value }))}
                placeholder="Topic / Thread ID (optional)"
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          )}

          {(alertConfig.channel === 'email' || alertConfig.channel === 'both') && !alertConfig.use_account_defaults && (
            <input
              type="email"
              value={alertConfig.email_to ?? ''}
              onChange={(e) => setAlertConfig((c) => ({ ...c, email_to: e.target.value }))}
              placeholder="Alert recipient email address"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          )}
        </div>
      )}

      {/* BLANK CANVAS STATE */}
      {steps.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-white/70 px-6 py-16 text-center dark:border-slate-700 dark:bg-slate-900/50">
          <button
            type="button"
            onClick={() => setPickerTarget({ kind: 'root', insertIndex: 0 })}
            className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-600 text-white shadow-lg transition hover:scale-105 hover:bg-indigo-700"
            title="Select First Module"
          >
            <Plus className="h-6 w-6" />
          </button>
          <h2 className="mt-4 text-sm font-bold">Start Building Your Automation</h2>
          <p className="mt-1 max-w-sm text-xs text-slate-500">
            Koi default module pre-added nahi hai. Upar apna <b>Automation Name</b> likhein aur <b>+</b> click karke pehla module (Webhook, Schedule, HTTP, Telegram, Router, etc.) select karein.
          </p>
          <button
            type="button"
            onClick={() => setPickerTarget({ kind: 'root', insertIndex: 0 })}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Select First Module
          </button>
        </div>
      ) : (
        <div className="flex flex-col items-center">
          {steps.map((step, idx) => (
            <div key={step.id} className="w-full flex flex-col items-center">
              {idx > 0 && (
                <div className="flex flex-col items-center py-1">
                  <div className="h-3 w-0.5 bg-slate-300 dark:bg-slate-700" />
                  <button
                    type="button"
                    onClick={() => setPickerTarget({ kind: 'root', insertIndex: idx })}
                    title="Insert module here"
                    className="flex h-5 w-5 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-400 transition hover:border-indigo-500 hover:bg-indigo-600 hover:text-white dark:border-slate-700 dark:bg-slate-900"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                  <div className="h-3 w-0.5 bg-slate-300 dark:bg-slate-700" />
                </div>
              )}

              {renderStepNode(step, idx, steps, { isRoot: true })}
            </div>
          ))}

          <div className="flex flex-col items-center pt-1">
            <div className="h-5 w-0.5 bg-slate-300 dark:bg-slate-700" />
            <button
              type="button"
              onClick={() => setPickerTarget({ kind: 'root', insertIndex: steps.length })}
              className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-indigo-400 bg-white px-4 py-2 text-xs font-semibold text-indigo-600 shadow-sm transition hover:bg-indigo-600 hover:text-white dark:bg-slate-900 dark:text-indigo-300"
            >
              <Plus className="h-4 w-4" />
              Add Next Module
            </button>
          </div>
        </div>
      )}

      {/* Module Picker Modal */}
      {pickerTarget && (
        <ModulePickerModal
          modules={modules}
          title={
            pickerTarget.kind === 'root' && pickerTarget.insertIndex === 0
              ? 'Select First Module'
              : 'Add Module to Automation'
          }
          hideTriggers={pickerTarget.kind !== 'root' || pickerTarget.insertIndex > 0}
          onSelect={handleSelectModule}
          onClose={() => setPickerTarget(null)}
        />
      )}

      {/* Existing Data vs Wait for New Data Choice Modal */}
      {showDataChoiceModal && activeCaughtPayload && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-[1px]">
          <div className="w-full max-w-lg space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold">Webhook Data Already Caught!</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Webhook ne data catch kar rakha hai ({formatShortTime(lastReceivedAt) || 'latest'}). Aap test kaise chalana chahte hain?
                </p>
              </div>
              <button type="button" onClick={() => setShowDataChoiceModal(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>

            {captureDropdownOptions.length > 1 && (
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">
                  Kaun sa caught payload use karein?
                </label>
                <CustomSelect
                  compact
                  value={selectedCaptureId}
                  onChange={setSelectedCaptureId}
                  options={captureDropdownOptions}
                />
              </div>
            )}

            <pre className="max-h-36 overflow-auto rounded-lg bg-slate-950 p-2.5 text-[10px] text-emerald-300">
              {JSON.stringify(activeCaughtPayload, null, 2)}
            </pre>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => void runExistingDataNow(activeCaughtPayload)}
                className="flex flex-col items-start rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-left transition hover:bg-emerald-500/20"
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  <Play className="h-3.5 w-3.5" />
                  Run Existing Data
                </span>
                <span className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Isi caught payload ke saath sabhi modules turant test run karein.
                </span>
              </button>

              <button
                type="button"
                onClick={() => void startWaitingForNewData()}
                className="flex flex-col items-start rounded-xl border border-indigo-500/40 bg-indigo-500/10 p-3 text-left transition hover:bg-indigo-500/20"
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-700 dark:text-indigo-300">
                  <Radio className="h-3.5 w-3.5" />
                  Wait for New Data
                </span>
                <span className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Purana data safe rahega; agli incoming request catch hote hi update hoga.
                </span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setShowDataChoiceModal(false);
                  setTestJsonText(JSON.stringify(activeCaughtPayload, null, 2));
                  setShowTestModal(true);
                }}
                className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
              >
                Edit JSON Before Running →
              </button>
              <button
                type="button"
                onClick={() => setShowDataChoiceModal(false)}
                className="rounded-lg border px-3 py-1.5 text-xs dark:border-slate-700"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Live Test Runner Modal */}
      {showTestModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3">
          <div className="max-h-[88vh] w-full max-w-2xl overflow-y-auto space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">Run Live Test (All Connected Modules)</h3>
              <button type="button" onClick={() => setShowTestModal(false)}><X className="h-4 w-4" /></button>
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-[11px] font-medium text-slate-500">Test Input JSON Payload</label>
                <button
                  type="button"
                  onClick={() => {
                    setShowTestModal(false);
                    void startWaitingForNewData();
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  <Radio className="h-3 w-3" />
                  Wait for New Webhook Data
                </button>
              </div>
              <textarea
                rows={6}
                value={testJsonText}
                onChange={(e) => setTestJsonText(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-950 p-3 font-mono text-xs text-emerald-300 dark:border-slate-700"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowTestModal(false)} className="rounded-lg border px-3 py-1.5 text-xs dark:border-slate-700">
                Close
              </button>
              <button
                type="button"
                disabled={testing}
                onClick={() => void runLiveTest()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                {testing ? 'Running…' : 'Save & Run Test'}
              </button>
            </div>

            {testSummary && (
              <div className={`rounded-lg border p-2.5 text-xs ${testSummary.startsWith('Live Test Passed') ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300' : 'border-rose-500/40 bg-rose-500/10 text-rose-500'}`}>
                {testSummary}
              </div>
            )}

            {testTrace && (
              <div className="space-y-2">
                {testTrace.map((t, i) => (
                  <div key={`${t.step_id}-${i}`} className="rounded-lg border border-slate-200 p-2.5 text-xs dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">
                        {t.branch_label ? `${t.branch_label} → ` : ''}{t.label}
                      </span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium capitalize ${t.status === 'success' ? 'bg-emerald-500/15 text-emerald-500' : t.status === 'failed' ? 'bg-rose-500/15 text-rose-500' : 'bg-slate-500/15 text-slate-400'}`}>
                        {t.status} · {t.duration_ms}ms
                      </span>
                    </div>
                    {t.error && <p className="mt-1 text-rose-500">{t.error}</p>}
                    {t.output && (
                      <pre className="mt-1.5 max-h-28 overflow-auto rounded bg-slate-950 p-2 text-[10px] text-sky-300">
                        {JSON.stringify(t.output, null, 2)}
                      </pre>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Clone Modal */}
      {showCloneModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
            <h3 className="text-sm font-bold">Clone Automation</h3>
            <p className="text-xs text-slate-500">Same module chain &amp; Router branches copy honge (status Paused + naya Webhook URL).</p>
            <input
              value={cloneName}
              onChange={(e) => setCloneName(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowCloneModal(false)} className="rounded-lg border px-3 py-1.5 text-xs dark:border-slate-700">Cancel</button>
              <button onClick={() => void handleClone()} className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white">Clone</button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
            <h3 className="text-sm font-bold text-rose-500">Delete Automation?</h3>
            <p className="text-xs text-slate-500"><b>{name}</b> permanently delete ho jayega.</p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowDeleteModal(false)} className="rounded-lg border px-3 py-1.5 text-xs dark:border-slate-700">Cancel</button>
              <button onClick={() => void handleDelete()} className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white">Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
