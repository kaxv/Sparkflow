'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Activity, ArrowLeft, BellRing, BookmarkCheck, Braces, Check, CheckCircle2,
  Copy, Download, Eye, EyeOff, Files, GitBranch, Grid3x3, LayoutGrid, Link2,
  Loader2, Maximize2, Pencil, Play, Plus, Power, Radio, Redo2, RotateCcw,
  Save, Settings2, Sparkles, StickyNote, Trash2, Undo2, Unlink2, Upload,
  Webhook, X, XCircle, ZoomIn, ZoomOut,
} from 'lucide-react';
import { getModuleIcon } from '@/lib/icons';
import { flattenPayloadKeys } from '@/lib/template';
import type {
  AlertChannel, BranchCondition, ConditionOperator, ErrorHandlerStrategy,
  ManagedWebhook, ModuleDefinition, ModuleFieldSchema, RouterBranch,
  ScenarioSettings, StepPosition, StepTraceEntry, WebhookCaptureMode,
  WebhookCaptureRecord, Workflow, WorkflowAlertConfig, WorkflowStep,
} from '@/lib/types';
import { CustomMultiSelect, CustomSelect } from './CustomSelect';
import { ModulePickerModal } from './ModulePickerModal';
import { PickDataPanel, type VariableGroup } from './VariablePickerPopover';
import { useWorkspace } from './WorkspaceProvider';

const NODE_SIZE = 92;
const CHILD_SIZE = 84;
const SOCK_SIZE = 76;
const H_GAP = 240;
const V_GAP = 175;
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
  { label: 'Always Run', value: 'always', description: 'Send every bundle down this wire' },
  { label: 'Match ALL Rules (AND)', value: 'all', description: 'Every condition must match' },
  { label: 'Match ANY Rule (OR)', value: 'any', description: 'At least one condition matches' },
  { label: 'Fallback (If others fail)', value: 'fallback', description: 'Runs if no other route matched' },
];

const ALERT_CHANNELS: { label: string; value: AlertChannel }[] = [
  { label: 'Use Account Default (/alerts)', value: 'none' },
  { label: 'Telegram Alert Only', value: 'telegram' },
  { label: 'Email Alert Only (Gmail/SMTP)', value: 'email' },
  { label: 'Both (Telegram + Email)', value: 'both' },
];

const SCHEDULE_OPTIONS = [
  { value: 'instant', label: 'Instant (Webhook)' },
  { value: '15m', label: 'Every 15 minutes' },
  { value: '1h', label: 'Every hour' },
  { value: 'daily', label: 'Daily' },
  { value: 'cron', label: 'Custom Cron' },
];

const ERROR_STRATEGIES: { label: string; value: ErrorHandlerStrategy; description?: string }[] = [
  { label: 'Stop Scenario (Default)', value: 'stop', description: 'Halt execution & trigger alert' },
  { label: 'Ignore Error', value: 'ignore', description: 'Continue executing remaining modules' },
  { label: 'Resume with Fallback', value: 'resume', description: 'Continue and expose last_step_error' },
  { label: 'Retry (Auto Backoff)', value: 'retry', description: 'Retry up to 2–3 times before failing' },
  { label: 'Rollback Marker', value: 'rollback', description: 'Stop and flag incomplete execution' },
];

const RETRY_OPTIONS = [
  { label: '0 — No retry', value: '0' },
  { label: '1 retry (0.5s backoff)', value: '1' },
  { label: '2 retries (0.5s, 1s)', value: '2' },
  { label: '3 retries (0.5s, 1s, 1.5s)', value: '3' },
];

const CAPTURE_MODE_LABEL: Record<string, { label: string; cls: string }> = {
  live: { label: 'Live Detected', cls: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' },
  test_listen: { label: 'Newly Detected', cls: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300' },
  paused: { label: 'Caught While Paused', cls: 'bg-amber-500/15 text-amber-600 dark:text-amber-300' },
  manual_test: { label: 'Manual Test Data', cls: 'bg-sky-500/15 text-sky-600 dark:text-sky-300' },
  cloned: { label: 'Cloned Reference', cls: 'bg-slate-500/15 text-slate-500 dark:text-slate-300' },
};

function createStepFromModule(mod: ModuleDefinition, pos?: StepPosition): WorkflowStep {
  const config: Record<string, string> = {};
  for (const field of mod.config_schema ?? []) {
    if (field.default_value !== undefined) config[field.key] = field.default_value;
  }
  const basePos = pos ? { x: Math.round(pos.x), y: Math.round(pos.y) } : { x: 80, y: 220 };
  const step: WorkflowStep = {
    id: uid('step'),
    module_slug: mod.slug,
    label: mod.name,
    config,
    position: basePos,
    retry_count: 0,
    continue_on_error: false,
    error_strategy: 'stop',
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
  if (mod.slug === 'flow_split_iterator') step.children = [];
  return step;
}

function autoLayoutSteps(inputSteps: WorkflowStep[], forceReset = false): WorkflowStep[] {
  const layoutLinear = (list: WorkflowStep[], startX: number, baseY: number, isChild: boolean): { steps: WorkflowStep[]; maxX: number } => {
    let x = startX;
    const out: WorkflowStep[] = [];
    for (const s of list) {
      const copy: WorkflowStep = { ...s };
      const pos = !forceReset && copy.position ? copy.position : { x, y: baseY };
      copy.position = pos;
      let localMaxX = pos.x + (isChild ? CHILD_SIZE : NODE_SIZE);
      if (copy.branches && copy.branches.length > 0) {
        const startY = Math.max(50, pos.y - Math.round(((copy.branches.length - 1) * V_GAP) / 2));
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
          return { ...br, placeholder_pos: br.placeholder_pos ?? { x: bx, y: by }, steps: sub.steps };
        });
      }
      if (copy.children && copy.children.length > 0) {
        const sub = layoutLinear(copy.children, pos.x + H_GAP, pos.y + 130, true);
        localMaxX = Math.max(localMaxX, sub.maxX);
        copy.children = sub.steps;
      }
      out.push(copy);
      x = localMaxX + 140;
    }
    return { steps: out, maxX: x - 140 };
  };
  return layoutLinear(inputSteps, 70, 230, false).steps;
}

type PickerTarget =
  | { kind: 'root'; insertIndex: number; pos?: StepPosition }
  | { kind: 'branch'; routerId: string; branchId: string; insertIndex: number; pos?: StepPosition }
  | { kind: 'children'; stepId: string; insertIndex: number; pos?: StepPosition };

type UnlinkRef =
  | { kind: 'root'; splitIndex: number }
  | { kind: 'branch'; routerId: string; branchId: string; splitIndex: number }
  | { kind: 'children'; parentId: string; splitIndex: number };

interface ActivePickTarget {
  stepId: string;
  fieldKey: string;
  fieldLabel: string;
  isVariableMapper?: boolean;
  conditionRef?: { routerId: string; branchId: string; cIdx: number; part: 'field' | 'value' };
}

interface FoundStepEntry {
  step: WorkflowStep;
  index: number;
  siblings: WorkflowStep[];
  isRoot: boolean;
  isChild: boolean;
  isUnlinked?: boolean;
  parentStepId?: string;
  parentLabel?: string;
  branchId?: string;
  branchLabel?: string;
}

function findStepEntry(steps: WorkflowStep[], unlinked: WorkflowStep[], targetId: string): FoundStepEntry | null {
  for (let u = 0; u < unlinked.length; u++) {
    if (unlinked[u].id === targetId) {
      return { step: unlinked[u], index: u, siblings: unlinked, isRoot: false, isChild: false, isUnlinked: true };
    }
  }
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    if (s.id === targetId) return { step: s, index: i, siblings: steps, isRoot: true, isChild: false };
    if (s.branches) {
      for (const br of s.branches) {
        const bSteps = br.steps ?? [];
        for (let b = 0; b < bSteps.length; b++) {
          if (bSteps[b].id === targetId) {
            return { step: bSteps[b], index: b, siblings: bSteps, isRoot: false, isChild: true, parentStepId: s.id, parentLabel: s.label, branchId: br.id, branchLabel: br.label };
          }
          const nested = findStepEntry([bSteps[b]], [], targetId);
          if (nested) return nested;
        }
      }
    }
    if (s.children) {
      for (let c = 0; c < s.children.length; c++) {
        if (s.children[c].id === targetId) {
          return { step: s.children[c], index: c, siblings: s.children, isRoot: false, isChild: true, parentStepId: s.id, parentLabel: s.label, branchLabel: 'Loop Item' };
        }
        const nested = findStepEntry([s.children[c]], [], targetId);
        if (nested) return nested;
      }
    }
  }
  return null;
}

function updateStepInTree(steps: WorkflowStep[], targetId: string, updater: (s: WorkflowStep) => WorkflowStep): WorkflowStep[] {
  return steps.map((s) => {
    if (s.id === targetId) return updater(s);
    let next = s;
    if (s.branches) next = { ...next, branches: s.branches.map((br) => ({ ...br, steps: updateStepInTree(br.steps ?? [], targetId, updater) })) };
    if (next.children) next = { ...next, children: updateStepInTree(next.children, targetId, updater) };
    return next;
  });
}

function removeStepInTree(steps: WorkflowStep[], targetId: string): WorkflowStep[] {
  return steps
    .filter((s) => s.id !== targetId)
    .map((s) => ({
      ...s,
      branches: s.branches?.map((br) => ({ ...br, steps: removeStepInTree(br.steps ?? [], targetId) })),
      children: s.children ? removeStepInTree(s.children, targetId) : undefined,
    }));
}

