'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  BellRing,
  Braces,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Files,
  GitBranch,
  Grid3x3,
  LayoutGrid,
  Loader2,
  Play,
  Plus,
  Power,
  Radio,
  Redo2,
  RotateCcw,
  Save,
  StickyNote,
  Trash2,
  Undo2,
  X,
  XCircle,
  ZoomIn,
  ZoomOut,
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
  StepPosition,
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

const NODE_SIZE = 92;
const CHILD_SIZE = 84;
const SOCK_SIZE = 74;
const H_GAP = 220;
const V_GAP = 165;
const GRID_STEP = 20;
const META_KEYS = new Set(['raw_body', 'webhook_type', 'method', 'received_at']);

function uid(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function snap(val: number, enabled: boolean): number {
  const clamped = Math.max(24, val);
  return enabled ? Math.round(clamped / GRID_STEP) * GRID_STEP : Math.round(clamped);
}

function cloneSteps(steps: WorkflowStep[]): WorkflowStep[] {
  return JSON.parse(JSON.stringify(steps)) as WorkflowStep[];
}

function computeElasticBezier(x1: number, y1: number, x2: number, y2: number) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const tension = Math.max(60, Math.min(230, Math.hypot(dx, dy) * 0.45));
  const c1x = x1 + tension;
  const c1y = y1;
  const c2x = x2 - tension;
  const c2y = y2;
  return {
    d: `M ${x1} ${y1} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${x2} ${y2}`,
    midX: 0.125 * x1 + 0.375 * c1x + 0.375 * c2x + 0.125 * x2,
    midY: 0.125 * y1 + 0.375 * c1y + 0.375 * c2y + 0.125 * y2,
  };
}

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
  { label: 'Always Run', value: 'always', description: 'Send every item down this wire' },
  { label: 'Match ALL Rules (AND)', value: 'all', description: 'Every condition must match' },
  { label: 'Match ANY Rule (OR)', value: 'any', description: 'At least one condition matches' },
  { label: 'Fallback (If others fail)', value: 'fallback', description: 'Runs if no other route matched' },
];

const ALERT_CHANNELS: { label: string; value: AlertChannel; description?: string }[] = [
  { label: 'Use Account Default (/alerts)', value: 'none' },
  { label: 'Telegram Alert Only', value: 'telegram' },
  { label: 'Email Alert Only (Gmail/SMTP)', value: 'email' },
  { label: 'Both (Telegram + Email)', value: 'both' },
];

const RETRY_OPTIONS = [
  { label: '0 — No retry', value: '0' },
  { label: '1 retry (0.5s backoff)', value: '1' },
  { label: '2 retries (0.5s, 1s)', value: '2' },
  { label: '3 retries (0.5s, 1s, 1.5s)', value: '3' },
];