function insertIntoBranch(steps: WorkflowStep[], routerId: string, branchId: string, insertIndex: number, newStep: WorkflowStep): WorkflowStep[] {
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

function insertIntoChildren(steps: WorkflowStep[], parentId: string, insertIndex: number, newStep: WorkflowStep): WorkflowStep[] {
  return updateStepInTree(steps, parentId, (parent) => {
    const copy = [...(parent.children ?? [])];
    copy.splice(insertIndex, 0, newStep);
    return { ...parent, children: copy };
  });
}

function countModuleUsage(steps: WorkflowStep[], counts: Record<string, number> = {}): Record<string, number> {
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
  return Array.isArray(field.show_if.equals) ? field.show_if.equals.includes(current) : current === field.show_if.equals;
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
  insertTarget?: PickerTarget;
  unlinkRef?: UnlinkRef;
}

interface RenderedNodeItem {
  key: string;
  step: WorkflowStep;
  index: number;
  isChild: boolean;
  isUnlinked?: boolean;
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
  kind: 'step' | 'socket' | 'unlinked';
  stepId?: string;
  routerId?: string;
  branchId?: string;
  startClientX: number;
  startClientY: number;
  origX: number;
  origY: number;
  moved: boolean;
  preSnapshot: { steps: WorkflowStep[]; unlinked: WorkflowStep[] };
}

export function WorkflowBuilder({
  modules,
  initialWorkflow,
}: {
  modules: ModuleDefinition[];
  initialWorkflow?: Workflow | null;
}) {
  const router = useRouter();
  const { pushToast, connections, addAuditLog, canEdit } = useWorkspace();
  const moduleMap = useMemo(() => new Map(modules.map((m) => [m.slug, m])), [modules]);

  // Step 1 Creation Gate when creating a brand-new scenario directly at /workflows/new
  const [metaConfirmed, setMetaConfirmed] = useState(Boolean(initialWorkflow?.id && initialWorkflow?.name));
  const [origin, setOrigin] = useState('');
  const [workflowId, setWorkflowId] = useState<string | null>(initialWorkflow?.id ?? null);
  const [webhookId, setWebhookId] = useState<string | null>(initialWorkflow?.webhook_id ?? null);
  const [webhookRefId, setWebhookRefId] = useState<string | null>(initialWorkflow?.webhook_ref_id ?? null);
  const [name, setName] = useState(initialWorkflow?.name ?? '');
  const [purpose, setPurpose] = useState(initialWorkflow?.purpose ?? initialWorkflow?.description ?? '');
  const [schedule, setSchedule] = useState(initialWorkflow?.schedule ?? 'instant');
  const [isActive, setIsActive] = useState(initialWorkflow?.is_active ?? false);
  const [pausedReason, setPausedReason] = useState<string | null>(initialWorkflow?.paused_reason ?? null);
  const [settings, setSettings] = useState<ScenarioSettings>(
    initialWorkflow?.settings ?? { max_errors: 3, sequential_processing: false, data_retention_days: 30, allow_incomplete_storage: true }
  );
  const [scenarioNote, setScenarioNote] = useState(initialWorkflow?.description ?? '');

  const [steps, setSteps] = useState<WorkflowStep[]>(() => autoLayoutSteps(initialWorkflow?.steps ?? [], false));
  const [unlinkedSteps, setUnlinkedSteps] = useState<WorkflowStep[]>(() => initialWorkflow?.unlinked_steps ?? []);
  const stepsRef = useRef<WorkflowStep[]>(steps);
  const unlinkedRef = useRef<WorkflowStep[]>(unlinkedSteps);
  stepsRef.current = steps;
  unlinkedRef.current = unlinkedSteps;

  const [undoStack, setUndoStack] = useState<{ steps: WorkflowStep[]; unlinked: WorkflowStep[] }[]>([]);
  const [redoStack, setRedoStack] = useState<{ steps: WorkflowStep[]; unlinked: WorkflowStep[] }[]>([]);

  const [zoom, setZoom] = useState(1);
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [viewportW, setViewportW] = useState(1200);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'dirty' | 'saving'>('saved');

  // Managed User-Created Webhooks (fetched from Firestore /api/webhooks)
  const [userWebhooks, setUserWebhooks] = useState<ManagedWebhook[]>([]);
  const [webhookSetupModal, setWebhookSetupModal] = useState<{
    mode: 'create' | 'edit';
    pendingInsert?: PickerTarget;
    targetWebhook?: ManagedWebhook;
  } | null>(null);
  const [whNameInput, setWhNameInput] = useState('');
  const [whTypeInput, setWhTypeInput] = useState('custom_json');
  const [whBusy, setWhBusy] = useState(false);

  // Live Webhook Data + Saved (Pinned) Data
  const [listening, setListening] = useState(initialWorkflow?.is_listening_test ?? false);
  const [testPayload, setTestPayload] = useState<Record<string, unknown> | null>(initialWorkflow?.last_test_payload ?? null);
  const [savedPayload, setSavedPayload] = useState<Record<string, unknown> | null>(initialWorkflow?.saved_test_payload ?? null);
  const [savedPinned, setSavedPinned] = useState(Boolean(initialWorkflow?.saved_payload_pinned));
  const [savedAt, setSavedAt] = useState<string | null>(initialWorkflow?.saved_payload_at ?? null);
  const [lastReceivedAt, setLastReceivedAt] = useState<string | null>(initialWorkflow?.last_test_received_at ?? null);
  const [captureMode, setCaptureMode] = useState<WebhookCaptureMode | null>(initialWorkflow?.last_capture_mode ?? null);
  const [capturedCount, setCapturedCount] = useState<number>(Number(initialWorkflow?.captured_count || (initialWorkflow?.last_test_payload ? 1 : 0)));
  const [recentCaptures, setRecentCaptures] = useState<WebhookCaptureRecord[]>(initialWorkflow?.recent_webhook_payloads ?? []);
  const [selectedCaptureId, setSelectedCaptureId] = useState<string>('active');
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [stepOutputs, setStepOutputs] = useState<Record<string, Record<string, unknown>>>(initialWorkflow?.last_step_outputs ?? {});

  const [activeStepId, setActiveStepId] = useState<string | null>(null);
  const [focusBranchId, setFocusBranchId] = useState<string | null>(null);
  const [activePickTarget, setActivePickTarget] = useState<ActivePickTarget | null>(null);
  const [showAdvancedLogic, setShowAdvancedLogic] = useState(false);

  // Wire midpoint `+` popup state (Add a module OR Unlink)
  const [wireMenu, setWireMenu] = useState<{ wireKey: string; x: number; y: number; insertTarget?: PickerTarget; unlinkRef?: UnlinkRef } | null>(null);

  // Drawers & Modals
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showNotesModal, setShowNotesModal] = useState(false);
  const [showInspector, setShowInspector] = useState(false);
  const [showBlueprintModal, setShowBlueprintModal] = useState(false);
  const [blueprintImportText, setBlueprintImportText] = useState('');
  const [alertConfig, setAlertConfig] = useState<WorkflowAlertConfig>(
    initialWorkflow?.alert_config ?? {
      auto_pause_on_failure: true, channel: 'none', use_account_defaults: true,
      telegram_bot_token: '', telegram_chat_id: '', telegram_thread_id: '', email_to: '',
    }
  );
  const [showAlertsPanel, setShowAlertsPanel] = useState(false);

  const [testing, setTesting] = useState(false);
  const [stepStatusMap, setStepStatusMap] = useState<Record<string, StepTraceEntry>>({});
  const [lastTrace, setLastTrace] = useState<StepTraceEntry[]>([]);
  const [showInlineDataChoice, setShowInlineDataChoice] = useState(false);
  const [showInlineJsonEditor, setShowInlineJsonEditor] = useState(false);
  const [testJsonText, setTestJsonText] = useState(
    JSON.stringify(initialWorkflow?.saved_test_payload ?? initialWorkflow?.last_test_payload ?? { title: 'Sample Event', email: 'user@example.com', amount: 499 }, null, 2)
  );
  const [showOutputForStep, setShowOutputForStep] = useState<Record<string, boolean>>({});
  const [pickerTarget, setPickerTarget] = useState<PickerTarget | null>(null);
  const [revealMap, setRevealMap] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'info' | 'ok' | 'err'; text: string } | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const canvasViewportRef = useRef<HTMLDivElement>(null);
  const fieldRefs = useRef<Record<string, HTMLInputElement | HTMLTextAreaElement | null>>({});
  const caretMap = useRef<Record<string, { start: number; end: number }>>({});
  const dragRef = useRef<DragState | null>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const pickRef = useRef<HTMLDivElement>(null);
  const lastSeenTsRef = useRef<string | null>(initialWorkflow?.last_test_received_at ?? null);
  const wasListeningRef = useRef<boolean>(initialWorkflow?.is_listening_test ?? false);

  const usageCounts = useMemo(() => countModuleUsage([...steps, ...unlinkedSteps]), [steps, unlinkedSteps]);

  const loadUserWebhooks = useCallback(async () => {
    try {
      const res = await fetch('/api/webhooks');
      if (res.ok) {
        const list = (await res.json()) as ManagedWebhook[];
        if (Array.isArray(list)) setUserWebhooks(list);
      }
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    setOrigin(window.location.origin);
    if (window.innerWidth < 640) setZoom(0.8);
    void loadUserWebhooks();
    const updateWidth = () => {
      setViewportW(canvasViewportRef.current?.clientWidth || window.innerWidth);
    };
    updateWidth();
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, [loadUserWebhooks]);

  const selectedWebhook = useMemo(
    () => (webhookRefId ? userWebhooks.find((w) => w.id === webhookRefId) ?? null : null),
    [webhookRefId, userWebhooks]
  );

  // Sync webhook state when selected managed webhook receives new data
  useEffect(() => {
    if (!selectedWebhook) return;
    if (selectedWebhook.last_payload && selectedWebhook.last_received_at !== lastSeenTsRef.current) {
      lastSeenTsRef.current = selectedWebhook.last_received_at;
      setTestPayload(selectedWebhook.last_payload);
      setLastReceivedAt(selectedWebhook.last_received_at);
      setCapturedCount(selectedWebhook.captured_count || 1);
      setRecentCaptures(selectedWebhook.queue || []);
      setCaptureMode(selectedWebhook.is_detecting ? 'test_listen' : 'live');
      if (!selectedWebhook.saved_pinned) {
        setTestJsonText(JSON.stringify(selectedWebhook.last_payload, null, 2));
      }
      if (wasListeningRef.current && !selectedWebhook.is_detecting) setListening(false);
      pushToast('success', 'New Webhook Data Detected!', `${selectedWebhook.name} updated automatically.`);
    }
    if (selectedWebhook.saved_pinned && selectedWebhook.saved_payload) {
      setSavedPayload(selectedWebhook.saved_payload);
      setSavedPinned(true);
      setSavedAt(selectedWebhook.saved_at);
    }
    setListening(Boolean(selectedWebhook.is_detecting));
    wasListeningRef.current = Boolean(selectedWebhook.is_detecting);
  }, [selectedWebhook, pushToast]);

  // REAL-TIME AUTO-UPDATE (NO PAGE REFRESH): Firestore onSnapshot + 2.5s auto-poll fallback!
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
              saved_test_payload?: Record<string, unknown> | null;
              saved_payload_pinned?: boolean;
              last_capture_mode?: WebhookCaptureMode | null;
              captured_count?: number;
              recent_webhook_payloads?: WebhookCaptureRecord[];
              last_step_outputs?: Record<string, Record<string, unknown>> | null;
              is_listening_test?: boolean;
            };
            if (typeof data.is_listening_test === 'boolean') setListening(data.is_listening_test);
            if (typeof data.captured_count === 'number') setCapturedCount(data.captured_count);
            if (Array.isArray(data.recent_webhook_payloads)) setRecentCaptures(data.recent_webhook_payloads);
            if (data.last_step_outputs && typeof data.last_step_outputs === 'object') setStepOutputs(data.last_step_outputs);
            if (typeof data.saved_payload_pinned === 'boolean') setSavedPinned(data.saved_payload_pinned);
            if (data.saved_test_payload) setSavedPayload(data.saved_test_payload);

            if (data.last_test_payload) {
              const incomingTs = data.last_test_received_at ?? null;
              const isNew = Boolean(incomingTs && incomingTs !== lastSeenTsRef.current);
              setTestPayload(data.last_test_payload);
              setLastReceivedAt(incomingTs);
              setCaptureMode(data.last_capture_mode ?? null);
              if (isNew) {
                lastSeenTsRef.current = incomingTs;
                setSelectedCaptureId('active');
                if (!data.saved_payload_pinned) {
                  setTestJsonText(JSON.stringify(data.last_test_payload, null, 2));
                }
                setNotice({ kind: 'ok', text: 'New webhook data detected automatically! Click Save Data to keep using it across downstream modules.' });
                if (wasListeningRef.current && data.is_listening_test === false) setListening(false);
              }
            }
            wasListeningRef.current = Boolean(data.is_listening_test);
          },
          () => {}
        );
      } catch { /* ignore */ }
    })();
    return () => { active = false; unsub?.(); };
  }, [workflowId]);

  // Background polling every 2.5s whenever detecting or viewing a linked webhook (guarantees zero-refresh live updates even if Firestore client rules block!)
  useEffect(() => {
    if (!webhookRefId && !listening) return;
    const interval = setInterval(() => {
      if (webhookRefId) {
        void (async () => {
          try {
            const res = await fetch(`/api/webhooks/${webhookRefId}`);
            if (!res.ok) return;
            const fresh = (await res.json()) as ManagedWebhook;
            setUserWebhooks((prev) => {
              const idx = prev.findIndex((x) => x.id === fresh.id);
              if (idx === -1) return [fresh, ...prev];
              const copy = [...prev];
              copy[idx] = fresh;
              return copy;
            });
          } catch { /* ignore */ }
        })();
      }
      if (workflowId && listening) {
        void (async () => {
          try {
            const res = await fetch(`/api/workflows/${workflowId}`);
            if (!res.ok) return;
            const wf = (await res.json()) as Workflow;
            if (wf.last_test_received_at && wf.last_test_received_at !== lastSeenTsRef.current) {
              lastSeenTsRef.current = wf.last_test_received_at;
              setTestPayload(wf.last_test_payload);
              setLastReceivedAt(wf.last_test_received_at);
              setCapturedCount(Number(wf.captured_count || 1));
              setRecentCaptures(wf.recent_webhook_payloads ?? []);
              setCaptureMode(wf.last_capture_mode ?? 'test_listen');
              setListening(Boolean(wf.is_listening_test));
            }
          } catch { /* ignore */ }
        })();
      }
    }, 2500);
    return () => clearInterval(interval);
  }, [webhookRefId, workflowId, listening]);

  function commitGraph(nextSteps: WorkflowStep[], nextUnlinked: WorkflowStep[] = unlinkedRef.current) {
    setUndoStack((u) => [...u.slice(-24), { steps: cloneSteps(stepsRef.current), unlinked: cloneSteps(unlinkedRef.current) }]);
    setRedoStack([]);
    setSteps(nextSteps);
    setUnlinkedSteps(nextUnlinked);
    setSaveStatus('dirty');
  }

  function handleUndo() {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r.slice(-24), { steps: cloneSteps(stepsRef.current), unlinked: cloneSteps(unlinkedRef.current) }]);
    setUndoStack((u) => u.slice(0, -1));
    setSteps(prev.steps);
    setUnlinkedSteps(prev.unlinked);
    setSaveStatus('dirty');
  }

  function handleRedo() {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u.slice(-24), { steps: cloneSteps(stepsRef.current), unlinked: cloneSteps(unlinkedRef.current) }]);
    setRedoStack((r) => r.slice(0, -1));
    setSteps(next.steps);
    setUnlinkedSteps(next.unlinked);
    setSaveStatus('dirty');
  }

  // Close popups on outside click / Escape
  useEffect(() => {
    const onDocDown = (e: MouseEvent) => {
      const el = e.target as HTMLElement | null;
      if (!el) return;
      if (wireMenu && !el.closest('[data-wire-menu="true"]')) setWireMenu(null);
      if (
        activePickTarget &&
        !el.closest('[data-pick-data-panel="true"]') &&
        !el.closest('[data-custom-select="true"]') &&
        !el.closest('[data-pick-input="true"]') &&
        !el.closest('[data-pick-trigger="true"]')
      ) {
        setActivePickTarget(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (document.querySelector('[data-custom-select="true"] [role="listbox"]')) return;
        if (wireMenu) setWireMenu(null);
        else if (activePickTarget) setActivePickTarget(null);
        else setActiveStepId(null);
      }
    };
    document.addEventListener('mousedown', onDocDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDocDown); document.removeEventListener('keydown', onKey); };
  }, [activePickTarget, wireMenu]);

  const effectiveWebhookToken = selectedWebhook?.endpoint_token || webhookId || '';
  const webhookUrl =
    effectiveWebhookToken && origin
      ? `${origin}/api/webhook/${effectiveWebhookToken}`
      : effectiveWebhookToken
        ? `/api/webhook/${effectiveWebhookToken}`
        : '';

  // Active payload prefers SAVED (pinned) data for downstream flow!
  const activeFlowPayload = useMemo(() => {
    if (selectedCaptureId !== 'active' && selectedCaptureId !== 'saved') {
      const m = recentCaptures.find((r) => r.id === selectedCaptureId);
      if (m) return m.payload;
    }
    if (selectedCaptureId === 'saved' && savedPayload) return savedPayload;
    if (savedPinned && savedPayload) return savedPayload;
    return testPayload;
  }, [selectedCaptureId, recentCaptures, savedPinned, savedPayload, testPayload]);

  const caughtFieldsPreview = useMemo(() => {
    if (!activeFlowPayload) return [];
    const all = flattenPayloadKeys(activeFlowPayload);
    const userFields = all.filter((f) => !META_KEYS.has(f.path.split('.')[0]));
    return userFields.length > 0 ? userFields : all;
  }, [activeFlowPayload]);

  const activeEntry = useMemo(
    () => (activeStepId ? findStepEntry(steps, unlinkedSteps, activeStepId) : null),
    [steps, unlinkedSteps, activeStepId]
  );

  // Build Canvas Graph: Nodes, Elastic Wires, Midpoint `+` Buttons, Sockets & Minimap bounds
  const { canvasW, canvasH, wires, renderedNodes, renderedSockets } = useMemo(() => {
    let maxX = 1150;
    let maxY = 660;
    const wireList: WireDescriptor[] = [];
    const nodeList: RenderedNodeItem[] = [];
    const sockList: RenderedSocketItem[] = [];

    const edgeStatus = (targetId: string): WireDescriptor['status'] => {
      if (testing) return 'running';
      return stepStatusMap[targetId]?.status === 'success' ? 'success' : stepStatusMap[targetId]?.status === 'failed' ? 'failed' : 'idle';
    };

    const touchBounds = (x: number, y: number, w = NODE_SIZE, h = NODE_SIZE) => {
      maxX = Math.max(maxX, x + w + 560);
      maxY = Math.max(maxY, y + h + 440);
    };

    const collectList = (list: WorkflowStep[], isChild: boolean, parentRouterId?: string, branchObj?: RouterBranch, loopParentId?: string) => {
      const sz = isChild ? CHILD_SIZE : NODE_SIZE;
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        const p = s.position ?? { x: 80 + i * H_GAP, y: 230 };
        touchBounds(p.x, p.y, sz, sz);
        nodeList.push({ key: s.id, step: s, index: i, isChild, size: sz });

        if (i > 0) {
          const prev = list[i - 1];
          const pp = prev.position ?? { x: 80 + (i - 1) * H_GAP, y: 230 };
          const midPos = { x: Math.round((pp.x + p.x) / 2), y: Math.round((pp.y + p.y) / 2) };
          wireList.push({
            key: `chain_${prev.id}_${s.id}`,
            x1: pp.x + sz, y1: pp.y + sz / 2, x2: p.x, y2: p.y + sz / 2,
            status: edgeStatus(s.id),
            kind: isChild ? 'child' : 'root',
            insertTarget:
              isChild && parentRouterId && branchObj
                ? { kind: 'branch', routerId: parentRouterId, branchId: branchObj.id, insertIndex: i, pos: midPos }
                : loopParentId
                  ? { kind: 'children', stepId: loopParentId, insertIndex: i, pos: midPos }
                  : { kind: 'root', insertIndex: i, pos: midPos },
            unlinkRef:
              isChild && parentRouterId && branchObj
                ? { kind: 'branch', routerId: parentRouterId, branchId: branchObj.id, splitIndex: i }
                : loopParentId
                  ? { kind: 'children', parentId: loopParentId, splitIndex: i }
                  : { kind: 'root', splitIndex: i },
          });
        }

        // Router external elastic wires -> 2 separate "+ Add Module" sockets (outside Router!)
        if (s.branches && s.branches.length > 0) {
          const startY = Math.max(50, p.y - Math.round(((s.branches.length - 1) * V_GAP) / 2));
          s.branches.forEach((br, bIdx) => {
            const firstChild = (br.steps ?? [])[0];
            const defSock = br.placeholder_pos ?? { x: p.x + H_GAP, y: startY + bIdx * V_GAP };
            const targetPos = firstChild?.position ?? defSock;
            const targetSize = firstChild ? CHILD_SIZE : SOCK_SIZE;
            touchBounds(targetPos.x, targetPos.y, targetSize, targetSize);

            wireList.push({
              key: `rbr_${s.id}_${br.id}`,
              x1: p.x + sz, y1: p.y + sz / 2, x2: targetPos.x, y2: targetPos.y + targetSize / 2,
              status: firstChild ? edgeStatus(firstChild.id) : 'idle',
              kind: 'branch',
              label: `${br.label}${br.mode === 'always' ? '' : br.mode === 'fallback' ? ' · Else' : ` · ${br.conditions.length}`}`,
              onLabelClick: () => { setActivePickTarget(null); setFocusBranchId(br.id); setActiveStepId(s.id); },
              insertTarget: firstChild ? { kind: 'branch', routerId: s.id, branchId: br.id, insertIndex: 0, pos: { x: Math.round((p.x + targetPos.x) / 2), y: Math.round((p.y + targetPos.y) / 2) } } : undefined,
              unlinkRef: firstChild ? { kind: 'branch', routerId: s.id, branchId: br.id, splitIndex: 0 } : undefined,
            });

            if (br.steps && br.steps.length > 0) {
              collectList(br.steps, true, s.id, br);
              const last = br.steps[br.steps.length - 1];
              const lp = last.position ?? defSock;
              const endSock: StepPosition = { x: lp.x + CHILD_SIZE + 100, y: lp.y + Math.round((CHILD_SIZE - SOCK_SIZE) / 2) };
              touchBounds(endSock.x, endSock.y, SOCK_SIZE, SOCK_SIZE);
              wireList.push({ key: `br_end_${br.id}_${last.id}`, x1: lp.x + CHILD_SIZE, y1: lp.y + CHILD_SIZE / 2, x2: endSock.x, y2: endSock.y + SOCK_SIZE / 2, status: 'idle', kind: 'branch' });
              sockList.push({ key: `sock_end_${br.id}`, pos: endSock, label: 'Add Module', accent: 'branch', routerId: s.id, branchId: br.id, insertIndex: br.steps.length });
            } else {
              sockList.push({ key: `sock_empty_${s.id}_${br.id}`, pos: defSock, label: 'Add Module', accent: 'branch', routerId: s.id, branchId: br.id, insertIndex: 0 });
            }
          });
        }

        if (s.module_slug === 'flow_split_iterator') {
          if (s.children && s.children.length > 0) {
            const fc = s.children[0];
            const fcp = fc.position ?? { x: p.x + H_GAP, y: p.y + 130 };
            wireList.push({
              key: `loop_${s.id}_${fc.id}`, x1: p.x + sz, y1: p.y + sz / 2, x2: fcp.x, y2: fcp.y + CHILD_SIZE / 2,
              status: edgeStatus(fc.id), kind: 'child', label: 'Loop',
              insertTarget: { kind: 'children', stepId: s.id, insertIndex: 0, pos: { x: Math.round((p.x + fcp.x) / 2), y: Math.round((p.y + fcp.y) / 2) } },
              unlinkRef: { kind: 'children', parentId: s.id, splitIndex: 0 },
            });
            collectList(s.children, true, undefined, undefined, s.id);
            const lc = s.children[s.children.length - 1];
            const lcp = lc.position ?? fcp;
            const lEnd: StepPosition = { x: lcp.x + CHILD_SIZE + 96, y: lcp.y + Math.round((CHILD_SIZE - SOCK_SIZE) / 2) };
            touchBounds(lEnd.x, lEnd.y, SOCK_SIZE, SOCK_SIZE);
            wireList.push({ key: `loop_end_${s.id}_${lc.id}`, x1: lcp.x + CHILD_SIZE, y1: lcp.y + CHILD_SIZE / 2, x2: lEnd.x, y2: lEnd.y + SOCK_SIZE / 2, status: 'idle', kind: 'child' });
            sockList.push({ key: `sock_loop_end_${s.id}`, pos: lEnd, label: 'Add Module', accent: 'loop', parentStepId: s.id, insertIndex: s.children.length });
          } else {
            const lSock: StepPosition = { x: p.x + H_GAP, y: p.y + 130 };
            touchBounds(lSock.x, lSock.y, SOCK_SIZE, SOCK_SIZE);
            wireList.push({ key: `loop_sock_${s.id}`, x1: p.x + sz, y1: p.y + sz / 2, x2: lSock.x, y2: lSock.y + SOCK_SIZE / 2, status: 'idle', kind: 'child', label: 'Loop' });
            sockList.push({ key: `sock_loop_empty_${s.id}`, pos: lSock, label: 'Add Module', accent: 'loop', parentStepId: s.id, insertIndex: 0 });
          }
        }
      }
    };

    collectList(steps, false);

    // Floating Unlinked Nodes
    unlinkedSteps.forEach((us, uIdx) => {
      const p = us.position ?? { x: 160 + uIdx * 180, y: 460 };
      touchBounds(p.x, p.y, NODE_SIZE, NODE_SIZE);
      nodeList.push({ key: us.id, step: us, index: uIdx, isChild: false, isUnlinked: true, size: NODE_SIZE });
    });

    if (steps.length > 0) {
      const lastRoot = steps[steps.length - 1];
      const lp = lastRoot.position ?? { x: 80, y: 230 };
      if (!(lastRoot.branches && lastRoot.branches.length > 0)) {
        const endSock: StepPosition = { x: lp.x + NODE_SIZE + 125, y: lp.y + Math.round((NODE_SIZE - SOCK_SIZE) / 2) };
        touchBounds(endSock.x, endSock.y, SOCK_SIZE, SOCK_SIZE);
        wireList.push({ key: `root_end_${lastRoot.id}`, x1: lp.x + NODE_SIZE, y1: lp.y + NODE_SIZE / 2, x2: endSock.x, y2: endSock.y + SOCK_SIZE / 2, status: 'idle', kind: 'root' });
        sockList.push({ key: `sock_root_end_${lastRoot.id}`, pos: endSock, label: 'Add Module', accent: 'root', insertIndex: steps.length });
      }
    }

    return { canvasW: maxX, canvasH: maxY, wires: wireList, renderedNodes: nodeList, renderedSockets: sockList };
  }, [steps, unlinkedSteps, testing, stepStatusMap]);

  function getVariableGroupsBefore(targetStepId: string, rootList: WorkflowStep[] = steps): VariableGroup[] {
    const groups: VariableGroup[] = [];
    let found = false;
    const visit = (list: WorkflowStep[]) => {
      for (const s of list) {
        if (s.id === targetStepId) { found = true; return; }
        const def = moduleMap.get(s.module_slug);
        const isTrig = s.module_slug === 'webhook_trigger' || s.module_slug === 'schedule_trigger' || s.module_slug === 'manual_trigger';
        const liveOut = stepOutputs[s.id] || (isTrig ? activeFlowPayload : null);
        const itemMap = new Map<string, { token: string; label: string; preview?: string; type?: string }>();
        if (liveOut) {
          const fl = flattenPayloadKeys(liveOut);
          for (const fk of [...fl.filter((x) => !META_KEYS.has(x.path.split('.')[0])), ...fl.filter((x) => META_KEYS.has(x.path.split('.')[0]))]) {
            itemMap.set(fk.path, { token: `{{${fk.path}}}`, label: fk.path, preview: fk.preview, type: fk.valueType });
          }
        }
        for (const ofield of def?.output_fields ?? []) {
          if (!itemMap.has(ofield.key)) itemMap.set(ofield.key, { token: `{{${ofield.key}}}`, label: ofield.key, preview: ofield.label, type: ofield.type });
        }
        if (itemMap.size > 0) {
          groups.push({
            stepId: s.id,
            title: (isTrig && selectedWebhook?.name) || s.config?.webhook_name || s.label || def?.name || s.module_slug,
            icon: def?.icon || 'Blocks',
            color: def?.color || '#6366f1',
            items: Array.from(itemMap.values()),
          });
        }
        if (s.branches) {
          for (const br of s.branches) {
            if (JSON.stringify(br.steps ?? []).includes(`"${targetStepId}"`)) { visit(br.steps ?? []); if (found) return; }
          }
        }
        if (s.children && JSON.stringify(s.children).includes(`"${targetStepId}"`)) {
          groups.push({ stepId: `${s.id}_item`, title: `${s.label} (Loop Item)`, icon: 'Layers', color: '#ca8a04', items: [{ token: '{{item}}', label: 'item', type: 'any' }, { token: '{{item_index}}', label: 'item_index', type: 'number' }] });
          visit(s.children); if (found) return;
        }
      }
    };
    visit(rootList);
    return groups;
  }

  // Drag handlers (elastic wires bend smoothly live!)
  function startNodeDrag(e: React.PointerEvent, step: WorkflowStep, isUnlinked = false) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();
    const pos = step.position ?? { x: 80, y: 230 };
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* ignore */ }
    dragRef.current = {
      kind: isUnlinked ? 'unlinked' : 'step', stepId: step.id,
      startClientX: e.clientX, startClientY: e.clientY, origX: pos.x, origY: pos.y, moved: false,
      preSnapshot: { steps: cloneSteps(stepsRef.current), unlinked: cloneSteps(unlinkedRef.current) },
    };
  }

  function startSocketDrag(e: React.PointerEvent, routerId: string, branchId: string, pos: StepPosition) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* ignore */ }
    dragRef.current = {
      kind: 'socket', routerId, branchId,
      startClientX: e.clientX, startClientY: e.clientY, origX: pos.x, origY: pos.y, moved: false,
      preSnapshot: { steps: cloneSteps(stepsRef.current), unlinked: cloneSteps(unlinkedRef.current) },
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
      setSteps((prev) => updateStepInTree(prev, d.stepId!, (s) => ({ ...s, position: { x: nx, y: ny } })));
    } else if (d.kind === 'unlinked' && d.stepId) {
      setUnlinkedSteps((prev) => prev.map((s) => (s.id === d.stepId ? { ...s, position: { x: nx, y: ny } } : s)));
    } else if (d.kind === 'socket' && d.routerId && d.branchId) {
      setSteps((prev) => updateStepInTree(prev, d.routerId!, (s) => ({
        ...s, branches: (s.branches ?? []).map((br) => (br.id === d.branchId ? { ...br, placeholder_pos: { x: nx, y: ny } } : br)),
      })));
    }
  }

  function handleCanvasPointerUp(e: React.PointerEvent) {
    const d = dragRef.current;
    if (!d) return;
    try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId); } catch { /* ignore */ }
    dragRef.current = null;
    if (d.moved) {
      setUndoStack((u) => [...u.slice(-24), d.preSnapshot]);
      setRedoStack([]);
      setSaveStatus('dirty');
      return;
    }
    if ((d.kind === 'step' || d.kind === 'unlinked') && d.stepId) {
      setFocusBranchId(null);
      setActivePickTarget(null);
      setActiveStepId((prev) => (prev === d.stepId ? null : d.stepId!));
      setTimeout(() => popupRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' }), 60);
    } else if (d.kind === 'socket' && d.routerId && d.branchId) {
      setActiveStepId(null);
      setPickerTarget({ kind: 'branch', routerId: d.routerId, branchId: d.branchId, insertIndex: 0, pos: { x: d.origX, y: d.origY } });
    }
  }

  // Unlink two connected modules cleanly -> moves downstream node(s) into unlinkedSteps floating freely!
  function handleUnlinkWire(ref: UnlinkRef) {
    setWireMenu(null);
    let detached: WorkflowStep[] = [];
    let nextSteps = cloneSteps(stepsRef.current);

    if (ref.kind === 'root') {
      detached = nextSteps.slice(ref.splitIndex);
      nextSteps = nextSteps.slice(0, ref.splitIndex);
    } else if (ref.kind === 'branch') {
      nextSteps = updateStepInTree(nextSteps, ref.routerId, (router) => ({
        ...router,
        branches: (router.branches ?? []).map((br) => {
          if (br.id !== ref.branchId) return br;
          detached = (br.steps ?? []).slice(ref.splitIndex);
          return { ...br, steps: (br.steps ?? []).slice(0, ref.splitIndex) };
        }),
      }));
    } else if (ref.kind === 'children') {
      nextSteps = updateStepInTree(nextSteps, ref.parentId, (parent) => {
        detached = (parent.children ?? []).slice(ref.splitIndex);
        return { ...parent, children: (parent.children ?? []).slice(0, ref.splitIndex) };
      });
    }

    if (detached.length === 0) return;
    const shifted = detached.map((ds, i) => ({
      ...ds,
      position: { x: (ds.position?.x ?? 260) + 20 + i * 140, y: (ds.position?.y ?? 300) + 120 },
    }));
    commitGraph(nextSteps, [...unlinkedRef.current, ...shifted]);
    pushToast('info', 'Modules Unlinked', `${shifted.length} module(s) detached. Click the node to re-link or delete.`);
  }

  function relinkStepToEnd(stepId: string) {
    const found = unlinkedRef.current.find((u) => u.id === stepId);
    if (!found) return;
    const lastRoot = stepsRef.current[stepsRef.current.length - 1];
    const lp = lastRoot?.position ?? { x: 80, y: 230 };
    const placed: WorkflowStep = { ...found, position: { x: lp.x + H_GAP, y: lp.y } };
    commitGraph([...stepsRef.current, placed], unlinkedRef.current.filter((u) => u.id !== stepId));
    pushToast('success', 'Module Re-linked', `${placed.label} attached to end of scenario.`);
  }

  // Webhook Name-First Selection / Creation Flow
  function handleSelectModule(mod: ModuleDefinition) {
    if (!pickerTarget) return;
    if (mod.slug === 'webhook_trigger') {
      setWhNameInput('');
      setWhTypeInput('custom_json');
      setWebhookSetupModal({ mode: 'create', pendingInsert: pickerTarget });
      setPickerTarget(null);
      return;
    }
    finishInsertModule(mod, pickerTarget);
  }

  function finishInsertModule(mod: ModuleDefinition, target: PickerTarget, webhookMeta?: { refId: string; name: string; type: string }) {
    const defaultPos = target.pos ?? { x: 80 + steps.length * H_GAP, y: 230 };
    const newStep = createStepFromModule(mod, defaultPos);
    if (webhookMeta) {
      newStep.config = { ...newStep.config, webhook_name: webhookMeta.name, webhook_type: webhookMeta.type };
      newStep.label = webhookMeta.name;
      setWebhookRefId(webhookMeta.refId);
    }

    let next: WorkflowStep[];
    if (target.kind === 'root') {
      const c = [...stepsRef.current];
      c.splice(target.insertIndex, 0, newStep);
      next = c;
    } else if (target.kind === 'branch') {
      next = insertIntoBranch(stepsRef.current, target.routerId, target.branchId, target.insertIndex, newStep);
    } else {
      next = insertIntoChildren(stepsRef.current, target.stepId, target.insertIndex, newStep);
    }

    commitGraph(next, unlinkedRef.current);
    setPickerTarget(null);
    setActivePickTarget(null);
    setFocusBranchId(null);
    const isRouterMod =
      mod.slug === 'flow_router' ||
      mod.slug === 'flow_switch' ||
      mod.slug.toLowerCase().includes('router');
    if (isRouterMod) {
      setActiveStepId(null);
    } else {
      setActiveStepId(newStep.id);
      setTimeout(() => popupRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' }), 80);
    }
  }

  async function submitWebhookSetup(e: React.FormEvent) {
    e.preventDefault();
    if (!whNameInput.trim()) {
      pushToast('error', 'Webhook name is required');
      return;
    }
    setWhBusy(true);
    try {
      if (webhookSetupModal?.mode === 'edit' && webhookSetupModal.targetWebhook) {
        const res = await fetch(`/api/webhooks/${webhookSetupModal.targetWebhook.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: whNameInput.trim(), webhook_type: whTypeInput }),
        });
        const updated = (await res.json()) as ManagedWebhook;
        if (res.ok) {
          setUserWebhooks((prev) => prev.map((w) => (w.id === updated.id ? updated : w)));
          setSteps((prev) => updateStepInTree(prev, activeStepId || '', (s) => (s.module_slug === 'webhook_trigger' ? { ...s, label: updated.name, config: { ...s.config, webhook_name: updated.name, webhook_type: updated.webhook_type } } : s)));
          pushToast('success', 'Webhook Updated', updated.name);
        }
        setWebhookSetupModal(null);
      } else {
        const res = await fetch('/api/webhooks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: whNameInput.trim(),
            webhook_type: whTypeInput,
            linked_workflow_id: workflowId,
            linked_workflow_name: name || null,
          }),
        });
        const created = (await res.json()) as ManagedWebhook;
        if (!res.ok) {
          pushToast('error', 'Failed to create webhook');
          setWhBusy(false);
          return;
        }
        setUserWebhooks((prev) => [created, ...prev]);
        setWebhookRefId(created.id);
        setWebhookId(created.endpoint_token);
        const modDef = moduleMap.get('webhook_trigger');
        if (webhookSetupModal?.pendingInsert && modDef) {
          finishInsertModule(modDef, webhookSetupModal.pendingInsert, { refId: created.id, name: created.name, type: created.webhook_type });
        } else if (activeStepId) {
          setSteps((prev) => updateStepInTree(prev, activeStepId, (s) => ({ ...s, label: created.name, config: { ...s.config, webhook_name: created.name, webhook_type: created.webhook_type } })));
        }
        pushToast('success', 'Webhook Created', `Ready to detect new data on "${created.name}".`);
        setWebhookSetupModal(null);
      }
    } finally {
      setWhBusy(false);
    }
  }

  async function selectExistingWebhookForNode(newHookId: string) {
    const hook = userWebhooks.find((w) => w.id === newHookId);
    if (!hook) return;
    setWebhookRefId(hook.id);
    setWebhookId(hook.endpoint_token);
    if (hook.saved_pinned && hook.saved_payload) {
      setSavedPayload(hook.saved_payload);
      setSavedPinned(true);
      setSavedAt(hook.saved_at);
    } else {
      setSavedPinned(false);
      setSavedPayload(null);
    }
    setTestPayload(hook.last_payload);
    setLastReceivedAt(hook.last_received_at);
    setRecentCaptures(hook.queue || []);
    setCapturedCount(hook.captured_count || 0);
    setListening(Boolean(hook.is_detecting));
    if (activeStepId) {
      setSteps((prev) => updateStepInTree(prev, activeStepId, (s) => ({ ...s, label: hook.name, config: { ...s.config, webhook_name: hook.name, webhook_type: hook.webhook_type } })));
    }
    setSaveStatus('dirty');
    pushToast('info', 'Webhook Switched', hook.name);
  }

  async function saveWebhookDataForDownstream() {
    const candidate = activeFlowPayload || testPayload;
    if (!candidate) { pushToast('warning', 'No detected data to save yet'); return; }
    const now = new Date().toISOString();
    setSavedPayload(candidate);
    setSavedPinned(true);
    setSavedAt(now);
    setSelectedCaptureId('saved');
    setTestJsonText(JSON.stringify(candidate, null, 2));

    if (webhookRefId) {
      await fetch(`/api/webhooks/${webhookRefId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ save_current_payload: true, saved_payload: candidate }),
      });
    }
    if (workflowId) {
      await fetch(`/api/workflows/${workflowId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ saved_test_payload: candidate, saved_payload_pinned: true }),
      });
    }
    addAuditLog('webhook.saved', selectedWebhook?.name || name || 'Webhook', 'Saved detected webhook data for downstream modules.');
    pushToast('success', 'Data Saved & Pinned!', 'This exact sample data will continue flowing to downstream modules.');
  }

  async function unpinSavedWebhookData() {
    setSavedPinned(false);
    setSavedPayload(null);
    setSavedAt(null);
    setSelectedCaptureId('active');
    if (webhookRefId) {
      await fetch(`/api/webhooks/${webhookRefId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clear_saved_payload: true }),
      });
    }
    if (workflowId) {
      await fetch(`/api/workflows/${workflowId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ saved_test_payload: null, saved_payload_pinned: false }),
      });
    }
    pushToast('info', 'Saved Data Unpinned', 'Now using latest incoming webhook payload.');
  }

  async function saveWorkflow(opts?: { enableListening?: boolean; clearCaughtData?: boolean; silentRedirect?: boolean }): Promise<Workflow | null> {
    if (!name.trim()) { setNotice({ kind: 'err', text: 'Please enter a Scenario Name first.' }); return null; }
    setSaving(true);
    setSaveStatus('saving');
    setNotice(null);
    const body = {
      name: name.trim(),
      purpose: purpose.trim(),
      description: scenarioNote.trim() || purpose.trim(),
      schedule,
      webhook_ref_id: webhookRefId,
      is_active: isActive,
      is_draft: steps.length === 0,
      steps,
      unlinked_steps: unlinkedSteps,
      settings,
      alert_config: alertConfig,
      saved_payload_pinned: savedPinned,
      saved_test_payload: savedPayload,
      ...(typeof opts?.enableListening === 'boolean' ? { is_listening_test: opts.enableListening } : {}),
      ...(opts?.clearCaughtData ? { clear_caught_data: true } : {}),
    };
    const res = workflowId
      ? await fetch(`/api/workflows/${workflowId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      : await fetch('/api/workflows', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = (await res.json().catch(() => ({}))) as Workflow & { error?: string };
    setSaving(false);
    if (!res.ok) {
      setSaveStatus('dirty');
      setNotice({ kind: 'err', text: data.error || 'Could not save scenario.' });
      return null;
    }
    setWorkflowId(data.id);
    if (!webhookRefId) setWebhookId(data.webhook_id);
    if (webhookRefId) {
      void fetch(`/api/webhooks/${webhookRefId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ linked_workflow_id: data.id, linked_workflow_name: data.name }),
      }).catch(() => {});
    }
    setIsActive(data.is_active);
    if (data.is_active) setPausedReason(null);
    setSaveStatus('saved');
    if (opts?.clearCaughtData) {
      setTestPayload(null); setLastReceivedAt(null); setCaptureMode(null); setCapturedCount(0); setRecentCaptures([]); setSelectedCaptureId('active'); lastSeenTsRef.current = null;
    }
    setNotice({
      kind: opts?.enableListening ? 'info' : 'ok',
      text: opts?.enableListening ? 'Detecting new data automatically (no page refresh needed)...' : opts?.clearCaughtData ? 'Detected data cleared.' : 'Scenario saved.',
    });
    if (!initialWorkflow && !opts?.silentRedirect && data.id) router.replace(`/scenarios/${data.id}/edit`);
    return data;
  }

  async function startDetectNewData() {
    setShowInlineDataChoice(false);
    setShowInlineJsonEditor(false);
    setListening(true);
    wasListeningRef.current = true;
    if (webhookRefId) {
      await fetch(`/api/webhooks/${webhookRefId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ is_detecting: true }) }).catch(() => {});
    }
    const saved = await saveWorkflow({ enableListening: true, silentRedirect: true });
    if (!saved) { setListening(false); wasListeningRef.current = false; }
  }

  async function stopDetectNewData() {
    setListening(false);
    wasListeningRef.current = false;
    if (webhookRefId) {
      await fetch(`/api/webhooks/${webhookRefId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ is_detecting: false }) }).catch(() => {});
    }
    if (workflowId) {
      await fetch(`/api/workflows/${workflowId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ is_listening_test: false }) }).catch(() => {});
    }
    setNotice({ kind: 'info', text: 'Detection stopped.' });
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
      try { payloadObj = JSON.parse((rawJsonOverride ?? testJsonText) || '{}') as Record<string, unknown>; }
      catch { setNotice({ kind: 'err', text: 'Invalid JSON syntax.' }); return; }
    }

    setTesting(true);
    setStepStatusMap({});
    setLastTrace([]);
    setNotice({ kind: 'info', text: 'Running scenario once...' });

    const res = await fetch(`/api/workflows/${saved.id}/test`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ payload: payloadObj }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean; errorMessage?: string; failedStepLabel?: string; durationMs?: number;
      stepOutputs?: Record<string, Record<string, unknown>>; trace?: StepTraceEntry[];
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
    setLastTrace(data.trace ?? []);
    setShowOutputForStep(expandOutputs);
    if (data.stepOutputs) setStepOutputs(data.stepOutputs);
    if (firstFailedId) { setActiveStepId(firstFailedId); setActivePickTarget(null); }

    setNotice({
      kind: res.ok ? 'ok' : 'err',
      text: res.ok ? `Run successful (${data.durationMs ?? 0} ms)! Click Inspector to view JSON bundles.` : `Failed at ${data.failedStepLabel || 'module'}: ${data.errorMessage || 'Error'}`,
    });
  }

  function exportBlueprint() {
    const bp = { name, purpose, schedule, settings, steps, unlinked_steps: unlinkedSteps };
    const blob = new Blob([JSON.stringify(bp, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(name || 'scenario').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-blueprint.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('success', 'Blueprint Exported');
  }

  function importBlueprint() {
    try {
      const parsed = JSON.parse(blueprintImportText) as { name?: string; purpose?: string; schedule?: string; steps?: WorkflowStep[]; unlinked_steps?: WorkflowStep[] };
      if (!Array.isArray(parsed.steps)) throw new Error('Missing steps array');
      if (parsed.name) setName(parsed.name);
      if (parsed.purpose) setPurpose(parsed.purpose);
      if (parsed.schedule) setSchedule(parsed.schedule);
      commitGraph(autoLayoutSteps(parsed.steps, false), parsed.unlinked_steps ?? []);
      setShowBlueprintModal(false);
      setBlueprintImportText('');
      pushToast('success', 'Blueprint Imported');
    } catch (err) {
      pushToast('error', 'Invalid Blueprint JSON', err instanceof Error ? err.message : undefined);
    }
  }

  function updateStepConfig(stepId: string, key: string, value: string) {
    setSaveStatus('dirty');
    setSteps((prev) => updateStepInTree(prev, stepId, (s) => ({ ...s, config: { ...s.config, [key]: value } })));
    setUnlinkedSteps((prev) => prev.map((s) => (s.id === stepId ? { ...s, config: { ...s.config, [key]: value } } : s)));
  }

  function updateStepMeta(stepId: string, patch: Partial<Pick<WorkflowStep, 'disabled' | 'note' | 'retry_count' | 'continue_on_error' | 'error_strategy' | 'connection_id'>>) {
    setSaveStatus('dirty');
    setSteps((prev) => updateStepInTree(prev, stepId, (s) => ({ ...s, ...patch })));
    setUnlinkedSteps((prev) => prev.map((s) => (s.id === stepId ? { ...s, ...patch } : s)));
  }

  function addBranch(routerStep: WorkflowStep) {
    const rp = routerStep.position ?? { x: 80, y: 230 };
    const count = routerStep.branches?.length ?? 0;
    const newBr: RouterBranch = {
      id: uid('br'), label: `Route ${count + 1}`, mode: 'all',
      conditions: [{ field: '{{file_type}}', operator: 'equals', value: 'video' }],
      placeholder_pos: { x: rp.x + H_GAP, y: Math.max(40, rp.y + (count - 1) * V_GAP + 60) },
      steps: [],
    };
    commitGraph(updateStepInTree(stepsRef.current, routerStep.id, (s) => ({ ...s, branches: [...(s.branches ?? []), newBr] })));
    setFocusBranchId(newBr.id);
  }

  function updateBranch(routerId: string, branchId: string, patch: Partial<RouterBranch>) {
    setSaveStatus('dirty');
    setSteps((prev) => updateStepInTree(prev, routerId, (s) => ({ ...s, branches: (s.branches ?? []).map((b) => (b.id === branchId ? { ...b, ...patch } : b)) })));
  }

  function deleteBranch(routerId: string, branchId: string) {
    commitGraph(updateStepInTree(stepsRef.current, routerId, (s) => ({ ...s, branches: (s.branches ?? []).filter((b) => b.id !== branchId) })));
    if (focusBranchId === branchId) setFocusBranchId(null);
  }

  function saveCaret(refKey: string, el: HTMLInputElement | HTMLTextAreaElement) {
    try { caretMap.current[refKey] = { start: el.selectionStart ?? el.value.length, end: el.selectionEnd ?? el.value.length }; }
    catch { caretMap.current[refKey] = { start: el.value.length, end: el.value.length }; }
  }

  function insertTokenAtTarget(token: string) {
    if (!activePickTarget) return;
    const { stepId, fieldKey, isVariableMapper, conditionRef } = activePickTarget;
    const refKey = conditionRef ? `${conditionRef.routerId}::${conditionRef.branchId}::${conditionRef.cIdx}::${conditionRef.part}` : `${stepId}::${fieldKey}`;
    const el = fieldRefs.current[refKey];
    const insertStr = (current: string, replaceIfEmpty: boolean) => {
      if (replaceIfEmpty && current.trim().length === 0) return { next: token, caret: token.length };
      const sc = caretMap.current[refKey];
      const start = sc ? Math.min(sc.start, current.length) : current.length;
      const end = sc ? Math.min(sc.end, current.length) : current.length;
      return { next: current.slice(0, start) + token + current.slice(end), caret: start + token.length };
    };
    let nextCaret = 0;
    if (conditionRef) {
      setSteps((prev) => updateStepInTree(prev, conditionRef.routerId, (s) => ({
        ...s,
        branches: (s.branches ?? []).map((br) => {
          if (br.id !== conditionRef.branchId) return br;
          const nextConds = [...br.conditions];
          const c = nextConds[conditionRef.cIdx];
          if (!c) return br;
          const res = insertStr((conditionRef.part === 'field' ? c.field : c.value) || '', conditionRef.part === 'field');
          nextCaret = res.caret;
          nextConds[conditionRef.cIdx] = conditionRef.part === 'field' ? { ...c, field: res.next } : { ...c, value: res.next };
          return { ...br, conditions: nextConds };
        }),
      })));
    } else {
      setSaveStatus('dirty');
      const upd = (s: WorkflowStep) => {
        const res = insertStr(s.config?.[fieldKey] ?? '', Boolean(isVariableMapper));
        nextCaret = res.caret;
        return { ...s, config: { ...s.config, [fieldKey]: res.next } };
      };
      setSteps((prev) => updateStepInTree(prev, stepId, upd));
      setUnlinkedSteps((prev) => prev.map((s) => (s.id === stepId ? upd(s) : s)));
    }
    caretMap.current[refKey] = { start: nextCaret, end: nextCaret };
    if (el) requestAnimationFrame(() => { try { el.focus(); el.setSelectionRange(nextCaret, nextCaret); } catch { /* ignore */ } });
  }

  // Step 1 Gate: New scenarios MUST enter Automation Name AND Purpose before adding modules!
  if (!metaConfirmed) {
    return (
      <div className="mx-auto flex min-h-[75vh] max-w-xl items-center justify-center px-4">
        <div className="w-full space-y-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-extrabold">Create Automation Scenario</h2>
              <p className="text-xs text-slate-500">Step 1: Enter the automation name and purpose before adding modules.</p>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Automation / Scenario Name <span className="text-rose-500">*</span></label>
              <input
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Shopify Order -> Sheets -> Slack"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Purpose / Description <span className="text-rose-500">*</span></label>
              <textarea
                rows={3}
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                placeholder="Describe what this automation should accomplish..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Trigger Schedule</label>
              <CustomSelect value={schedule} onChange={setSchedule} options={SCHEDULE_OPTIONS} />
            </div>
          </div>

          {notice?.kind === 'err' && <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-500">{notice.text}</p>}

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => router.push('/scenarios')} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium dark:border-slate-700">Cancel</button>
            <button
              type="button"
              onClick={() => {
                if (!name.trim()) { setNotice({ kind: 'err', text: 'Please enter an Automation Name.' }); return; }
                if (!purpose.trim()) { setNotice({ kind: 'err', text: 'Please describe the purpose of this automation.' }); return; }
                setNotice(null);
                setMetaConfirmed(true);
              }}
              className="rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Continue to Canvas
            </button>
          </div>
        </div>
      </div>
    );
  }

  function renderField(step: WorkflowStep, field: ModuleFieldSchema, varGroups: VariableGroup[]) {
    const val = step.config?.[field.key] ?? '';
    const revealKey = `${step.id}-${field.key}`;
    const revealed = Boolean(revealMap[revealKey]);
    const refKey = `${step.id}::${field.key}`;
    const supportsDataPick = ['text', 'textarea', 'url', 'variable_mapper', 'key_value', 'json', 'number'].includes(field.type);
    const isPickActive = activePickTarget?.stepId === step.id && activePickTarget?.fieldKey === field.key && !activePickTarget?.conditionRef;
    const triggerPick = () => {
      if (varGroups.length === 0) return;
      setActivePickTarget({ stepId: step.id, fieldKey: field.key, fieldLabel: field.label, isVariableMapper: field.type === 'variable_mapper' });
      setTimeout(() => pickRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' }), 50);
    };

    return (
      <div key={field.key} className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            {field.label} {field.required && <span className="text-rose-500">*</span>}
          </label>
          {supportsDataPick && varGroups.length > 0 && (
            <button
              type="button" data-pick-trigger="true"
              onClick={() => { if (isPickActive) setActivePickTarget(null); else { triggerPick(); fieldRefs.current[refKey]?.focus(); } }}
              className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold transition ${isPickActive ? 'border-indigo-500 bg-indigo-600 text-white' : 'border-indigo-500/30 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300'}`}
            >
              <Braces className="h-3 w-3" /> {isPickActive ? 'Open' : 'Pick Data'}
            </button>
          )}
        </div>
        {field.type === 'select' ? (
          <CustomSelect compact value={val} onChange={(v) => updateStepConfig(step.id, field.key, v)} options={field.options ?? []} placeholder={field.placeholder || 'Choose...'} searchable={(field.options?.length ?? 0) > 4} />
        ) : field.type === 'multi_select' ? (
          <CustomMultiSelect values={(() => { try { return val ? (JSON.parse(val) as string[]) : []; } catch { return []; } })()} onChange={(arr) => updateStepConfig(step.id, field.key, JSON.stringify(arr))} options={field.options ?? []} />
        ) : field.type === 'toggle' ? (
          <button type="button" onClick={() => updateStepConfig(step.id, field.key, val === 'true' ? 'false' : 'true')} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950">
            <span className={`h-4 w-7 rounded-full p-0.5 transition ${val === 'true' ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'}`}><span className={`block h-3 w-3 rounded-full bg-white transition-transform ${val === 'true' ? 'translate-x-3' : 'translate-x-0'}`} /></span>
            <span>{val === 'true' ? 'Enabled' : 'Disabled'}</span>
          </button>
        ) : field.type === 'password_encrypted' ? (
          <div className="relative">
            <input type={revealed ? 'text' : 'password'} value={val} onChange={(e) => updateStepConfig(step.id, field.key, e.target.value)} placeholder={field.placeholder} className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-3 pr-9 font-mono text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950" />
            <button type="button" onClick={() => setRevealMap((r) => ({ ...r, [revealKey]: !r[revealKey] }))} className="absolute right-2.5 top-2.5 text-slate-400">{revealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}</button>
          </div>
        ) : field.type === 'textarea' || field.type === 'json' || field.type === 'key_value' ? (
          <textarea
            ref={(el) => { fieldRefs.current[refKey] = el; }}
            data-pick-input={supportsDataPick ? 'true' : undefined}
            rows={field.type === 'json' ? 3 : 2} value={val}
            onFocus={(e) => { saveCaret(refKey, e.currentTarget); triggerPick(); }}
            onClick={(e) => { saveCaret(refKey, e.currentTarget); triggerPick(); }}
            onKeyUp={(e) => saveCaret(refKey, e.currentTarget)}
            onSelect={(e) => saveCaret(refKey, e.currentTarget)}
            onChange={(e) => { saveCaret(refKey, e.currentTarget); updateStepConfig(step.id, field.key, e.target.value); }}
            placeholder={field.placeholder}
            className={`w-full rounded-xl border bg-slate-50 px-3 py-2 text-xs outline-none dark:bg-slate-950 ${isPickActive ? 'border-indigo-500 ring-2 ring-indigo-500/20' : 'border-slate-200 focus:border-indigo-500 dark:border-slate-700'} ${field.type === 'json' || field.type === 'key_value' ? 'font-mono' : ''}`}
          />
        ) : (
          <input
            ref={(el) => { fieldRefs.current[refKey] = el; }}
            data-pick-input={supportsDataPick ? 'true' : undefined}
            type="text" inputMode={field.type === 'number' ? 'decimal' : undefined} value={val}
            onFocus={(e) => { saveCaret(refKey, e.currentTarget); triggerPick(); }}
            onClick={(e) => { saveCaret(refKey, e.currentTarget); triggerPick(); }}
            onKeyUp={(e) => saveCaret(refKey, e.currentTarget)}
            onSelect={(e) => saveCaret(refKey, e.currentTarget)}
            onChange={(e) => { saveCaret(refKey, e.currentTarget); updateStepConfig(step.id, field.key, e.target.value); }}
            placeholder={field.placeholder}
            className={`w-full rounded-xl border bg-slate-50 px-3 py-2 text-xs outline-none dark:bg-slate-950 ${isPickActive ? 'border-indigo-500 ring-2 ring-indigo-500/20' : 'border-slate-200 focus:border-indigo-500 dark:border-slate-700'}`}
          />
        )}
      </div>
    );
  }

  function renderAdjacentPopupOverlay(entry: FoundStepEntry) {
    const { step, index, isRoot, isUnlinked, branchLabel } = entry;
    const def = moduleMap.get(step.module_slug);
    const Icon = getModuleIcon(def?.icon);
    const isWebhook = step.module_slug === 'webhook_trigger';
    const isRouter = step.module_slug === 'flow_router' || step.module_slug === 'flow_switch';
    const varGroups = getVariableGroupsBefore(step.id);
    const modeMeta = captureMode ? CAPTURE_MODE_LABEL[captureMode] : null;
    const runEntry = stepStatusMap[step.id];
    const runStatus = testing ? 'running' : runEntry?.status ?? null;
    const outOpen = Boolean(showOutputForStep[step.id]);
    const showPickPanel = Boolean(activePickTarget) && activePickTarget?.stepId === step.id && varGroups.length > 0;
    const stepTitle = (isWebhook && selectedWebhook?.name) || step.config?.webhook_name || def?.name || step.label;

    const sz = entry.isChild ? CHILD_SIZE : NODE_SIZE;
    const rawPos = step.position ?? { x: 80, y: 230 };
    const nodeLeftPx = rawPos.x * zoom;
    const nodeTopPx = rawPos.y * zoom;
    const nodeSizePx = sz * zoom;

    const settingsW = Math.min(410, Math.max(300, viewportW - 36));
    const pickW = Math.min(315, Math.max(264, viewportW - 56));
    const clusterW = showPickPanel ? settingsW + 12 + pickW : settingsW;
    const scaledCanvasW = canvasW * zoom;
    const placeOnLeft = scaledCanvasW - (nodeLeftPx + nodeSizePx + 20) < settingsW && nodeLeftPx - 20 >= settingsW;
    const anchorLeft = placeOnLeft ? Math.max(12, nodeLeftPx - 18 - clusterW) : Math.max(12, nodeLeftPx + nodeSizePx + 18);
    const anchorTop = Math.max(12, Math.min(canvasH * zoom - 160, nodeTopPx - 14));

    const userHookOptions = userWebhooks.map((w) => ({
      value: w.id, label: w.name, description: `${w.webhook_type} · ${w.captured_count || 0} received`,
    }));

    const connOptions = [
      { value: '', label: 'Manual token / inline fields' },
      ...connections.map((c) => ({ value: c.id, label: `${c.name} (${c.appName})`, description: c.status })),
    ];

    return (
      <div
        ref={popupRef} data-node-settings="true" onPointerDown={(e) => e.stopPropagation()}
        style={{ left: anchorLeft, top: anchorTop }}
        className={`pointer-events-auto absolute z-40 flex items-start gap-3 ${placeOnLeft ? 'flex-row-reverse' : 'flex-row'}`}
      >
        <div
          style={{ width: settingsW }}
          className={`flex max-h-[560px] shrink-0 flex-col overflow-hidden rounded-3xl bg-white shadow-2xl dark:bg-slate-900 ${
            runStatus === 'success' ? 'border-2 border-emerald-500 ring-2 ring-emerald-500/20'
              : runStatus === 'failed' ? 'border-2 border-rose-500 ring-2 ring-rose-500/25'
                : 'border-2 border-indigo-500/50'
          }`}
        >
          {/* Popup Header */}
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3.5 py-2.5 dark:border-slate-800">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-white shadow" style={{ backgroundColor: def?.color || '#6366f1' }}>
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1">
                  {isUnlinked && <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold text-amber-600">Unlinked</span>}
                  {!isRoot && branchLabel && <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold text-amber-700 dark:text-amber-300">{branchLabel}</span>}
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">#{index + 1} · {def?.app_name || def?.category}</span>
                </div>
                <p className="truncate text-xs font-bold">{stepTitle}</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-0.5">
              <button type="button" onClick={() => {
                const clone: WorkflowStep = { ...cloneSteps([step])[0], id: uid('step'), label: `${step.label} (Copy)`, position: { x: rawPos.x + 50, y: rawPos.y + 50 } };
                commitGraph(stepsRef.current, [...unlinkedRef.current, clone]);
                setActiveStepId(clone.id);
              }} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800" title="Duplicate"><Files className="h-3.5 w-3.5" /></button>
              <button type="button" onClick={() => updateStepMeta(step.id, { disabled: !step.disabled })} className={`rounded-lg p-1.5 ${step.disabled ? 'bg-amber-500/15 text-amber-500' : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'}`} title="Toggle enabled"><Power className="h-3.5 w-3.5" /></button>
              <button type="button" onClick={() => {
                if (isUnlinked) commitGraph(stepsRef.current, unlinkedRef.current.filter((u) => u.id !== step.id));
                else commitGraph(removeStepInTree(stepsRef.current, step.id), unlinkedRef.current);
                setActiveStepId(null); setActivePickTarget(null);
              }} className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30" title="Delete"><Trash2 className="h-3.5 w-3.5" /></button>
              <button type="button" onClick={() => { setActiveStepId(null); setActivePickTarget(null); }} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800" title="Close"><X className="h-4 w-4" /></button>
            </div>
          </div>

          {isUnlinked && (
            <div className="flex items-center justify-between gap-2 border-b border-amber-400/30 bg-amber-50 px-3.5 py-2 text-[11px] dark:bg-amber-950/25">
              <span className="font-medium text-amber-700 dark:text-amber-300">This module is currently unlinked.</span>
              <button type="button" onClick={() => relinkStepToEnd(step.id)} className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-amber-600">
                <Link2 className="h-3 w-3" /> Link to Scenario
              </button>
            </div>
          )}

          {runEntry && !testing && (
            <div className={`border-b px-3.5 py-2 text-[11px] ${runEntry.status === 'failed' ? 'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-200' : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200'}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-semibold">{runEntry.status === 'failed' ? `Error: ${runEntry.error}` : `Success · ${runEntry.duration_ms}ms`}</span>
                {runEntry.output && <button type="button" onClick={() => setShowOutputForStep((p) => ({ ...p, [step.id]: !outOpen }))} className="underline">{outOpen ? 'Hide' : 'Output'}</button>}
              </div>
              {outOpen && runEntry.output && <pre className="mt-1.5 max-h-24 overflow-auto rounded-lg bg-slate-950 p-2 text-[9px] text-emerald-300">{JSON.stringify(runEntry.output, null, 2)}</pre>}
            </div>
          )}

          <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
            {/* WEBHOOK SPECIAL SECTION: Top Name + Custom Dropdown (only user-created) + Edit + Add + URL + Detect New Data + Save Data */}
            {isWebhook && (
              <div className="space-y-3 rounded-2xl border border-indigo-400/50 bg-indigo-50/40 p-3 dark:bg-indigo-950/20">
                {/* Top Webhook Name + Dropdown + Edit + Add */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">Selected Webhook</span>
                    <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${listening ? 'animate-pulse bg-amber-500/20 text-amber-600' : savedPinned ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' : 'bg-slate-500/15 text-slate-500'}`}>
                      {listening ? 'Detecting live...' : savedPinned ? 'Saved Data Active' : 'Auto-updating'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="min-w-0 flex-1">
                      <CustomSelect
                        compact
                        searchable={userHookOptions.length > 4}
                        value={webhookRefId || ''}
                        onChange={(v) => void selectExistingWebhookForNode(v)}
                        options={userHookOptions}
                        placeholder={step.config?.webhook_name || 'Select a created webhook...'}
                        emptyText="No webhooks created yet — click + Add"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const target = selectedWebhook;
                        if (target) { setWhNameInput(target.name); setWhTypeInput(target.webhook_type); setWebhookSetupModal({ mode: 'edit', targetWebhook: target }); }
                        else { setWhNameInput(step.config?.webhook_name || ''); setWhTypeInput(step.config?.webhook_type || 'custom_json'); setWebhookSetupModal({ mode: 'create' }); }
                      }}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                      title="Edit webhook name & type"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => { setWhNameInput(''); setWhTypeInput('custom_json'); setWebhookSetupModal({ mode: 'create' }); }}
                      className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-indigo-600 px-2.5 text-[10px] font-bold text-white hover:bg-indigo-700"
                      title="Add new webhook"
                    >
                      <Plus className="h-3 w-3" /> Add
                    </button>
                  </div>
                </div>

                {/* Webhook URL */}
                <div className="space-y-1">
                  <label className="text-[10px] font-semibold text-slate-500">Webhook URL</label>
                  {webhookUrl ? (
                    <div className="flex gap-1.5">
                      <input readOnly value={webhookUrl} className="flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-mono text-[10px] dark:border-slate-700 dark:bg-slate-950" />
                      <button type="button" onClick={() => { navigator.clipboard.writeText(webhookUrl); setCopied(true); pushToast('success', 'Webhook URL Copied'); setTimeout(() => setCopied(false), 1500); }} className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-[10px] font-semibold text-white dark:bg-slate-100 dark:text-slate-900">
                        {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                        {copied ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  ) : (
                    <p className="text-[10px] text-slate-500">Click Save or Detect New Data to generate the endpoint URL.</p>
                  )}
                </div>

                {/* Detect New Data (replaces Wait for New Data!) + Save Data + Run */}
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button" disabled={saving}
                    onClick={() => (listening ? void stopDetectNewData() : void startDetectNewData())}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${listening ? 'bg-amber-500 text-white' : 'bg-indigo-600 text-white hover:bg-indigo-700'}`}
                  >
                    <Radio className={`h-3 w-3 ${listening ? 'animate-pulse' : ''}`} />
                    {listening ? 'Stop Detecting' : 'Detect New Data'}
                  </button>

                  {activeFlowPayload && (
                    <button
                      type="button"
                      onClick={() => (savedPinned ? void unpinSavedWebhookData() : void saveWebhookDataForDownstream())}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${savedPinned ? 'border-emerald-500 bg-emerald-600 text-white' : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300'}`}
                    >
                      <BookmarkCheck className="h-3 w-3" />
                      {savedPinned ? 'Data Saved (Unpin)' : 'Save Data'}
                    </button>
                  )}

                  {activeFlowPayload && (
                    <button type="button" onClick={() => void saveWorkflow({ clearCaughtData: true, silentRedirect: true })} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2 py-1.5 text-[10px] text-slate-500 dark:border-slate-700" title="Clear queue">
                      <RotateCcw className="h-3 w-3" />
                    </button>
                  )}
                </div>

                {/* Live Auto-Updated Detected Data Viewer */}
                {activeFlowPayload ? (
                  <div className="space-y-1.5 rounded-xl border border-emerald-500/30 bg-white/90 p-2.5 dark:bg-slate-950/90">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400">
                        {savedPinned ? 'Saved Sample Data' : 'Detected Data'} {modeMeta ? `· ${modeMeta.label}` : ''}
                      </span>
                      <span className="text-[9px] text-slate-400">{capturedCount} received · auto-refresh</span>
                    </div>
                    {recentCaptures.length > 0 && (
                      <CustomSelect
                        compact
                        value={selectedCaptureId}
                        onChange={setSelectedCaptureId}
                        options={[
                          ...(savedPayload ? [{ value: 'saved', label: `Saved Data (${formatShortTime(savedAt) || 'pinned'})` }] : []),
                          { value: 'active', label: `Latest (${formatShortTime(lastReceivedAt) || 'current'})` },
                          ...recentCaptures.map((r, i) => ({ value: r.id, label: `#${i + 1} · ${formatShortTime(r.received_at)}` })),
                        ]}
                      />
                    )}
                    <div className="flex flex-wrap gap-1">
                      {caughtFieldsPreview.slice(0, 14).map((f) => {
                        const isC = copiedField === f.path;
                        return (
                          <button key={f.path} type="button" onClick={() => { navigator.clipboard.writeText(`{{${f.path}}}`); setCopiedField(f.path); setTimeout(() => setCopiedField(null), 1000); }} className="rounded border border-indigo-500/25 bg-indigo-500/10 px-1.5 py-0.5 font-mono text-[9px] text-indigo-700 dark:text-indigo-300">
                            {isC ? 'Copied!' : f.path}
                          </button>
                        );
                      })}
                    </div>
                    <pre className="max-h-28 overflow-auto rounded-lg bg-slate-950 p-2 font-mono text-[9px] text-emerald-300">
                      {JSON.stringify(activeFlowPayload, null, 2)}
                    </pre>
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-300 p-3 text-center text-[10px] text-slate-500 dark:border-slate-700">
                    Waiting for incoming data — click <b>Detect New Data</b> and send a request to the URL above. Data will appear here automatically without refreshing the page.
                  </div>
                )}
              </div>
            )}

            {/* Connection Picker (for non-webhook/non-router modules) */}
            {!isWebhook && !isRouter && connections.length > 0 && (
              <div className="space-y-1">
                <label className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Connection</label>
                <CustomSelect compact value={step.connection_id || ''} onChange={(v) => updateStepMeta(step.id, { connection_id: v || undefined })} options={connOptions} />
              </div>
            )}

            {/* Dynamic Module Fields */}
            {(def?.config_schema ?? []).filter((f) => fieldVisible(f, step.config ?? {}) && !(isWebhook && f.key === 'webhook_name')).map((f) => renderField(step, f, varGroups))}

            {/* Router External Wires Rules (No nested boxes inside!) */}
            {isRouter && (
              <div className="space-y-2.5 rounded-2xl border border-amber-400/40 bg-amber-50/40 p-3 dark:bg-amber-950/10">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                    <GitBranch className="h-3.5 w-3.5" /> Router Branches ({step.branches?.length ?? 0})
                  </span>
                  <button type="button" onClick={() => addBranch(step)} className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2 py-1 text-[10px] font-bold text-white"><Plus className="h-3 w-3" /> Add Branch</button>
                </div>
                <p className="text-[10px] text-slate-500">Each branch extends an elastic wire outside the Router ending in a separate <b>+ Add Module</b> socket.</p>
                <div className="space-y-2">
                  {(step.branches ?? []).map((br) => (
                    <div key={br.id} className={`space-y-2 rounded-xl border bg-white p-2.5 dark:bg-slate-950/80 ${focusBranchId === br.id ? 'border-amber-500 ring-2 ring-amber-500/20' : 'border-amber-300/60 dark:border-amber-800/50'}`}>
                      <div className="flex items-center gap-1.5">
                        <input value={br.label} onChange={(e) => updateBranch(step.id, br.id, { label: e.target.value })} className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold outline-none dark:border-slate-700 dark:bg-slate-900" />
                        <button type="button" onClick={() => deleteBranch(step.id, br.id)} className="rounded p-1 text-rose-500"><Trash2 className="h-3 w-3" /></button>
                      </div>
                      <CustomSelect compact value={br.mode} onChange={(m) => { const mode = m as RouterBranch['mode']; updateBranch(step.id, br.id, { mode, conditions: (mode === 'all' || mode === 'any') && br.conditions.length === 0 ? [{ field: '{{file_type}}', operator: 'equals', value: 'video' }] : br.conditions }); }} options={BRANCH_MODES} />
                      {(br.mode === 'all' || br.mode === 'any') && (
                        <div className="space-y-1.5">
                          {br.conditions.map((cond: BranchCondition, cIdx: number) => {
                            const fKey = `${step.id}::${br.id}::${cIdx}::field`;
                            const vKey = `${step.id}::${br.id}::${cIdx}::value`;
                            return (
                              <div key={cIdx} className="space-y-1 rounded-lg border border-slate-200 p-1.5 dark:border-slate-800">
                                <input ref={(el) => { fieldRefs.current[fKey] = el; }} data-pick-input="true" value={cond.field} onFocus={(e) => { saveCaret(fKey, e.currentTarget); if (varGroups.length) setActivePickTarget({ stepId: step.id, fieldKey: fKey, fieldLabel: `${br.label} Field`, isVariableMapper: true, conditionRef: { routerId: step.id, branchId: br.id, cIdx, part: 'field' } }); }} onChange={(e) => { saveCaret(fKey, e.currentTarget); const n = [...br.conditions]; n[cIdx] = { ...cond, field: e.target.value }; updateBranch(step.id, br.id, { conditions: n }); }} placeholder="{{field}}" className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[10px] outline-none dark:border-slate-700 dark:bg-slate-900" />
                                <div className="flex gap-1">
                                  <CustomSelect compact searchable className="flex-1 min-w-[110px]" value={cond.operator} onChange={(op) => { const n = [...br.conditions]; n[cIdx] = { ...cond, operator: op as ConditionOperator }; updateBranch(step.id, br.id, { conditions: n }); }} options={CONDITION_OPS} />
                                  {cond.operator !== 'exists' && cond.operator !== 'not_exists' && (
                                    <input ref={(el) => { fieldRefs.current[vKey] = el; }} data-pick-input="true" value={cond.value} onFocus={(e) => { saveCaret(vKey, e.currentTarget); if (varGroups.length) setActivePickTarget({ stepId: step.id, fieldKey: vKey, fieldLabel: `${br.label} Value`, conditionRef: { routerId: step.id, branchId: br.id, cIdx, part: 'value' } }); }} onChange={(e) => { saveCaret(vKey, e.currentTarget); const n = [...br.conditions]; n[cIdx] = { ...cond, value: e.target.value }; updateBranch(step.id, br.id, { conditions: n }); }} placeholder="value" className="w-24 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] outline-none dark:border-slate-700 dark:bg-slate-900" />
                                  )}
                                  <button type="button" onClick={() => updateBranch(step.id, br.id, { conditions: br.conditions.filter((_, i) => i !== cIdx) })} className="px-1 text-rose-500"><X className="h-3 w-3" /></button>
                                </div>
                              </div>
                            );
                          })}
                          <button type="button" onClick={() => updateBranch(step.id, br.id, { conditions: [...br.conditions, { field: '{{title}}', operator: 'exists', value: '' }] })} className="text-[10px] font-semibold text-indigo-600 hover:underline">+ Add Filter Rule</button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Error Handler & Notes */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-950/50">
              <button type="button" onClick={() => setShowAdvancedLogic((v) => !v)} className="flex w-full items-center justify-between px-3 py-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1.5"><StickyNote className="h-3.5 w-3.5 text-indigo-500" /> Error Handler, Retry &amp; Note</span>
                <span className="text-[10px] text-slate-400">{showAdvancedLogic ? 'Hide' : 'Show'}</span>
              </button>
              {showAdvancedLogic && (
                <div className="space-y-2.5 border-t border-slate-200 p-3 dark:border-slate-800">
                  <div><label className="mb-1 block text-[10px] font-semibold text-slate-500">Error Strategy</label><CustomSelect compact value={step.error_strategy || 'stop'} onChange={(v) => updateStepMeta(step.id, { error_strategy: v as ErrorHandlerStrategy, continue_on_error: v === 'ignore' || v === 'resume' })} options={ERROR_STRATEGIES} /></div>
                  <div><label className="mb-1 block text-[10px] font-semibold text-slate-500">Auto Retry Count</label><CustomSelect compact value={String(step.retry_count ?? 0)} onChange={(v) => updateStepMeta(step.id, { retry_count: Number(v) })} options={RETRY_OPTIONS} /></div>
                  <div><label className="mb-1 block text-[10px] font-semibold text-slate-500">Note / Comment</label><textarea rows={2} value={step.note ?? ''} onChange={(e) => updateStepMeta(step.id, { note: e.target.value })} placeholder="Document what this step does..." className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] outline-none dark:border-slate-700 dark:bg-slate-900" /></div>
                </div>
              )}
            </div>
          </div>
        </div>

        {showPickPanel && activePickTarget && (
          <div ref={pickRef} style={{ width: pickW }} className="shrink-0">
            <PickDataPanel groups={varGroups} targetModuleTitle={stepTitle} targetFieldLabel={activePickTarget.fieldLabel} onPick={insertTokenAtTarget} onClose={() => setActivePickTarget(null)} variant="side" />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-80px)] flex-col gap-2">
      {/* Compact Canvas Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <button type="button" onClick={() => router.push('/scenarios')} className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800" title="Back to Scenarios">
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0 flex-1">
            <input value={name} onChange={(e) => { setName(e.target.value); setSaveStatus('dirty'); }} placeholder="Scenario Name" className="w-full bg-transparent text-sm font-extrabold outline-none" />
            <p className="truncate text-[10px] text-slate-400">{purpose || 'No purpose description'}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className={`hidden rounded-full px-2 py-0.5 text-[10px] font-semibold sm:inline ${saveStatus === 'saved' ? 'bg-emerald-500/10 text-emerald-600' : saveStatus === 'saving' ? 'bg-indigo-500/10 text-indigo-500' : 'bg-amber-500/10 text-amber-600'}`}>
            {saveStatus === 'saved' ? 'Saved' : saveStatus === 'saving' ? 'Saving...' : 'Unsaved'}
          </span>
          <button type="button" disabled={undoStack.length === 0} onClick={handleUndo} className="rounded-xl border border-slate-200 p-1.5 text-slate-500 disabled:opacity-30 dark:border-slate-700" title="Undo"><Undo2 className="h-3.5 w-3.5" /></button>
          <button type="button" disabled={redoStack.length === 0} onClick={handleRedo} className="rounded-xl border border-slate-200 p-1.5 text-slate-500 disabled:opacity-30 dark:border-slate-700" title="Redo"><Redo2 className="h-3.5 w-3.5" /></button>
          <button type="button" onClick={() => setSnapToGrid((v) => !v)} className={`rounded-xl border p-1.5 ${snapToGrid ? 'border-indigo-500/40 bg-indigo-500/10 text-indigo-600' : 'border-slate-200 text-slate-400 dark:border-slate-700'}`} title="Snap to grid"><Grid3x3 className="h-3.5 w-3.5" /></button>
          <button type="button" onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))))} className="rounded-xl border border-slate-200 p-1.5 text-slate-500 dark:border-slate-700" title="Zoom out"><ZoomOut className="h-3.5 w-3.5" /></button>
          <button type="button" onClick={() => setZoom(1)} className="rounded-xl border border-slate-200 px-2 py-1 text-[10px] font-bold dark:border-slate-700">{Math.round(zoom * 100)}%</button>
          <button type="button" onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.1).toFixed(2))))} className="rounded-xl border border-slate-200 p-1.5 text-slate-500 dark:border-slate-700" title="Zoom in"><ZoomIn className="h-3.5 w-3.5" /></button>
          <button type="button" disabled={steps.length === 0} onClick={() => commitGraph(autoLayoutSteps(stepsRef.current, true), unlinkedRef.current)} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2 py-1.5 text-[11px] font-medium dark:border-slate-700" title="Auto-align"><LayoutGrid className="h-3.5 w-3.5" /> Auto-align</button>
          <button type="button" onClick={() => setShowAlertsPanel((v) => !v)} className="rounded-xl border border-slate-200 p-1.5 text-slate-500 dark:border-slate-700" title="Alert settings"><BellRing className="h-3.5 w-3.5" /></button>
          {workflowId && <button type="button" onClick={() => setShowDeleteModal(true)} className="rounded-xl border border-rose-200 p-1.5 text-rose-500 dark:border-rose-900/50" title="Delete scenario"><Trash2 className="h-3.5 w-3.5" /></button>}
          <button type="button" disabled={saving || !canEdit} onClick={() => void saveWorkflow()} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"><Save className="h-3.5 w-3.5" /> Save</button>
        </div>
      </div>

      {notice && (
        <div className={`rounded-xl border px-3.5 py-2 text-xs font-medium ${notice.kind === 'err' ? 'border-rose-500/40 bg-rose-500/10 text-rose-600' : notice.kind === 'ok' ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' : 'border-indigo-500/40 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'}`}>
          {notice.text}
        </div>
      )}

      {showAlertsPanel && (
        <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-amber-400/40 bg-white px-4 py-2.5 text-xs dark:bg-slate-900">
          <div className="w-56"><CustomSelect compact value={alertConfig.channel} onChange={(v) => setAlertConfig((c) => ({ ...c, channel: v as AlertChannel }))} options={ALERT_CHANNELS} /></div>
          <button type="button" onClick={() => setAlertConfig((c) => ({ ...c, auto_pause_on_failure: !c.auto_pause_on_failure }))} className="inline-flex items-center gap-2">
            <span className={`h-4 w-7 rounded-full p-0.5 ${alertConfig.auto_pause_on_failure ? 'bg-rose-500' : 'bg-slate-300 dark:bg-slate-700'}`}><span className={`block h-3 w-3 rounded-full bg-white transition-transform ${alertConfig.auto_pause_on_failure ? 'translate-x-3' : 'translate-x-0'}`} /></span>
            Auto-pause on failure
          </button>
          <button type="button" onClick={() => setShowAlertsPanel(false)} className="ml-auto text-slate-400"><X className="h-4 w-4" /></button>
        </div>
      )}

      {showInlineDataChoice && activeFlowPayload && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-500/40 bg-indigo-50/70 px-4 py-2.5 text-xs dark:bg-indigo-950/30">
          <span className="font-semibold text-indigo-700 dark:text-indigo-300">{savedPinned ? 'Saved sample data available' : 'Detected data available'}</span>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void runInlineTest(activeFlowPayload)} className="rounded-lg bg-emerald-600 px-3 py-1 font-semibold text-white">Run with {savedPinned ? 'Saved' : 'Detected'} Data</button>
            <button type="button" onClick={() => void startDetectNewData()} className="rounded-lg bg-indigo-600 px-3 py-1 font-semibold text-white">Detect New Data</button>
            <button type="button" onClick={() => { setShowInlineDataChoice(false); setShowInlineJsonEditor(true); }} className="rounded-lg border border-slate-300 px-2.5 py-1 dark:border-slate-700">Edit JSON</button>
            <button type="button" onClick={() => setShowInlineDataChoice(false)} className="p-1 text-slate-400"><X className="h-4 w-4" /></button>
          </div>
        </div>
      )}

      {showInlineJsonEditor && (
        <div className="space-y-2 rounded-2xl border border-indigo-500/40 bg-white p-3 dark:bg-slate-900">
          <div className="flex justify-between text-xs font-bold"><span>Custom Test JSON Payload</span><button type="button" onClick={() => setShowInlineJsonEditor(false)}><X className="h-4 w-4 text-slate-400" /></button></div>
          <textarea rows={4} value={testJsonText} onChange={(e) => setTestJsonText(e.target.value)} className="w-full rounded-xl bg-slate-950 p-2.5 font-mono text-xs text-emerald-300" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => void startDetectNewData()} className="rounded-lg border border-indigo-400/50 px-3 py-1 text-xs text-indigo-600">Detect New Data</button>
            <button type="button" onClick={() => void runInlineTest(undefined, testJsonText)} className="rounded-lg bg-emerald-600 px-4 py-1 text-xs font-semibold text-white">Run Now</button>
          </div>
        </div>
      )}

      {/* Main Infinite Dotted Canvas */}
      <div
        ref={canvasViewportRef}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={handleCanvasPointerUp}
        onPointerCancel={handleCanvasPointerUp}
        className="relative flex-1 overflow-auto rounded-3xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950"
      >
        {steps.length === 0 && unlinkedSteps.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center p-8 text-center">
            <button
              type="button"
              onClick={() => setPickerTarget({ kind: 'root', insertIndex: 0, pos: { x: 80, y: 230 } })}
              className="flex h-24 w-24 items-center justify-center rounded-full bg-indigo-600 text-white shadow-xl transition hover:scale-105 hover:bg-indigo-700"
            >
              <Plus className="h-10 w-10" />
            </button>
            <h3 className="mt-4 text-sm font-bold">{name}</h3>
            <p className="mt-1 max-w-md text-xs text-slate-500">Click <b>+</b> to add your first module (e.g., Webhook, Schedule, RSS Feed, or Router).</p>
          </div>
        ) : (
          <div style={{ width: canvasW * zoom, height: canvasH * zoom }} className="relative">
            <div style={{ width: canvasW, height: canvasH, transform: `scale(${zoom})`, transformOrigin: '0 0' }} className="absolute left-0 top-0 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:20px_20px] dark:bg-[radial-gradient(#334155_1px,transparent_1px)]">
              {/* Curved Elastic SVG Wires */}
              <svg width={canvasW} height={canvasH} className="pointer-events-none absolute inset-0 overflow-visible">
                <defs>
                  <marker id="sf6-arr-idle" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#94a3b8" /></marker>
                  <marker id="sf6-arr-branch" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#f59e0b" /></marker>
                  <marker id="sf6-arr-ok" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#10b981" /></marker>
                  <marker id="sf6-arr-err" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#f43f5e" /></marker>
                  <marker id="sf6-arr-run" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#6366f1" /></marker>
                </defs>
                {wires.map((w) => {
                  const bez = computeElasticBezier(w.x1, w.y1, w.x2, w.y2);
                  const stroke = w.status === 'success' ? '#10b981' : w.status === 'failed' ? '#f43f5e' : w.status === 'running' ? '#6366f1' : w.kind === 'branch' ? '#f59e0b' : w.kind === 'child' ? '#eab308' : '#94a3b8';
                  const marker = w.status === 'success' ? 'url(#sf6-arr-ok)' : w.status === 'failed' ? 'url(#sf6-arr-err)' : w.status === 'running' ? 'url(#sf6-arr-run)' : w.kind === 'branch' ? 'url(#sf6-arr-branch)' : 'url(#sf6-arr-idle)';
                  return <path key={w.key} d={bez.d} fill="none" stroke={stroke} strokeWidth={w.status === 'idle' ? 3 : 4} strokeDasharray={w.status === 'running' ? '8 6' : undefined} markerEnd={marker} strokeLinecap="round" />;
                })}
              </svg>

              {/* Wire Midpoint `+` Buttons (Opens English Popup: "Add a module" OR "Unlink") */}
              {wires.map((w) => {
                if (!w.label && !w.insertTarget && !w.unlinkRef) return null;
                const bez = computeElasticBezier(w.x1, w.y1, w.x2, w.y2);
                const isMenuOpen = wireMenu?.wireKey === w.key;
                return (
                  <div key={`mid_${w.key}`} data-wire-menu="true" style={{ left: bez.midX, top: bez.midY, transform: 'translate(-50%, -50%)' }} className="absolute z-20 flex items-center gap-1">
                    {w.label && (
                      <button type="button" onClick={w.onLabelClick} className="rounded-full border border-amber-400 bg-white px-2.5 py-0.5 text-[10px] font-bold text-amber-700 shadow-sm hover:bg-amber-50 dark:bg-slate-900 dark:text-amber-300">
                        {w.label}
                      </button>
                    )}
                    {(w.insertTarget || w.unlinkRef) && (
                      <div className="relative">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setWireMenu(isMenuOpen ? null : { wireKey: w.key, x: bez.midX, y: bez.midY, insertTarget: w.insertTarget, unlinkRef: w.unlinkRef });
                          }}
                          className={`flex h-7 w-7 items-center justify-center rounded-full border-2 bg-white shadow-md transition hover:scale-110 dark:bg-slate-900 ${isMenuOpen ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-300 text-slate-600 hover:border-indigo-500 hover:text-indigo-600 dark:border-slate-600 dark:text-slate-300'}`}
                          title="Wire options: Add a module or Unlink"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                        {isMenuOpen && wireMenu && (
                          <div className="absolute left-1/2 top-9 z-50 w-44 -translate-x-1/2 overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
                            {wireMenu.insertTarget && (
                              <button
                                type="button"
                                onClick={() => { setPickerTarget(wireMenu.insertTarget!); setWireMenu(null); }}
                                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-800 hover:bg-indigo-50 hover:text-indigo-600 dark:text-slate-100 dark:hover:bg-indigo-950/40"
                              >
                                <Plus className="h-3.5 w-3.5 text-indigo-500" /> Add a module
                              </button>
                            )}
                            {wireMenu.unlinkRef && (
                              <button
                                type="button"
                                onClick={() => handleUnlinkWire(wireMenu.unlinkRef!)}
                                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
                              >
                                <Unlink2 className="h-3.5 w-3.5" /> Unlink
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Draggable App Nodes (Circular/Squircle Hybrid Make.com Style) */}
              {renderedNodes.map(({ key, step, index, size, isUnlinked }) => {
                const def = moduleMap.get(step.module_slug);
                const Icon = getModuleIcon(def?.icon);
                const isSelected = activeStepId === step.id;
                const runEntry = stepStatusMap[step.id];
                const runStatus = testing ? 'running' : runEntry?.status ?? null;
                const p = step.position ?? { x: 80, y: 230 };
                const title = (step.module_slug === 'webhook_trigger' && selectedWebhook?.name) || step.config?.webhook_name || def?.name || step.label;
                const innerSize = Math.round(size * 0.76);

                const ringClass =
                  runStatus === 'success' ? 'border-[3px] border-emerald-500 ring-4 ring-emerald-500/25 shadow-lg shadow-emerald-500/20'
                    : runStatus === 'failed' ? 'border-[3px] border-rose-500 ring-4 ring-rose-500/30 shadow-lg shadow-rose-500/25'
                      : runStatus === 'running' ? 'border-[3px] border-indigo-500 ring-4 ring-indigo-500/25 animate-pulse'
                        : isSelected ? 'border-[3px] border-indigo-500 ring-4 ring-indigo-500/25 shadow-xl'
                          : isUnlinked ? 'border-2 border-dashed border-amber-400'
                            : 'border-2 border-slate-200 hover:border-indigo-400 dark:border-slate-700 dark:hover:border-indigo-500';

                return (
                  <div key={key} style={{ left: p.x, top: p.y, width: size }} className={`absolute flex flex-col items-center ${isSelected ? 'z-30' : 'z-10'}`}>
                    <button
                      type="button"
                      onPointerDown={(e) => startNodeDrag(e, step, isUnlinked)}
                      style={{ width: size, height: size, touchAction: 'none' }}
                      className={`relative flex cursor-grab items-center justify-center rounded-full bg-white shadow-md transition-shadow active:cursor-grabbing dark:bg-slate-900 ${ringClass} ${step.disabled ? 'opacity-50 grayscale' : ''}`}
                    >
                      <div style={{ width: innerSize, height: innerSize, backgroundColor: def?.color || '#6366f1' }} className="pointer-events-none flex items-center justify-center rounded-full text-white shadow-inner">
                        <Icon className={size >= NODE_SIZE ? 'h-8 w-8' : 'h-7 w-7'} />
                      </div>
                      <span className="pointer-events-none absolute -left-1 -top-1 flex h-6 min-w-[24px] items-center justify-center rounded-full border-2 border-white bg-slate-900 px-1 text-[10px] font-bold text-white shadow dark:border-slate-950 dark:bg-slate-100 dark:text-slate-900">
                        {isUnlinked ? '!' : index + 1}
                      </span>
                      {runStatus === 'success' && <span className="pointer-events-none absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white ring-2 ring-white"><CheckCircle2 className="h-3.5 w-3.5" /></span>}
                      {runStatus === 'failed' && <span className="pointer-events-none absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-rose-500 text-white ring-2 ring-white"><XCircle className="h-3.5 w-3.5" /></span>}
                      {runStatus === 'running' && <span className="pointer-events-none absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-white ring-2 ring-white"><Loader2 className="h-3.5 w-3.5 animate-spin" /></span>}
                      {step.branches && step.branches.length > 0 && <span className="pointer-events-none absolute -bottom-2 rounded-full border border-amber-400 bg-amber-500 px-2 py-0.5 text-[9px] font-bold text-white">{step.branches.length} branches</span>}
                    </button>
                    <p className="pointer-events-none mt-2 w-[132px] line-clamp-2 text-center text-[11px] font-bold leading-tight">{title}</p>
                    <p className="pointer-events-none w-[120px] truncate text-center text-[9px] text-slate-400">{isUnlinked ? 'Unlinked module' : def?.app_name || def?.category}</p>
                  </div>
                );
              })}

              {/* External "+ Add Module" Sockets (including 2 separate sockets emerging from Router!) */}
              {renderedSockets.map((sock) => {
                const isBranch = sock.accent === 'branch';
                const cls = isBranch ? 'border-amber-400 bg-amber-50 text-amber-600 hover:bg-amber-500 hover:text-white dark:bg-amber-950/30 dark:text-amber-300' : sock.accent === 'loop' ? 'border-yellow-500 bg-yellow-50 text-yellow-700 hover:bg-yellow-500 hover:text-white' : 'border-indigo-400 bg-indigo-50 text-indigo-600 hover:bg-indigo-600 hover:text-white dark:bg-indigo-950/30 dark:text-indigo-300';
                return (
                  <div key={sock.key} style={{ left: sock.pos.x, top: sock.pos.y, width: SOCK_SIZE }} className="absolute z-10 flex flex-col items-center">
                    <button
                      type="button" style={{ width: SOCK_SIZE, height: SOCK_SIZE, touchAction: 'none' }}
                      onPointerDown={(e) => { if (isBranch && sock.routerId && sock.branchId && sock.insertIndex === 0) startSocketDrag(e, sock.routerId, sock.branchId, sock.pos); else e.stopPropagation(); }}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (dragRef.current?.moved) return;
                        setActiveStepId(null);
                        if (isBranch && sock.routerId && sock.branchId) setPickerTarget({ kind: 'branch', routerId: sock.routerId, branchId: sock.branchId, insertIndex: sock.insertIndex, pos: sock.pos });
                        else if (sock.parentStepId) setPickerTarget({ kind: 'children', stepId: sock.parentStepId, insertIndex: sock.insertIndex, pos: sock.pos });
                        else setPickerTarget({ kind: 'root', insertIndex: sock.insertIndex, pos: sock.pos });
                      }}
                      className={`flex flex-col items-center justify-center rounded-full border-2 border-dashed shadow-sm transition ${cls} ${isBranch && sock.insertIndex === 0 ? 'cursor-grab active:cursor-grabbing' : ''}`}
                    >
                      <Plus className="h-6 w-6" />
                    </button>
                    <span className="pointer-events-none mt-1.5 w-[96px] text-center text-[10px] font-bold text-slate-500 dark:text-slate-400">{sock.label}</span>
                  </div>
                );
              })}
            </div>

            {/* Adjacent Module Settings + Side-by-Side Pick Data */}
            {activeEntry && <div className="pointer-events-none absolute inset-0">{renderAdjacentPopupOverlay(activeEntry)}</div>}
          </div>
        )}

        {/* Live Minimap */}
        {renderedNodes.length > 0 && (
          <div className="pointer-events-none fixed bottom-20 right-5 z-20 hidden overflow-hidden rounded-xl border border-slate-200/90 bg-white/85 p-1.5 shadow-lg backdrop-blur md:block dark:border-slate-700 dark:bg-slate-900/85">
            <svg width={132} height={74} viewBox={`0 0 ${canvasW} ${canvasH}`}>
              {wires.map((w) => <line key={`mm_${w.key}`} x1={w.x1} y1={w.y1} x2={w.x2} y2={w.y2} stroke="#94a3b8" strokeWidth={18} strokeOpacity={0.5} />)}
              {renderedNodes.map((n) => (
                <circle key={`mm_${n.key}`} cx={(n.step.position?.x ?? 80) + n.size / 2} cy={(n.step.position?.y ?? 230) + n.size / 2} r={34} fill={moduleMap.get(n.step.module_slug)?.color || '#6366f1'} />
              ))}
            </svg>
          </div>
        )}
      </div>

      {/* Bottom Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-3.5 py-2 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button" disabled={steps.length === 0 || testing}
            onClick={() => (activeFlowPayload ? setShowInlineDataChoice((v) => !v) : setShowInlineJsonEditor((v) => !v))}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-40"
          >
            {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
            Run once
          </button>

          <div className="w-40">
            <CustomSelect compact placement="up" value={schedule} onChange={(v) => { setSchedule(v); setSaveStatus('dirty'); }} options={SCHEDULE_OPTIONS} />
          </div>

          <button type="button" onClick={() => { setIsActive((v) => !v); setSaveStatus('dirty'); }} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold dark:border-slate-700">
            <span className={`h-4 w-8 rounded-full p-0.5 transition ${isActive ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'}`}><span className={`block h-3 w-3 rounded-full bg-white transition-transform ${isActive ? 'translate-x-4' : 'translate-x-0'}`} /></span>
            {isActive ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" onClick={() => setShowSettingsModal(true)} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-medium hover:border-indigo-400 dark:border-slate-700"><Settings2 className="h-3.5 w-3.5" /> Settings</button>
          <button type="button" onClick={() => setShowBlueprintModal(true)} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-medium hover:border-indigo-400 dark:border-slate-700"><Upload className="h-3.5 w-3.5" /> Blueprint</button>
          <button type="button" onClick={() => setShowNotesModal(true)} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-medium hover:border-indigo-400 dark:border-slate-700"><StickyNote className="h-3.5 w-3.5" /> Notes</button>
          <button type="button" onClick={() => setShowInspector((v) => !v)} className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${showInspector ? 'border-indigo-500 bg-indigo-500/10 text-indigo-600' : 'border-slate-200 dark:border-slate-700'}`}>
            <Activity className="h-3.5 w-3.5" /> Inspector {lastTrace.length > 0 && `(${lastTrace.length})`}
          </button>
        </div>
      </div>

      {/* Webhook Name-First Modal (Before Opening Webhook Section) */}
      {webhookSetupModal && (
        <div className="fixed inset-0 z-[105] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
          <form onSubmit={(e) => void submitWebhookSetup(e)} className="w-full max-w-md space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-violet-600 text-white"><Webhook className="h-5 w-5" /></span>
                <div>
                  <h3 className="text-sm font-bold">{webhookSetupModal.mode === 'edit' ? 'Edit Webhook' : 'Create / Name Webhook'}</h3>
                  <p className="text-[11px] text-slate-500">Enter a name to open the Webhook URL &amp; live detector.</p>
                </div>
              </div>
              <button type="button" onClick={() => setWebhookSetupModal(null)} className="text-slate-400"><X className="h-4 w-4" /></button>
            </div>

            {webhookSetupModal.mode === 'create' && webhookSetupModal.pendingInsert && userWebhooks.length > 0 && (
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500">Or pick an existing webhook you created</label>
                <CustomSelect
                  compact
                  value=""
                  onChange={(id) => {
                    const hook = userWebhooks.find((w) => w.id === id);
                    const modDef = moduleMap.get('webhook_trigger');
                    if (hook && modDef && webhookSetupModal.pendingInsert) {
                      setWebhookId(hook.endpoint_token);
                      finishInsertModule(modDef, webhookSetupModal.pendingInsert, { refId: hook.id, name: hook.name, type: hook.webhook_type });
                      setWebhookSetupModal(null);
                    }
                  }}
                  options={userWebhooks.map((w) => ({ value: w.id, label: w.name, description: `${w.webhook_type} · ${w.captured_count || 0} received` }))}
                  placeholder="Select existing webhook..."
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold">Webhook Name <span className="text-rose-500">*</span></label>
              <input autoFocus value={whNameInput} onChange={(e) => setWhNameInput(e.target.value)} placeholder="e.g., Shopify Order Events" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950" />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">Payload Type</label>
              <CustomSelect compact value={whTypeInput} onChange={setWhTypeInput} options={[
                { value: 'custom_json', label: 'Custom JSON' },
                { value: 'form_data', label: 'Form Data / Multipart' },
                { value: 'query_params', label: 'GET Query Params' },
                { value: 'raw_body', label: 'Raw Body' },
                { value: 'signed_secret', label: 'Signed Secret / HMAC' },
              ]} />
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setWebhookSetupModal(null)} className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs dark:border-slate-700">Cancel</button>
              <button type="submit" disabled={whBusy} className="inline-flex items-center gap-1 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-50">
                {whBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {webhookSetupModal.mode === 'edit' ? 'Save Changes' : 'Create & Open Webhook'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Scenario Settings Modal */}
      {showSettingsModal && (
        <div className="fixed inset-0 z-[105] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
            <div className="flex justify-between"><h3 className="text-sm font-bold">Scenario Settings</h3><button type="button" onClick={() => setShowSettingsModal(false)}><X className="h-4 w-4 text-slate-400" /></button></div>
            <div className="space-y-3 text-xs">
              <div><label className="mb-1 block font-semibold">Max Consecutive Errors before Pause</label><input type="number" value={settings.max_errors} onChange={(e) => setSettings((s) => ({ ...s, max_errors: Math.max(1, Number(e.target.value)) }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
              <div><label className="mb-1 block font-semibold">Data Retention (Days)</label><input type="number" value={settings.data_retention_days} onChange={(e) => setSettings((s) => ({ ...s, data_retention_days: Math.max(1, Number(e.target.value)) }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
              <button type="button" onClick={() => setSettings((s) => ({ ...s, sequential_processing: !s.sequential_processing }))} className="flex items-center gap-2">
                <span className={`h-4 w-7 rounded-full p-0.5 ${settings.sequential_processing ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'}`}><span className={`block h-3 w-3 rounded-full bg-white transition-transform ${settings.sequential_processing ? 'translate-x-3' : 'translate-x-0'}`} /></span>
                Sequential processing (strict FIFO order)
              </button>
              <button type="button" onClick={() => setSettings((s) => ({ ...s, allow_incomplete_storage: !s.allow_incomplete_storage }))} className="flex items-center gap-2">
                <span className={`h-4 w-7 rounded-full p-0.5 ${settings.allow_incomplete_storage ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'}`}><span className={`block h-3 w-3 rounded-full bg-white transition-transform ${settings.allow_incomplete_storage ? 'translate-x-3' : 'translate-x-0'}`} /></span>
                Store incomplete executions for retry
              </button>
            </div>
            <div className="flex justify-end"><button type="button" onClick={() => { setShowSettingsModal(false); setSaveStatus('dirty'); }} className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white">Done</button></div>
          </div>
        </div>
      )}

      {/* Notes Modal */}
      {showNotesModal && (
        <div className="fixed inset-0 z-[105] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
            <div className="flex justify-between"><h3 className="text-sm font-bold">Scenario Purpose &amp; Notes</h3><button type="button" onClick={() => setShowNotesModal(false)}><X className="h-4 w-4 text-slate-400" /></button></div>
            <textarea rows={5} value={scenarioNote} onChange={(e) => { setScenarioNote(e.target.value); setPurpose(e.target.value); setSaveStatus('dirty'); }} placeholder="Document purpose, edge cases, owner contacts..." className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs outline-none dark:border-slate-700 dark:bg-slate-950" />
            <div className="flex justify-end"><button type="button" onClick={() => setShowNotesModal(false)} className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white">Close</button></div>
          </div>
        </div>
      )}

      {/* Blueprint Import/Export Modal */}
      {showBlueprintModal && (
        <div className="fixed inset-0 z-[105] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-lg space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
            <div className="flex justify-between"><h3 className="text-sm font-bold">Blueprint Import / Export</h3><button type="button" onClick={() => setShowBlueprintModal(false)}><X className="h-4 w-4 text-slate-400" /></button></div>
            <button type="button" onClick={exportBlueprint} className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-500/40 bg-indigo-500/10 py-2 text-xs font-semibold text-indigo-600 dark:text-indigo-300"><Download className="h-3.5 w-3.5" /> Download Current Blueprint JSON</button>
            <textarea rows={6} value={blueprintImportText} onChange={(e) => setBlueprintImportText(e.target.value)} placeholder='Paste blueprint JSON here ({ "name": "...", "steps": [...] })' className="w-full rounded-xl bg-slate-950 p-3 font-mono text-[11px] text-emerald-300" />
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setShowBlueprintModal(false)} className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700">Cancel</button><button type="button" onClick={importBlueprint} className="rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white">Import Blueprint</button></div>
          </div>
        </div>
      )}

      {/* Execution Inspector Slide-Over Drawer */}
      {showInspector && (
        <div className="fixed inset-0 z-[100] flex justify-end bg-black/40" onMouseDown={(e) => { if (e.target === e.currentTarget) setShowInspector(false); }}>
          <div className="flex h-full w-full max-w-lg flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
              <div><h3 className="text-sm font-bold">Execution Inspector</h3><p className="text-[11px] text-slate-400">Input / Output JSON bundles per module</p></div>
              <button type="button" onClick={() => setShowInspector(false)} className="text-slate-400"><X className="h-4 w-4" /></button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
              {lastTrace.length === 0 ? (
                <div className="py-12 text-center text-slate-400"><Maximize2 className="mx-auto mb-2 h-6 w-6 opacity-40" />Click <b>Run once</b> to inspect live Input &amp; Output bundles per module.</div>
              ) : lastTrace.map((tr) => (
                <div key={tr.step_id} className={`rounded-2xl border p-3 ${tr.status === 'failed' ? 'border-rose-500/40 bg-rose-500/5' : 'border-slate-200 dark:border-slate-800'}`}>
                  <div className="flex items-center justify-between"><span className="font-bold">{tr.label}</span><span className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${tr.status === 'success' ? 'bg-emerald-500/15 text-emerald-600' : tr.status === 'failed' ? 'bg-rose-500/15 text-rose-500' : 'bg-slate-500/15 text-slate-400'}`}>{tr.status} · {tr.duration_ms}ms</span></div>
                  {tr.error && <p className="mt-1.5 font-mono text-[10px] text-rose-500">{tr.error}</p>}
                  {tr.input && <details className="mt-2"><summary className="cursor-pointer text-[10px] font-semibold text-slate-500">Input Bundle</summary><pre className="mt-1 max-h-32 overflow-auto rounded-lg bg-slate-950 p-2 font-mono text-[9px] text-sky-300">{JSON.stringify(tr.input, null, 2)}</pre></details>}
                  {tr.output && <details open className="mt-2"><summary className="cursor-pointer text-[10px] font-semibold text-slate-500">Output Bundle</summary><pre className="mt-1 max-h-36 overflow-auto rounded-lg bg-slate-950 p-2 font-mono text-[9px] text-emerald-300">{JSON.stringify(tr.output, null, 2)}</pre></details>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Module Picker Modal */}
      {pickerTarget && (
        <ModulePickerModal
          modules={modules}
          usageCounts={usageCounts}
          preferTriggersFirst={pickerTarget.kind === 'root' && pickerTarget.insertIndex === 0}
          title={pickerTarget.kind === 'root' && pickerTarget.insertIndex === 0 ? 'Select Trigger / First Module' : 'Select Module'}
          onSelect={handleSelectModule}
          onClose={() => setPickerTarget(null)}
        />
      )}

      {/* Delete Scenario Confirmation */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-[105] flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
            <h3 className="text-sm font-bold text-rose-500">Delete Scenario?</h3>
            <p className="text-xs text-slate-500">Permanently delete <b>{name}</b>?</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowDeleteModal(false)} className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700">Cancel</button>
              <button type="button" onClick={async () => { if (!workflowId) return; await fetch(`/api/workflows/${workflowId}`, { method: 'DELETE' }); router.push('/scenarios'); }} className="rounded-xl bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white">Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