const CAPTURE_MODE_LABEL: Record<string, { label: string; cls: string }> = {
  live: { label: 'Live 24/7 Caught', cls: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' },
  test_listen: { label: 'Test Listen Caught', cls: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300' },
  paused: { label: 'Caught While Paused', cls: 'bg-amber-500/15 text-amber-600 dark:text-amber-300' },
  manual_test: { label: 'Manual Test Data', cls: 'bg-sky-500/15 text-sky-600 dark:text-sky-300' },
  cloned: { label: 'Cloned Reference', cls: 'bg-slate-500/15 text-slate-500 dark:text-slate-300' },
};

function createStepFromModule(mod: ModuleDefinition, pos?: StepPosition): WorkflowStep {
  const config: Record<string, string> = {};
  for (const field of mod.config_schema ?? []) {
    if (field.default_value !== undefined) config[field.key] = field.default_value;
  }
  const basePos = pos ? { x: Math.round(pos.x), y: Math.round(pos.y) } : { x: 80, y: 200 };
  const step: WorkflowStep = {
    id: uid('step'),
    module_slug: mod.slug,
    label: mod.name,
    config,
    position: basePos,
    retry_count: 0,
    continue_on_error: false,
  };
  if (mod.slug === 'flow_router' || mod.slug === 'flow_switch') {
    step.branches = [
      {
        id: uid('br'),
        label: 'Route 1',
        mode: 'always',
        conditions: [],
        placeholder_pos: { x: basePos.x + H_GAP, y: Math.max(40, basePos.y - Math.round(V_GAP / 2)) },
        steps: [],
      },
      {
        id: uid('br'),
        label: 'Route 2',
        mode: 'always',
        conditions: [],
        placeholder_pos: { x: basePos.x + H_GAP, y: basePos.y + Math.round(V_GAP / 2) },
        steps: [],
      },
    ];
  }
  if (mod.slug === 'flow_split_iterator') {
    step.children = [];
  }
  return step;
}

function autoLayoutSteps(inputSteps: WorkflowStep[], forceReset = false): WorkflowStep[] {
  const cursorX = 70;
  const centerY = 240;

  const layoutLinear = (
    list: WorkflowStep[],
    startX: number,
    baseY: number,
    isChild: boolean
  ): { steps: WorkflowStep[]; maxX: number } => {
    let x = startX;
    const out: WorkflowStep[] = [];
    for (const s of list) {
      const copy: WorkflowStep = { ...s };
      const pos = !forceReset && copy.position ? copy.position : { x, y: baseY };
      copy.position = pos;
      let localMaxX = pos.x + (isChild ? CHILD_SIZE : NODE_SIZE);

      if (copy.branches && copy.branches.length > 0) {
        const bCount = copy.branches.length;
        const startY = Math.max(50, pos.y - Math.round(((bCount - 1) * V_GAP) / 2));
        copy.branches = copy.branches.map((br, bIdx) => {
          const by = startY + bIdx * V_GAP;
          const bx = pos.x + H_GAP;
          if ((br.steps ?? []).length === 0) {
            const pPos = !forceReset && br.placeholder_pos ? br.placeholder_pos : { x: bx, y: by };
            localMaxX = Math.max(localMaxX, pPos.x + SOCK_SIZE);
            return { ...br, placeholder_pos: pPos, steps: [] };
          }
          const sub = layoutLinear(br.steps, bx, by, true);
          localMaxX = Math.max(localMaxX, sub.maxX);
          return {
            ...br,
            placeholder_pos: br.placeholder_pos ?? { x: bx, y: by },
            steps: sub.steps,
          };
        });
      }

      if (copy.children && copy.children.length > 0) {
        const sub = layoutLinear(copy.children, pos.x + H_GAP, pos.y + 120, true);
        localMaxX = Math.max(localMaxX, sub.maxX);
        copy.children = sub.steps;
      }

      out.push(copy);
      x = localMaxX + 130;
    }
    return { steps: out, maxX: x - 130 };
  };

  return layoutLinear(inputSteps, cursorX, centerY, false).steps;
}

type PickerTarget =
  | { kind: 'root'; insertIndex: number; pos?: StepPosition }
  | { kind: 'branch'; routerId: string; branchId: string; insertIndex: number; pos?: StepPosition }
  | { kind: 'children'; stepId: string; insertIndex: number; pos?: StepPosition };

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
  isChild: boolean;
  parentStepId?: string;
  parentLabel?: string;
  branchId?: string;
  branchLabel?: string;
}

function findStepEntry(steps: WorkflowStep[], targetId: string): FoundStepEntry | null {
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    if (s.id === targetId) {
      return { step: s, index: i, siblings: steps, isRoot: true, isChild: false };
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
              isChild: true,
              parentStepId: s.id,
              parentLabel: s.label,
              branchId: br.id,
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
            isChild: true,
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

interface WireDescriptor {
  key: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  status: 'success' | 'failed' | 'running' | 'idle';
  kind: 'root' | 'branch' | 'child';
  label?: string;
  onLabelClick?: () => void;
  onInsertClick?: () => void;
}

interface RenderedNodeItem {
  key: string;
  step: WorkflowStep;
  index: number;
  isChild: boolean;
  size: number;
}

interface RenderedSocketItem {
  key: string;
  pos: StepPosition;
  label: string;
  accent: 'branch' | 'root' | 'loop';
  routerId?: string;
  branchId?: string;
  parentStepId?: string;
  insertIndex: number;
}

interface DragState {
  kind: 'step' | 'socket';
  stepId?: string;
  routerId?: string;
  branchId?: string;
  startClientX: number;
  startClientY: number;
  origX: number;
  origY: number;
  moved: boolean;
  preSnapshot: WorkflowStep[];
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
  const [steps, setSteps] = useState<WorkflowStep[]>(() =>
    autoLayoutSteps(initialWorkflow?.steps ?? [], false)
  );
  const stepsRef = useRef<WorkflowStep[]>(steps);
  stepsRef.current = steps;

  const [undoStack, setUndoStack] = useState<WorkflowStep[][]>([]);
  const [redoStack, setRedoStack] = useState<WorkflowStep[][]>([]);

  const [zoom, setZoom] = useState(1);
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [viewportW, setViewportW] = useState(1100);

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

  const [activeStepId, setActiveStepId] = useState<string | null>(null);
  const [focusBranchId, setFocusBranchId] = useState<string | null>(null);
  const [activePickTarget, setActivePickTarget] = useState<ActivePickTarget | null>(null);
  const [showAdvancedLogic, setShowAdvancedLogic] = useState(false);

  const canvasViewportRef = useRef<HTMLDivElement>(null);
  const fieldRefs = useRef<Record<string, HTMLInputElement | HTMLTextAreaElement | null>>({});
  const caretMap = useRef<Record<string, { start: number; end: number }>>({});
  const dragRef = useRef<DragState | null>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const pickRef = useRef<HTMLDivElement>(null);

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
    if (window.innerWidth < 640) setZoom(0.85);
    const updateWidth = () => {
      if (canvasViewportRef.current) setViewportW(canvasViewportRef.current.clientWidth || window.innerWidth);
      else setViewportW(window.innerWidth);
    };
    updateWidth();
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  function commitSteps(updater: (prev: WorkflowStep[]) => WorkflowStep[]) {
    const prev = stepsRef.current;
    const next = updater(prev);
    setUndoStack((u) => [...u.slice(-24), cloneSteps(prev)]);
    setRedoStack([]);
    setSteps(next);
  }

  function handleUndo() {
    if (undoStack.length === 0) return;
    const last = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r.slice(-24), cloneSteps(stepsRef.current)]);
    setUndoStack((u) => u.slice(0, -1));
    setSteps(last);
  }

  function handleRedo() {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u.slice(-24), cloneSteps(stepsRef.current)]);
    setRedoStack((r) => r.slice(0, -1));
    setSteps(next);
  }

  // Close Pick Data / Settings on outside click or Escape
  useEffect(() => {
    if (!activePickTarget && !activeStepId) return;
    function onDocDown(e: MouseEvent) {
      const el = e.target as HTMLElement | null;
      if (!el) return;
      if (
        el.closest('[data-pick-data-panel="true"]') ||
        el.closest('[data-custom-select="true"]') ||
        el.closest('[data-pick-input="true"]') ||
        el.closest('[data-pick-trigger="true"]') ||
        el.closest('[data-node-settings="true"]')
      ) {
        return;
      }
      if (activePickTarget) setActivePickTarget(null);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        const hasOpenDropdown = document.querySelector('[data-custom-select="true"] [role="listbox"]');
        if (hasOpenDropdown) return;
        if (activePickTarget) setActivePickTarget(null);
        else setActiveStepId(null);
      }
    }
    document.addEventListener('mousedown', onDocDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [activePickTarget, activeStepId]);

  // Always-on Firestore live listener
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
            if (Array.isArray(data.recent_webhook_payloads)) setRecentCaptures(data.recent_webhook_payloads);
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
                  text: 'Naya webhook data catch ho gaya! Module ke input box par click karein, Pick Data bagal mein khulega.',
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
    webhookId && origin ? `${origin}/api/webhook/${webhookId}` : webhookId ? `/api/webhook/${webhookId}` : '';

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

  // Dynamic virtual canvas size + draggable nodes + elastic wire descriptors + sockets
  const { canvasW, canvasH, wires, renderedNodes, renderedSockets } = useMemo(() => {
    let maxX = 1100;
    let maxY = 640;
    const wireList: WireDescriptor[] = [];
    const nodeList: RenderedNodeItem[] = [];
    const sockList: RenderedSocketItem[] = [];

    const edgeStatus = (targetId: string): WireDescriptor['status'] => {
      if (testing) return 'running';
      return stepStatusMap[targetId]?.status === 'success'
        ? 'success'
        : stepStatusMap[targetId]?.status === 'failed'
          ? 'failed'
          : 'idle';
    };

    const touchBounds = (x: number, y: number, w = NODE_SIZE, h = NODE_SIZE) => {
      maxX = Math.max(maxX, x + w + 560);
      maxY = Math.max(maxY, y + h + 440);
    };

    const collectList = (
      list: WorkflowStep[],
      isChild: boolean,
      parentRouterId?: string,
      branchObj?: RouterBranch
    ) => {
      const sz = isChild ? CHILD_SIZE : NODE_SIZE;
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        const p = s.position ?? { x: 80 + i * H_GAP, y: 220 };
        touchBounds(p.x, p.y, sz, sz);
        nodeList.push({ key: s.id, step: s, index: i, isChild, size: sz });

        if (i > 0) {
          const prev = list[i - 1];
          const pp = prev.position ?? { x: 80 + (i - 1) * H_GAP, y: 220 };
          wireList.push({
            key: `chain_${prev.id}_${s.id}`,
            x1: pp.x + sz,
            y1: pp.y + sz / 2,
            x2: p.x,
            y2: p.y + sz / 2,
            status: edgeStatus(s.id),
            kind: isChild ? 'child' : 'root',
            onInsertClick: () => {
              if (isChild && parentRouterId && branchObj) {
                setPickerTarget({
                  kind: 'branch',
                  routerId: parentRouterId,
                  branchId: branchObj.id,
                  insertIndex: i,
                  pos: { x: Math.round((pp.x + p.x) / 2), y: Math.round((pp.y + p.y) / 2) },
                });
              } else if (!isChild) {
                setPickerTarget({
                  kind: 'root',
                  insertIndex: i,
                  pos: { x: Math.round((pp.x + p.x) / 2), y: Math.round((pp.y + p.y) / 2) },
                });
              }
            },
          });
        }

        // Router external elastic wires + draggable "+ Add Module" sockets
        if (s.branches && s.branches.length > 0) {
          const bCount = s.branches.length;
          const startY = Math.max(50, p.y - Math.round(((bCount - 1) * V_GAP) / 2));
          s.branches.forEach((br, bIdx) => {
            const firstChild = (br.steps ?? [])[0];
            const defSock = br.placeholder_pos ?? { x: p.x + H_GAP, y: startY + bIdx * V_GAP };
            const targetPos = firstChild?.position ?? defSock;
            const targetSize = firstChild ? CHILD_SIZE : SOCK_SIZE;
            touchBounds(targetPos.x, targetPos.y, targetSize, targetSize);

            wireList.push({
              key: `rbr_${s.id}_${br.id}`,
              x1: p.x + sz,
              y1: p.y + sz / 2,
              x2: targetPos.x,
              y2: targetPos.y + targetSize / 2,
              status: firstChild ? edgeStatus(firstChild.id) : 'idle',
              kind: 'branch',
              label: `${br.label}${br.mode === 'always' ? '' : br.mode === 'fallback' ? ' · Else' : ` · ${br.conditions.length}`}`,
              onLabelClick: () => {
                setActivePickTarget(null);
                setFocusBranchId(br.id);
                setActiveStepId(s.id);
              },
            });

            if (br.steps && br.steps.length > 0) {
              collectList(br.steps, true, s.id, br);
              const last = br.steps[br.steps.length - 1];
              const lp = last.position ?? defSock;
              const endSock: StepPosition = {
                x: lp.x + CHILD_SIZE + 96,
                y: lp.y + Math.round((CHILD_SIZE - SOCK_SIZE) / 2),
              };
              touchBounds(endSock.x, endSock.y, SOCK_SIZE, SOCK_SIZE);
              wireList.push({
                key: `br_end_${br.id}_${last.id}`,
                x1: lp.x + CHILD_SIZE,
                y1: lp.y + CHILD_SIZE / 2,
                x2: endSock.x,
                y2: endSock.y + SOCK_SIZE / 2,
                status: 'idle',
                kind: 'branch',
              });
              sockList.push({
                key: `sock_end_${br.id}`,
                pos: endSock,
                label: 'Add Next',
                accent: 'branch',
                routerId: s.id,
                branchId: br.id,
                insertIndex: br.steps.length,
              });
            } else {
              sockList.push({
                key: `sock_empty_${s.id}_${br.id}`,
                pos: defSock,
                label: 'Add Module',
                accent: 'branch',
                routerId: s.id,
                branchId: br.id,
                insertIndex: 0,
              });
            }
          });
        }

        // Split / Iterator child loop wire + empty socket
        if (s.module_slug === 'flow_split_iterator') {
          if (s.children && s.children.length > 0) {
            const fc = s.children[0];
            const fcp = fc.position ?? { x: p.x + H_GAP, y: p.y + 120 };
            wireList.push({
              key: `loop_${s.id}_${fc.id}`,
              x1: p.x + sz,
              y1: p.y + sz / 2,
              x2: fcp.x,
              y2: fcp.y + CHILD_SIZE / 2,
              status: edgeStatus(fc.id),
              kind: 'child',
              label: 'Loop',
            });
            collectList(s.children, true);
            const lc = s.children[s.children.length - 1];
            const lcp = lc.position ?? fcp;
            const lEnd: StepPosition = {
              x: lcp.x + CHILD_SIZE + 96,
              y: lcp.y + Math.round((CHILD_SIZE - SOCK_SIZE) / 2),
            };
            touchBounds(lEnd.x, lEnd.y, SOCK_SIZE, SOCK_SIZE);
            wireList.push({
              key: `loop_end_${s.id}_${lc.id}`,
              x1: lcp.x + CHILD_SIZE,
              y1: lcp.y + CHILD_SIZE / 2,
              x2: lEnd.x,
              y2: lEnd.y + SOCK_SIZE / 2,
              status: 'idle',
              kind: 'child',
            });
            sockList.push({
              key: `sock_loop_end_${s.id}`,
              pos: lEnd,
              label: 'Loop Next',
              accent: 'loop',
              parentStepId: s.id,
              insertIndex: s.children.length,
            });
          } else {
            const lSock: StepPosition = { x: p.x + H_GAP, y: p.y + 120 };
            touchBounds(lSock.x, lSock.y, SOCK_SIZE, SOCK_SIZE);
            wireList.push({
              key: `loop_sock_${s.id}`,
              x1: p.x + sz,
              y1: p.y + sz / 2,
              x2: lSock.x,
              y2: lSock.y + SOCK_SIZE / 2,
              status: 'idle',
              kind: 'child',
              label: 'Loop',
            });
            sockList.push({
              key: `sock_loop_empty_${s.id}`,
              pos: lSock,
              label: 'Loop Step',
              accent: 'loop',
              parentStepId: s.id,
              insertIndex: 0,
            });
          }
        }
      }
    };

    collectList(steps, false);

    if (steps.length > 0) {
      const lastRoot = steps[steps.length - 1];
      const lp = lastRoot.position ?? { x: 80, y: 220 };
      const isRouterLast = Boolean(lastRoot.branches && lastRoot.branches.length > 0);
      if (!isRouterLast) {
        const endSock: StepPosition = {
          x: lp.x + NODE_SIZE + 120,
          y: lp.y + Math.round((NODE_SIZE - SOCK_SIZE) / 2),
        };
        touchBounds(endSock.x, endSock.y, SOCK_SIZE, SOCK_SIZE);
        wireList.push({
          key: `root_end_${lastRoot.id}`,
          x1: lp.x + NODE_SIZE,
          y1: lp.y + NODE_SIZE / 2,
          x2: endSock.x,
          y2: endSock.y + SOCK_SIZE / 2,
          status: 'idle',
          kind: 'root',
        });
        sockList.push({
          key: `sock_root_end_${lastRoot.id}`,
          pos: endSock,
          label: 'Add Module',
          accent: 'root',
          insertIndex: steps.length,
        });
      }
    }

    return {
      canvasW: maxX,
      canvasH: maxY,
      wires: wireList,
      renderedNodes: nodeList,
      renderedSockets: sockList,
    };
  }, [steps, testing, stepStatusMap]);

  function getVariableGroupsBefore(targetStepId: string, rootList: WorkflowStep[] = steps): VariableGroup[] {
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
        const itemMap = new Map<string, { token: string; label: string; preview?: string; type?: string }>();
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
            title: s.config?.webhook_name || s.config?.trigger_name || s.label || def?.name || s.module_slug,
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

  // Drag handlers (elastic wires update live on every frame!)
  function startNodeDrag(e: React.PointerEvent, step: WorkflowStep) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();
    const pos = step.position ?? { x: 80, y: 220 };
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    dragRef.current = {
      kind: 'step',
      stepId: step.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: pos.x,
      origY: pos.y,
      moved: false,
      preSnapshot: cloneSteps(stepsRef.current),
    };
  }

  function startSocketDrag(
    e: React.PointerEvent,
    routerId: string,
    branchId: string,
    pos: StepPosition
  ) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    dragRef.current = {
      kind: 'socket',
      routerId,
      branchId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: pos.x,
      origY: pos.y,
      moved: false,
      preSnapshot: cloneSteps(stepsRef.current),
    };
  }

  function handleCanvasPointerMove(e: React.PointerEvent) {
    const d = dragRef.current;
    if (!d) return;
    const dx = (e.clientX - d.startClientX) / zoom;
    const dy = (e.clientY - d.startClientY) / zoom;
    if (!d.moved && Math.hypot(dx, dy) > 5) d.moved = true;
    if (!d.moved) return;

    const nx = snap(d.origX + dx, snapToGrid);
    const ny = snap(d.origY + dy, snapToGrid);

    if (d.kind === 'step' && d.stepId) {
      const targetId = d.stepId;
      setSteps((prev) =>
        updateStepInTree(prev, targetId, (s) => ({ ...s, position: { x: nx, y: ny } }))
      );
    } else if (d.kind === 'socket' && d.routerId && d.branchId) {
      const rId = d.routerId;
      const bId = d.branchId;
      setSteps((prev) =>
        updateStepInTree(prev, rId, (s) => ({
          ...s,
          branches: (s.branches ?? []).map((br) =>
            br.id === bId ? { ...br, placeholder_pos: { x: nx, y: ny } } : br
          ),
        }))
      );
    }
  }

  function handleCanvasPointerUp(e: React.PointerEvent) {
    const d = dragRef.current;
    if (!d) return;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    dragRef.current = null;

    if (d.moved) {
      setUndoStack((u) => [...u.slice(-24), d.preSnapshot]);
      setRedoStack([]);
      return;
    }

    if (d.kind === 'step' && d.stepId) {
      const clickedId = d.stepId;
      setFocusBranchId(null);
      setActivePickTarget(null);
      setActiveStepId((prev) => (prev === clickedId ? null : clickedId));
      setTimeout(() => {
        popupRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
      }, 60);
    } else if (d.kind === 'socket' && d.routerId && d.branchId) {
      setPickerTarget({
        kind: 'branch',
        routerId: d.routerId,
        branchId: d.branchId,
        insertIndex: 0,
        pos: { x: d.origX, y: d.origY },
      });
    }
  }

  function handleSelectModule(mod: ModuleDefinition) {
    if (!pickerTarget) return;
    const defaultPos = pickerTarget.pos ?? {
      x: 80 + steps.length * H_GAP,
      y: 220,
    };
    const newStep = createStepFromModule(mod, defaultPos);

    commitSteps((prev) => {
      if (pickerTarget.kind === 'root') {
        const c = [...prev];
        c.splice(pickerTarget.insertIndex, 0, newStep);
        return c;
      }
      if (pickerTarget.kind === 'branch') {
        return insertIntoBranch(prev, pickerTarget.routerId, pickerTarget.branchId, pickerTarget.insertIndex, newStep);
      }
      return insertIntoChildren(prev, pickerTarget.stepId, pickerTarget.insertIndex, newStep);
    });

    setPickerTarget(null);
    setActivePickTarget(null);
    setFocusBranchId(null);
    setActiveStepId(newStep.id);
    setTimeout(() => {
      popupRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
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

  function updateStepMeta(
    stepId: string,
    patch: Partial<Pick<WorkflowStep, 'disabled' | 'note' | 'retry_count' | 'continue_on_error'>>
  ) {
    commitSteps((prev) => updateStepInTree(prev, stepId, (s) => ({ ...s, ...patch })));
  }

  function duplicateStep(entry: FoundStepEntry) {
    const p = entry.step.position ?? { x: 80, y: 220 };
    const clone: WorkflowStep = {
      ...cloneSteps([entry.step])[0],
      id: uid('step'),
      label: `${entry.step.label} (Copy)`,
      position: { x: p.x + 50, y: p.y + 50 },
    };
    if (clone.branches) {
      clone.branches = clone.branches.map((br) => ({
        ...br,
        id: uid('br'),
        placeholder_pos: br.placeholder_pos
          ? { x: br.placeholder_pos.x + 50, y: br.placeholder_pos.y + 50 }
          : undefined,
        steps: (br.steps ?? []).map((cs) => ({
          ...cs,
          id: uid('step'),
          position: cs.position ? { x: cs.position.x + 50, y: cs.position.y + 50 } : undefined,
        })),
      }));
    }
    commitSteps((prev) => {
      if (entry.isRoot) {
        const c = [...prev];
        c.splice(entry.index + 1, 0, clone);
        return c;
      }
      if (entry.parentStepId && entry.branchId) {
        return insertIntoBranch(prev, entry.parentStepId, entry.branchId, entry.index + 1, clone);
      }
      if (entry.parentStepId) {
        return insertIntoChildren(prev, entry.parentStepId, entry.index + 1, clone);
      }
      return prev;
    });
    setActiveStepId(clone.id);
  }

  function removeStep(stepId: string) {
    commitSteps((prev) => removeStepInTree(prev, stepId));
    if (activeStepId === stepId) {
      setActiveStepId(null);
      setActivePickTarget(null);
    }
  }

  function addBranch(routerStep: WorkflowStep) {
    const rp = routerStep.position ?? { x: 80, y: 220 };
    const count = routerStep.branches?.length ?? 0;
    const newBr: RouterBranch = {
      id: uid('br'),
      label: `Route ${count + 1}`,
      mode: 'all',
      conditions: [{ field: '{{file_type}}', operator: 'equals', value: 'video' }],
      placeholder_pos: {
        x: rp.x + H_GAP,
        y: Math.max(40, rp.y + (count - 1) * V_GAP + 60),
      },
      steps: [],
    };
    commitSteps((prev) =>
      updateStepInTree(prev, routerStep.id, (s) => ({
        ...s,
        branches: [...(s.branches ?? []), newBr],
      }))
    );
    setFocusBranchId(newBr.id);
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
    commitSteps((prev) =>
      updateStepInTree(prev, routerId, (s) => ({
        ...s,
        branches: (s.branches ?? []).filter((b) => b.id !== branchId),
      }))
    );
    if (focusBranchId === branchId) setFocusBranchId(null);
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
    setTimeout(() => {
      pickRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    }, 50);
  }

  function insertTokenAtTarget(token: string) {
    if (!activePickTarget) return;
    const { stepId, fieldKey, isVariableMapper, conditionRef } = activePickTarget;
    const refKey = conditionRef
      ? `${conditionRef.routerId}::${conditionRef.branchId}::${conditionRef.cIdx}::${conditionRef.part}`
      : `${stepId}::${fieldKey}`;
    const el = fieldRefs.current[refKey];

    const insertIntoString = (current: string, replaceIfEmpty: boolean) => {
      if (replaceIfEmpty && current.trim().length === 0) return { next: token, caret: token.length };
      const savedCaret = caretMap.current[refKey];
      const start = savedCaret ? Math.min(savedCaret.start, current.length) : current.length;
      const end = savedCaret ? Math.min(savedCaret.end, current.length) : current.length;
      return { next: current.slice(0, start) + token + current.slice(end), caret: start + token.length };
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
              conditionRef.part === 'field' ? { ...c, field: res.next } : { ...c, value: res.next };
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
          /* ignore */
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
    setSteps(autoLayoutSteps(data.steps ?? steps, false));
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
        ? 'Waiting for new webhook data...'
        : opts?.clearCaughtData
          ? 'Caught data cleared.'
          : 'Saved! Node positions, elastic wires & encrypted secrets preserved.',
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

  async function runInlineTest(usePayloadObj?: Record<string, unknown>, rawJsonOverride?: string) {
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
        payloadObj = JSON.parse((rawJsonOverride ?? testJsonText) || '{}') as Record<string, unknown>;
      } catch {
        setNotice({ kind: 'err', text: 'Invalid JSON syntax in inline test box.' });
        return;
      }
    }

    setTesting(true);
    setStepStatusMap({});
    setNotice({ kind: 'info', text: 'Running all modules inline on canvas...' });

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
      if (tr.status === 'failed' || tr.status === 'success') expandOutputs[tr.step_id] = true;
      if (tr.status === 'failed' && !firstFailedId) firstFailedId = tr.step_id;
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
        ? `Test Run Successful (${data.durationMs ?? 0} ms)! Green wires & borders active.`
        : `Failed at ${data.failedStepLabel || 'module'}: ${data.errorMessage || 'Error'} (Red module open hai).`,
    });
  }

  function handleRunButtonClick() {
    if (activeCaughtPayload) setShowInlineDataChoice((v) => !v);
    else setShowInlineJsonEditor((v) => !v);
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
    } else setNotice({ kind: 'err', text: data.error || 'Clone failed.' });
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
                if (isPickActive) setActivePickTarget(null);
                else {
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
              {isPickActive ? 'Open →' : 'Pick'}
            </button>
          )}
        </div>

        {field.type === 'select' ? (
          <CustomSelect
            value={val}
            onChange={(v) => updateStepConfig(step.id, field.key, v)}
            options={field.options ?? []}
            placeholder={field.placeholder || 'Choose...'}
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
        {field.description && <p className="text-[10px] text-slate-400">{field.description}</p>}
      </div>
    );
  }

  // Adjacent Settings Popup + Side-by-Side Pick Data (NEVER bottom-center!)
  function renderAdjacentPopupOverlay(entry: FoundStepEntry) {
    const { step, index, isRoot, parentLabel, branchLabel } = entry;
    const def = moduleMap.get(step.module_slug);
    const Icon = getModuleIcon(def?.icon);
    const isRouter = step.module_slug === 'flow_router' || step.module_slug === 'flow_switch';
    const isSplit = step.module_slug === 'flow_split_iterator';
    const varGroups = getVariableGroupsBefore(step.id);
    const modeMeta = captureMode ? CAPTURE_MODE_LABEL[captureMode] : null;
    const runEntry = stepStatusMap[step.id];
    const runStatus = testing ? 'running' : runEntry?.status ?? null;
    const outOpen = Boolean(showOutputForStep[step.id]);
    const showPickPanel =
      Boolean(activePickTarget) && activePickTarget?.stepId === step.id && varGroups.length > 0;
    const stepTitle =
      step.config?.webhook_name || step.config?.trigger_name || def?.name || step.label;

    const sz = entry.isChild ? CHILD_SIZE : NODE_SIZE;
    const rawPos = step.position ?? { x: 80, y: 220 };
    const nodeLeftPx = rawPos.x * zoom;
    const nodeTopPx = rawPos.y * zoom;
    const nodeSizePx = sz * zoom;

    const settingsW = Math.min(390, Math.max(296, viewportW - 36));
    const pickW = Math.min(310, Math.max(264, viewportW - 56));
    const clusterW = showPickPanel ? settingsW + 12 + pickW : settingsW;

    const scaledCanvasW = canvasW * zoom;
    const rightSpace = scaledCanvasW - (nodeLeftPx + nodeSizePx + 20);
    const leftSpace = nodeLeftPx - 20;
    const placeOnLeft = rightSpace < settingsW && leftSpace >= settingsW;

    const anchorLeft = placeOnLeft
      ? Math.max(12, nodeLeftPx - 18 - clusterW)
      : Math.max(12, nodeLeftPx + nodeSizePx + 18);
    const anchorTop = Math.max(12, Math.min(canvasH * zoom - 160, nodeTopPx - 14));

    const cardBorder =
      runStatus === 'success'
        ? 'border-2 border-emerald-500 ring-2 ring-emerald-500/25'
        : runStatus === 'failed'
          ? 'border-2 border-rose-500 ring-2 ring-rose-500/30'
          : 'border-2 border-indigo-500/50';

    return (
      <div
        ref={popupRef}
        data-node-settings="true"
        onPointerDown={(e) => e.stopPropagation()}
        style={{ left: anchorLeft, top: anchorTop }}
        className={`pointer-events-auto absolute z-40 flex items-start gap-3 ${
          placeOnLeft ? 'flex-row-reverse' : 'flex-row'
        }`}
      >
        {/* Module Settings Popup directly beside node */}
        <div
          style={{ width: settingsW }}
          className={`flex max-h-[540px] shrink-0 flex-col overflow-hidden rounded-3xl bg-white shadow-2xl dark:bg-slate-900 ${cardBorder}`}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3.5 py-2.5 dark:border-slate-800">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-white shadow"
                style={{ backgroundColor: def?.color || '#6366f1' }}
              >
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1">
                  {!isRoot && parentLabel && (
                    <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold text-amber-700 dark:text-amber-300">
                      {branchLabel}
                    </span>
                  )}
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    #{index + 1} · {def?.app_name || def?.category || 'Module'}
                  </span>
                </div>
                <p className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                  {stepTitle}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                onClick={() => duplicateStep(entry)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800"
                title="Duplicate module"
              >
                <Files className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => updateStepMeta(step.id, { disabled: !step.disabled })}
                className={`rounded-lg p-1.5 ${
                  step.disabled
                    ? 'bg-amber-500/15 text-amber-500'
                    : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
                title={step.disabled ? 'Enable module' : 'Disable module'}
              >
                <Power className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => removeStep(step.id)}
                className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                title="Delete module"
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
                title="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Inline Execution Banner */}
          {runEntry && !testing && (
            <div
              className={`border-b px-3.5 py-2 text-[11px] ${
                runEntry.status === 'failed'
                  ? 'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-200'
                  : runEntry.status === 'success'
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200'
                    : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-semibold">
                  {runEntry.status === 'failed'
                    ? `Error: ${runEntry.error || 'Failed'}`
                    : runEntry.status === 'success'
                      ? `OK · ${runEntry.duration_ms}ms${(runEntry.attempts ?? 1) > 1 ? ` (${runEntry.attempts} tries)` : ''}`
                      : 'Skipped'}
                </span>
                {runEntry.output && (
                  <button
                    type="button"
                    onClick={() => setShowOutputForStep((p) => ({ ...p, [step.id]: !outOpen }))}
                    className="shrink-0 font-medium underline"
                  >
                    {outOpen ? 'Hide' : 'Output'}
                  </button>
                )}
              </div>
              {outOpen && runEntry.output && (
                <pre className="mt-1.5 max-h-28 overflow-auto rounded-lg bg-slate-950 p-2 text-[10px] text-emerald-300">
                  {JSON.stringify(runEntry.output, null, 2)}
                </pre>
              )}
            </div>
          )}

          {/* Scrollable Body */}
          <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
            {varGroups.length > 0 && (
              <p className="rounded-lg bg-indigo-50 px-2.5 py-1.5 text-[10px] text-indigo-700 dark:bg-indigo-950/30 dark:text-indigo-300">
                Kisi bhi input box par click karein — <b>Pick Data</b> bilkul bagal mein open hoga.
              </p>
            )}

            {(def?.config_schema ?? [])
              .filter((f) => fieldVisible(f, step.config ?? {}))
              .map((f) => renderField(step, f, varGroups))}

            {/* Webhook Endpoint & Live Catch Preview */}
            {(step.module_slug === 'webhook_trigger' || step.module_slug === 'schedule_trigger') && (
              <div className="space-y-2.5 rounded-2xl border border-dashed border-indigo-400/50 bg-indigo-50/50 p-3 dark:bg-indigo-950/20">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                    Webhook URL
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[9px] font-semibold ${
                      listening
                        ? 'animate-pulse bg-amber-500/20 text-amber-600'
                        : isActive
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : 'bg-slate-500/15 text-slate-500'
                    }`}
                  >
                    {listening ? 'Waiting...' : isActive ? '24/7 Live' : 'Paused (Catching)'}
                  </span>
                </div>

                {webhookUrl ? (
                  <div className="flex gap-1.5">
                    <input
                      readOnly
                      value={webhookUrl}
                      className="flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1 font-mono text-[10px] dark:border-slate-700 dark:bg-slate-950"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(webhookUrl);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 1500);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-[10px] font-medium text-white dark:bg-slate-100 dark:text-slate-900"
                    >
                      {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                    </button>
                  </div>
                ) : (
                  <p className="text-[10px] text-slate-500">Click Save / Wait for New Data for URL.</p>
                )}

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      listening ? void cancelWaitingForNewData() : void startWaitingForNewData()
                    }
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[10px] font-semibold ${
                      listening ? 'bg-amber-500 text-white' : 'bg-indigo-600 text-white'
                    }`}
                  >
                    <Radio className={`h-3 w-3 ${listening ? 'animate-pulse' : ''}`} />
                    {listening ? 'Cancel' : 'Wait New Data'}
                  </button>
                  {activeCaughtPayload && (
                    <>
                      <button
                        type="button"
                        disabled={testing}
                        onClick={() => void runInlineTest(activeCaughtPayload)}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300"
                      >
                        <Play className="h-3 w-3" /> Run Existing
                      </button>
                      <button
                        type="button"
                        onClick={() => void saveWorkflow({ clearCaughtData: true, silentRedirect: true })}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2 py-1.5 text-[10px] text-slate-500 dark:border-slate-700"
                      >
                        <RotateCcw className="h-3 w-3" />
                      </button>
                    </>
                  )}
                </div>

                {activeCaughtPayload && (
                  <div className="space-y-1.5 rounded-xl border border-emerald-500/30 bg-white/80 p-2 dark:bg-slate-950/80">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400">
                        Caught Data {modeMeta ? `· ${modeMeta.label}` : ''}
                      </span>
                      {captureDropdownOptions.length > 1 && (
                        <div className="w-full pt-1">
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
                      <div className="flex flex-wrap gap-1">
                        {caughtFieldsPreview.slice(0, 14).map((f) => {
                          const isC = copiedField === f.path;
                          return (
                            <button
                              key={f.path}
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(`{{${f.path}}}`);
                                setCopiedField(f.path);
                                setTimeout(() => setCopiedField(null), 1000);
                              }}
                              className="rounded border border-indigo-500/25 bg-indigo-500/10 px-1.5 py-0.5 font-mono text-[9px] text-indigo-700 dark:text-indigo-300"
                            >
                              {isC ? 'Copied!' : f.path}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    <pre className="max-h-24 overflow-auto rounded bg-slate-950 p-2 text-[9px] text-emerald-300">
                      {JSON.stringify(activeCaughtPayload, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            )}

            {/* Router / Switch External Wire Rules (NO nested module boxes inside!) */}
            {isRouter && (
              <div className="space-y-2.5 rounded-2xl border border-amber-400/40 bg-amber-50/40 p-3 dark:bg-amber-950/10">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                    <GitBranch className="h-3.5 w-3.5" /> Elastic Wires ({step.branches?.length ?? 0})
                  </span>
                  <button
                    type="button"
                    onClick={() => addBranch(step)}
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2 py-1 text-[10px] font-semibold text-white"
                  >
                    <Plus className="h-3 w-3" /> Add Wire
                  </button>
                </div>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  Har route ke liye bahar elastic wire + <b>+ Add Module</b> socket canvas par hai. Drag karke kahin bhi move karein!
                </p>

                <div className="space-y-2.5">
                  {(step.branches ?? []).map((br) => {
                    const isFocused = focusBranchId === br.id;
                    return (
                      <div
                        key={br.id}
                        className={`space-y-2 rounded-xl border bg-white p-2.5 dark:bg-slate-950/80 ${
                          isFocused
                            ? 'border-amber-500 ring-2 ring-amber-500/25'
                            : 'border-amber-300/60 dark:border-amber-800/50'
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <input
                            value={br.label}
                            onChange={(e) => updateBranch(step.id, br.id, { label: e.target.value })}
                            className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900"
                          />
                          <button
                            type="button"
                            onClick={() => deleteBranch(step.id, br.id)}
                            className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                            title="Delete wire"
                          >
                            <Trash2 className="h-3 w-3" />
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
                                <div key={cIdx} className="space-y-1 rounded-lg border border-slate-200 p-1.5 dark:border-slate-800">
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
                                    placeholder="{{file_type}}"
                                    className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[10px] outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900"
                                  />
                                  <div className="flex gap-1">
                                    <CustomSelect
                                      compact
                                      searchable
                                      className="flex-1 min-w-[115px]"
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
                                        className="w-24 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900"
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
                              className="text-[10px] font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                            >
                              + Add Filter Rule
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Split / Iterator Note */}
            {isSplit && (
              <div className="rounded-xl border border-yellow-400/50 bg-yellow-50/40 p-2.5 text-[10px] text-yellow-800 dark:bg-yellow-950/15 dark:text-yellow-300">
                Loop steps bahar canvas par <b>Loop</b> elastic wire ke through add aur drag honge.
              </div>
            )}

            {/* Collapsible Advanced Logic: Retry, Continue on Error, Notes */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-950/50">
              <button
                type="button"
                onClick={() => setShowAdvancedLogic((v) => !v)}
                className="flex w-full items-center justify-between px-3 py-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300"
              >
                <span className="inline-flex items-center gap-1.5">
                  <StickyNote className="h-3.5 w-3.5 text-indigo-500" />
                  Advanced Logic (Retry / Error / Note)
                </span>
                <span className="text-[10px] text-slate-400">{showAdvancedLogic ? 'Hide' : 'Show'}</span>
              </button>
              {showAdvancedLogic && (
                <div className="space-y-2.5 border-t border-slate-200 p-3 dark:border-slate-800">
                  <div>
                    <label className="mb-1 block text-[10px] font-semibold text-slate-500">
                      Auto Retry on Failure
                    </label>
                    <CustomSelect
                      compact
                      value={String(step.retry_count ?? 0)}
                      onChange={(v) => updateStepMeta(step.id, { retry_count: Number(v) })}
                      options={RETRY_OPTIONS}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => updateStepMeta(step.id, { continue_on_error: !step.continue_on_error })}
                    className="flex items-center gap-2 text-[11px] font-medium"
                  >
                    <span
                      className={`h-4 w-7 rounded-full p-0.5 transition ${
                        step.continue_on_error ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-700'
                      }`}
                    >
                      <span
                        className={`block h-3 w-3 rounded-full bg-white transition-transform ${
                          step.continue_on_error ? 'translate-x-3' : 'translate-x-0'
                        }`}
                      />
                    </span>
                    Continue workflow even if this step fails
                  </button>
                  <div>
                    <label className="mb-1 block text-[10px] font-semibold text-slate-500">
                      Step Note / Comment
                    </label>
                    <textarea
                      rows={2}
                      value={step.note ?? ''}
                      onChange={(e) =>
                        setSteps((prev) =>
                          updateStepInTree(prev, step.id, (s) => ({ ...s, note: e.target.value }))
                        )
                      }
                      placeholder="Optional note for this module..."
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Pick Data Panel directly beside Settings card (NOT bottom-center!) */}
        {showPickPanel && activePickTarget && (
          <div ref={pickRef} style={{ width: pickW }} className="shrink-0">
            <PickDataPanel
              groups={varGroups}
              targetModuleTitle={stepTitle}
              targetFieldLabel={activePickTarget.fieldLabel}
              onPick={insertTokenAtTarget}
              onClose={() => setActivePickTarget(null)}
              variant="side"
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-3 pb-10">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="min-w-[180px] flex-1">
          <label className="block text-[9px] font-semibold uppercase tracking-wide text-slate-400">
            Automation Name *
          </label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Video Auto-Post (FB + YouTube + Telegram)"
            className="w-full bg-transparent text-sm sm:text-base font-bold outline-none placeholder:text-slate-400"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Undo / Redo */}
          <button
            type="button"
            disabled={undoStack.length === 0}
            onClick={handleUndo}
            title="Undo"
            className="rounded-xl border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={redoStack.length === 0}
            onClick={handleRedo}
            title="Redo"
            className="rounded-xl border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>

          {/* Snap / Zoom / Auto Layout */}
          <button
            type="button"
            onClick={() => setSnapToGrid((v) => !v)}
            title="Toggle Snap to Grid"
            className={`rounded-xl border p-1.5 transition ${
              snapToGrid
                ? 'border-indigo-500/40 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300'
                : 'border-slate-200 text-slate-400 dark:border-slate-700'
            }`}
          >
            <Grid3x3 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))))}
            title="Zoom Out"
            className="rounded-xl border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            title="Reset Zoom"
            className="rounded-xl border border-slate-200 px-2 py-1 text-[10px] font-bold text-slate-600 dark:border-slate-700 dark:text-slate-300"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.1).toFixed(2))))}
            title="Zoom In"
            className="rounded-xl border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={steps.length === 0}
            onClick={() => commitSteps((prev) => autoLayoutSteps(prev, true))}
            title="Auto Layout (Tidy wires & nodes)"
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <LayoutGrid className="h-3.5 w-3.5" /> Tidy
          </button>

          <button
            type="button"
            onClick={() => setIsActive((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ${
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
            {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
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

      {/* Inline Run Choice Bar */}
      {showInlineDataChoice && activeCaughtPayload && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-indigo-500/40 bg-indigo-50/70 p-3 dark:bg-indigo-950/30">
          <div className="text-xs">
            <p className="font-bold text-indigo-700 dark:text-indigo-300">
              Caught data ready ({formatShortTime(lastReceivedAt) || 'latest'})
            </p>
            <p className="text-[11px] text-slate-500">
              Results seedha har module aur elastic wire par Green / Red glow ke saath dikhenge.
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
            <button type="button" onClick={() => setShowInlineDataChoice(false)} className="p-1 text-slate-400">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Inline JSON Test Box */}
      {showInlineJsonEditor && (
        <div className="space-y-2 rounded-2xl border border-indigo-500/40 bg-white p-3.5 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold">Custom Test Payload JSON</p>
            <button type="button" onClick={() => setShowInlineJsonEditor(false)}>
              <X className="h-4 w-4 text-slate-400" />
            </button>
          </div>
          <textarea
            rows={4}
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
          className={`rounded-xl border px-4 py-2 text-xs font-medium ${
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

      {/* Alerts Override Panel */}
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
                  className={`h-4 w-7 rounded-full p-0.5 ${
                    alertConfig.auto_pause_on_failure ? 'bg-rose-500' : 'bg-slate-300 dark:bg-slate-700'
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
                  setAlertConfig((c) => ({ ...c, use_account_defaults: !c.use_account_defaults }))
                }
                className="flex items-center gap-2 text-xs text-slate-500"
              >
                <span
                  className={`h-4 w-7 rounded-full p-0.5 ${
                    alertConfig.use_account_defaults ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'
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

      {/* FREE-FORM DRAG CANVAS OR BLANK CANVAS */}
      {steps.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-slate-300 bg-white/70 px-6 py-20 text-center dark:border-slate-700 dark:bg-slate-900/50">
          <button
            type="button"
            onClick={() => setPickerTarget({ kind: 'root', insertIndex: 0, pos: { x: 80, y: 220 } })}
            className="flex h-20 w-20 items-center justify-center rounded-[26px] bg-indigo-600 text-white shadow-xl transition hover:scale-105 hover:bg-indigo-700"
          >
            <Plus className="h-8 w-8" />
          </button>
          <h2 className="mt-4 text-sm font-bold">Create Automation From Free-Form Canvas</h2>
          <p className="mt-1 max-w-md text-xs text-slate-500">
            Upar <b>Automation Name</b> likhein aur <b>+</b> dabakar pehla module add karein. Har module aur Router ke wires kahin bhi drag karke move ho sakte hain!
          </p>
          <button
            type="button"
            onClick={() => setPickerTarget({ kind: 'root', insertIndex: 0, pos: { x: 80, y: 220 } })}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" /> Select First Module
          </button>
        </div>
      ) : (
        <div
          ref={canvasViewportRef}
          onPointerMove={handleCanvasPointerMove}
          onPointerUp={handleCanvasPointerUp}
          onPointerCancel={handleCanvasPointerUp}
          className="relative h-[68vh] min-h-[500px] w-full overflow-auto rounded-3xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950"
        >
          {/* Hint Bar */}
          <div className="sticky left-3 top-3 z-20 inline-flex flex-wrap items-center gap-2 rounded-full border border-slate-200/80 bg-white/90 px-3 py-1 text-[10px] font-medium text-slate-600 shadow-sm backdrop-blur dark:border-slate-700/80 dark:bg-slate-900/90 dark:text-slate-300">
            <span>Drag any module or + socket to stretch elastic wires</span>
            <span className="text-slate-300 dark:text-slate-600">•</span>
            <span>Tap module for side Settings &amp; Pick Data</span>
          </div>

          {/* Virtual Scaled Coordinate Space */}
          <div
            style={{ width: canvasW * zoom, height: canvasH * zoom }}
            className="relative"
          >
            <div
              style={{
                width: canvasW,
                height: canvasH,
                transform: `scale(${zoom})`,
                transformOrigin: '0 0',
              }}
              className="absolute left-0 top-0 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:20px_20px] dark:bg-[radial-gradient(#334155_1px,transparent_1px)]"
            >
              {/* Elastic SVG Wires Layer */}
              <svg
                width={canvasW}
                height={canvasH}
                className="pointer-events-none absolute inset-0 overflow-visible"
              >
                <defs>
                  <marker id="sf-arrow-idle" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#94a3b8" />
                  </marker>
                  <marker id="sf-arrow-branch" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#f59e0b" />
                  </marker>
                  <marker id="sf-arrow-success" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#10b981" />
                  </marker>
                  <marker id="sf-arrow-failed" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#f43f5e" />
                  </marker>
                  <marker id="sf-arrow-running" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#6366f1" />
                  </marker>
                </defs>

                {wires.map((w) => {
                  const bez = computeElasticBezier(w.x1, w.y1, w.x2, w.y2);
                  const stroke =
                    w.status === 'success'
                      ? '#10b981'
                      : w.status === 'failed'
                        ? '#f43f5e'
                        : w.status === 'running'
                          ? '#6366f1'
                          : w.kind === 'branch'
                            ? '#f59e0b'
                            : w.kind === 'child'
                              ? '#eab308'
                              : '#94a3b8';
                  const marker =
                    w.status === 'success'
                      ? 'url(#sf-arrow-success)'
                      : w.status === 'failed'
                        ? 'url(#sf-arrow-failed)'
                        : w.status === 'running'
                          ? 'url(#sf-arrow-running)'
                          : w.kind === 'branch'
                            ? 'url(#sf-arrow-branch)'
                            : 'url(#sf-arrow-idle)';
                  return (
                    <g key={w.key}>
                      <path
                        d={bez.d}
                        fill="none"
                        stroke={stroke}
                        strokeWidth={w.status === 'idle' ? 3 : 4}
                        strokeDasharray={w.status === 'running' ? '8 6' : w.kind === 'branch' ? '0' : '0'}
                        markerEnd={marker}
                        strokeLinecap="round"
                      />
                    </g>
                  );
                })}
              </svg>

              {/* Wire Midpoint Interactive Pills (Route filter / Insert +) */}
              {wires.map((w) => {
                if (!w.label && !w.onInsertClick) return null;
                const bez = computeElasticBezier(w.x1, w.y1, w.x2, w.y2);
                return (
                  <div
                    key={`mid_${w.key}`}
                    style={{ left: bez.midX, top: bez.midY, transform: 'translate(-50%, -50%)' }}
                    className="absolute z-10 flex items-center gap-1"
                  >
                    {w.label && (
                      <button
                        type="button"
                        onClick={w.onLabelClick}
                        className="rounded-full border border-amber-400 bg-white px-2.5 py-0.5 text-[10px] font-bold text-amber-700 shadow-sm transition hover:scale-105 hover:bg-amber-50 dark:bg-slate-900 dark:text-amber-300"
                        title="Edit route filter"
                      >
                        {w.label}
                      </button>
                    )}
                    {w.onInsertClick && (
                      <button
                        type="button"
                        onClick={w.onInsertClick}
                        className="flex h-6 w-6 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-500 shadow-sm transition hover:scale-110 hover:border-indigo-500 hover:bg-indigo-600 hover:text-white dark:border-slate-600 dark:bg-slate-900"
                        title="Insert module on this wire"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}

              {/* Draggable Rounded-Square Module Nodes */}
              {renderedNodes.map(({ key, step, index, size }) => {
                const def = moduleMap.get(step.module_slug);
                const Icon = getModuleIcon(def?.icon);
                const isTrigger = def?.category === 'trigger';
                const isSelected = activeStepId === step.id;
                const runEntry = stepStatusMap[step.id];
                const runStatus = testing ? 'running' : runEntry?.status ?? null;
                const p = step.position ?? { x: 80, y: 220 };
                const title = step.config?.webhook_name || step.config?.trigger_name || def?.name || step.label;
                const innerSize = Math.round(size * 0.74);

                const ringClass =
                  runStatus === 'success'
                    ? 'border-[3px] border-emerald-500 ring-4 ring-emerald-500/25 shadow-lg shadow-emerald-500/20'
                    : runStatus === 'failed'
                      ? 'border-[3px] border-rose-500 ring-4 ring-rose-500/30 shadow-lg shadow-rose-500/25'
                      : runStatus === 'running'
                        ? 'border-[3px] border-indigo-500 ring-4 ring-indigo-500/25 animate-pulse'
                        : isSelected
                          ? 'border-[3px] border-indigo-500 ring-4 ring-indigo-500/25 shadow-xl shadow-indigo-500/20'
                          : runStatus === 'skipped'
                            ? 'border-2 border-dashed border-amber-400/70'
                            : 'border-2 border-slate-200 hover:border-indigo-400 dark:border-slate-700 dark:hover:border-indigo-500';

                return (
                  <div
                    key={key}
                    style={{ left: p.x, top: p.y, width: size }}
                    className={`absolute flex flex-col items-center ${isSelected ? 'z-30' : 'z-20'}`}
                  >
                    <button
                      type="button"
                      onPointerDown={(e) => startNodeDrag(e, step)}
                      style={{ width: size, height: size, touchAction: 'none' }}
                      className={`relative flex cursor-grab items-center justify-center rounded-[26px] bg-white transition-shadow active:cursor-grabbing dark:bg-slate-900 ${ringClass} ${
                        step.disabled ? 'opacity-50 grayscale' : ''
                      }`}
                      title={`Drag to move or tap to configure ${title}`}
                    >
                      <div
                        style={{
                          width: innerSize,
                          height: innerSize,
                          backgroundColor: def?.color || '#6366f1',
                        }}
                        className="pointer-events-none flex items-center justify-center rounded-[20px] text-white shadow-inner"
                      >
                        <Icon className={size >= NODE_SIZE ? 'h-8 w-8' : 'h-7 w-7'} />
                      </div>

                      {/* Step Index */}
                      <span className="pointer-events-none absolute -left-2 -top-2 flex h-6 min-w-[24px] items-center justify-center rounded-full border-2 border-white bg-slate-900 px-1 text-[10px] font-bold text-white shadow dark:border-slate-950 dark:bg-slate-100 dark:text-slate-900">
                        {index + 1}
                      </span>

                      {/* Status Badge */}
                      {runStatus === 'success' && (
                        <span className="pointer-events-none absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white ring-2 ring-white dark:ring-slate-950">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        </span>
                      )}
                      {runStatus === 'failed' && (
                        <span className="pointer-events-none absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-rose-500 text-white ring-2 ring-white dark:ring-slate-950">
                          <XCircle className="h-3.5 w-3.5" />
                        </span>
                      )}
                      {runStatus === 'running' && (
                        <span className="pointer-events-none absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-white ring-2 ring-white dark:ring-slate-950">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        </span>
                      )}
                      {!runStatus && isTrigger && activeCaughtPayload && (
                        <span className="pointer-events-none absolute -right-2 -top-2 rounded-full bg-emerald-500 px-1.5 py-0.5 text-[9px] font-bold text-white ring-2 ring-white dark:ring-slate-950">
                          {capturedCount > 0 ? capturedCount : 'OK'}
                        </span>
                      )}
                      {step.note && (
                        <span
                          className="pointer-events-none absolute -left-2 -bottom-2 flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-white ring-2 ring-white dark:ring-slate-950"
                          title={step.note}
                        >
                          <StickyNote className="h-2.5 w-2.5" />
                        </span>
                      )}
                      {step.branches && step.branches.length > 0 && (
                        <span className="pointer-events-none absolute -bottom-2.5 rounded-full border border-amber-400 bg-amber-500 px-2 py-0.5 text-[9px] font-bold text-white shadow-sm">
                          {step.branches.length} wires
                        </span>
                      )}
                    </button>

                    <p className="pointer-events-none mt-2.5 w-[130px] line-clamp-2 text-center text-[11px] font-bold leading-tight text-slate-800 dark:text-slate-100">
                      {title}
                    </p>
                    <p className="pointer-events-none mt-0.5 w-[120px] truncate text-center text-[10px] text-slate-400">
                      {def?.app_name || def?.category || 'Module'}
                    </p>
                    {runEntry && !testing && (
                      <span
                        className={`pointer-events-none mt-0.5 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${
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
              })}

              {/* External Draggable "+ Add Module" Wire Sockets */}
              {renderedSockets.map((sock) => {
                const isBranch = sock.accent === 'branch';
                const isLoop = sock.accent === 'loop';
                const cls = isBranch
                  ? 'border-amber-400 bg-amber-50/90 text-amber-600 hover:bg-amber-500 hover:text-white dark:bg-amber-950/30 dark:text-amber-300'
                  : isLoop
                    ? 'border-yellow-500 bg-yellow-50/90 text-yellow-700 hover:bg-yellow-500 hover:text-white dark:bg-yellow-950/30 dark:text-yellow-300'
                    : 'border-indigo-400 bg-indigo-50/90 text-indigo-600 hover:bg-indigo-600 hover:text-white dark:bg-indigo-950/30 dark:text-indigo-300';

                return (
                  <div
                    key={sock.key}
                    style={{ left: sock.pos.x, top: sock.pos.y, width: SOCK_SIZE }}
                    className="absolute z-10 flex flex-col items-center"
                  >
                    <button
                      type="button"
                      style={{ width: SOCK_SIZE, height: SOCK_SIZE, touchAction: 'none' }}
                      onPointerDown={(e) => {
                        if (isBranch && sock.routerId && sock.branchId && sock.insertIndex === 0) {
                          startSocketDrag(e, sock.routerId, sock.branchId, sock.pos);
                        } else {
                          e.stopPropagation();
                        }
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isBranch && sock.routerId && sock.branchId && sock.insertIndex === 0) {
                          return; // Handled on pointer up (drag vs tap)
                        }
                        if (isBranch && sock.routerId && sock.branchId) {
                          setPickerTarget({
                            kind: 'branch',
                            routerId: sock.routerId,
                            branchId: sock.branchId,
                            insertIndex: sock.insertIndex,
                            pos: sock.pos,
                          });
                        } else if (isLoop && sock.parentStepId) {
                          setPickerTarget({
                            kind: 'children',
                            stepId: sock.parentStepId,
                            insertIndex: sock.insertIndex,
                            pos: sock.pos,
                          });
                        } else {
                          setPickerTarget({
                            kind: 'root',
                            insertIndex: sock.insertIndex,
                            pos: sock.pos,
                          });
                        }
                      }}
                      className={`flex flex-col items-center justify-center rounded-[22px] border-2 border-dashed shadow-sm transition ${cls} ${
                        isBranch && sock.insertIndex === 0 ? 'cursor-grab active:cursor-grabbing' : ''
                      }`}
                      title={sock.label}
                    >
                      <Plus className="h-6 w-6" />
                    </button>
                    <span className="pointer-events-none mt-1.5 w-[96px] text-center text-[10px] font-bold text-slate-500 dark:text-slate-400">
                      {sock.label}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Unscaled Overlay: Adjacent Settings Popup + Side-by-Side Pick Data */}
            {activeEntry && (
              <div className="pointer-events-none absolute inset-0">
                {renderAdjacentPopupOverlay(activeEntry)}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2-Step Rounded-Square Module Picker */}
      {pickerTarget && (
        <ModulePickerModal
          modules={modules}
          usageCounts={usageCounts}
          preferTriggersFirst={pickerTarget.kind === 'root' && pickerTarget.insertIndex === 0}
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
              <button onClick={() => setShowCloneModal(false)} className="rounded-xl border px-3 py-1.5 text-xs dark:border-slate-700">
                Cancel
              </button>
              <button onClick={() => void handleClone()} className="rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white">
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
              <button onClick={() => setShowDeleteModal(false)} className="rounded-xl border px-3 py-1.5 text-xs dark:border-slate-700">
                Cancel
              </button>
              <button onClick={() => void handleDelete()} className="rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white">
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
