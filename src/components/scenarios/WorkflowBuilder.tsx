'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AlignLeft,
  ArrowLeft,
  Check,
  ChevronDown,
  Clock,
  Download,
  FileJson,
  Filter,
  Grid3X3,
  Hand,
  Loader2,
  Maximize2,
  MousePointer2,
  Play,
  Plus,
  Redo2,
  Save,
  Settings,
  StickyNote,
  Undo2,
  Unlink,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { CustomSelect } from '@/components/ui/CustomSelect';
import {
  BUILTIN_MODULE_CATALOG,
  findCatalogItem,
  mergeDynamicModules,
} from '@/lib/scenarios/catalog';
import {
  createScenario,
  DEFAULT_SCENARIO_SCHEDULE,
  DEFAULT_SCENARIO_SETTINGS,
  fetchModuleRegistry,
  fetchSavedConnections,
  recordScenarioRun,
  saveScenario,
} from '@/lib/scenarios/firestore';
import {
  buildBlueprintExport,
  computeAutoAlignPositions,
  getUpstreamNodeIds,
  GRID_SIZE,
  makeScenarioId,
  NODE_HEIGHT,
  NODE_WIDTH,
  parseAndValidateBlueprint,
  SLOT_HEIGHT,
  SLOT_WIDTH,
  snapValue,
} from '@/lib/scenarios/layout';
import { runScenarioInteractive } from '@/lib/scenarios/runner';
import type {
  ModuleCatalogItem,
  NodeFilter,
  SavedConnection,
  Scenario,
  ScenarioEdge,
  ScenarioNode as ScenarioNodeData,
  ScenarioRunResult,
  ScenarioRunStep,
  ScenarioSchedule,
  ScenarioScheduleFrequency,
  ScenarioSettings,
  ViewportState,
} from '@/lib/types';
import { CanvasMinimap } from './CanvasMinimap';
import { ExecutionOutputPanel } from './ExecutionOutputPanel';
import { FilterPopover, type UpstreamFieldChip } from './FilterPopover';
import { ModulePickerModal } from './ModulePickerModal';
import { NodeConfigDrawer } from './NodeConfigDrawer';
import { ScenarioNode } from './ScenarioNode';
import { ScenarioSettingsModal } from './ScenarioSettingsModal';
import { ScenarioToastStack, useScenarioToasts } from './ScenarioToast';

type SaveStatus = 'saved' | 'saving' | 'unsaved' | 'error';

type PickerContext =
  | { kind: 'first_trigger' }
  | { kind: 'after_node'; sourceNodeId: string }
  | { kind: 'insert_between'; edgeId: string; sourceNodeId: string; targetNodeId: string; sourceBranchId?: string; midX: number; midY: number }
  | { kind: 'router_branch'; sourceNodeId: string; branchId: string; branchLabel: string; slotX: number; slotY: number }
  | { kind: 'error_handler'; sourceNodeId: string };

interface HistorySnapshot {
  nodes: ScenarioNodeData[];
  edges: ScenarioEdge[];
}

interface AlignmentGuide {
  axis: 'x' | 'y';
  pos: number;
}

interface MarqueeBox {
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
}

interface WirePreview {
  sourceNodeId: string;
  branchId?: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

const SCHEDULE_OPTIONS: { value: ScenarioScheduleFrequency; label: string; description: string }[] = [
  { value: 'instant', label: 'Instant (Webhook)', description: 'Runs immediately on incoming JSON webhook' },
  { value: '5m', label: 'Every 5 min', description: 'Interval schedule' },
  { value: '15m', label: 'Every 15 min', description: 'Interval schedule' },
  { value: '30m', label: 'Every 30 min', description: 'Interval schedule' },
  { value: '1h', label: 'Hourly', description: 'Runs at the top of every hour' },
  { value: 'daily', label: 'Daily at time', description: 'Pick time and timezone' },
  { value: 'cron', label: 'Custom Cron', description: '5-field cron expression' },
];

const TIMEZONE_OPTIONS = [
  { value: 'Asia/Kolkata', label: 'Asia/Kolkata (IST)' },
  { value: 'America/New_York', label: 'America/New_York (ET)' },
  { value: 'America/Los_Angeles', label: 'America/Los_Angeles (PT)' },
  { value: 'Europe/London', label: 'Europe/London (UK)' },
  { value: 'UTC', label: 'UTC' },
];

function computeBezierPath(x1: number, y1: number, x2: number, y2: number) {
  const isBackEdge = x2 < x1 - 40;
  const dx = isBackEdge
    ? Math.max(96, Math.abs(y2 - y1) * 0.4)
    : Math.max(56, Math.min(210, Math.abs(x2 - x1) * 0.5));
  const cx1 = x1 + dx;
  const cy1 = y1;
  const cx2 = x2 - dx;
  const cy2 = y2;
  const d = `M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2}`;
  // Exact cubic Bezier midpoint at t = 0.5
  const midX = 0.125 * x1 + 0.375 * cx1 + 0.375 * cx2 + 0.125 * x2;
  const midY = 0.125 * y1 + 0.375 * cy1 + 0.375 * cy2 + 0.125 * y2;
  return { d, midX, midY };
}

function makeDefaultConfigForItem(item: ModuleCatalogItem): Record<string, unknown> {
  const action = item.actions[0];
  const cfg: Record<string, unknown> = {};
  for (const f of action?.fields ?? []) {
    if (f.defaultValue !== undefined) cfg[f.key] = f.defaultValue;
  }
  return cfg;
}

export interface WorkflowBuilderProps {
  mode: 'create' | 'edit';
  initialScenario?: Scenario | null;
}

export function WorkflowBuilder({ mode, initialScenario = null }: WorkflowBuilderProps) {
  const router = useRouter();
  const { toasts, pushToast, dismiss } = useScenarioToasts();

  // Core Scenario State
  const [scenarioId, setScenarioId] = useState<string | null>(initialScenario?.id ?? null);
  const [name, setName] = useState<string>(initialScenario?.name ?? 'Untitled Scenario');
  const [folderId] = useState<string | null>(initialScenario?.folderId ?? null);
  const [isActive, setIsActive] = useState<boolean>(Boolean(initialScenario?.isActive));
  const [schedule, setSchedule] = useState<ScenarioSchedule>(
    initialScenario?.schedule ?? { ...DEFAULT_SCENARIO_SCHEDULE }
  );
  const [settings, setSettings] = useState<ScenarioSettings>(
    initialScenario?.settings ?? { ...DEFAULT_SCENARIO_SETTINGS }
  );
  const [notes, setNotes] = useState<string>(initialScenario?.notes ?? '');
  const [nodes, setNodes] = useState<ScenarioNodeData[]>(initialScenario?.nodes ?? []);
  const [edges, setEdges] = useState<ScenarioEdge[]>(initialScenario?.edges ?? []);
  const [viewport, setViewport] = useState<ViewportState>(
    initialScenario?.viewport ?? { x: 0, y: 0, zoom: 1 }
  );
  const [lastPayload, setLastPayload] = useState<Record<string, unknown> | null>(null);

  // Catalog & Saved Connections
  const [catalog, setCatalog] = useState<ModuleCatalogItem[]>(BUILTIN_MODULE_CATALOG);
  const [connections, setConnections] = useState<SavedConnection[]>([]);

  // Undo / Redo History
  const [history, setHistory] = useState<HistorySnapshot[]>([
    { nodes: initialScenario?.nodes ?? [], edges: initialScenario?.edges ?? [] },
  ]);
  const [historyIndex, setHistoryIndex] = useState(0);

  // Selection & Canvas Interaction State
  const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>([]);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [draggingNodeIds, setDraggingNodeIds] = useState<string[]>([]);
  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);
  const [wireMenuEdgeId, setWireMenuEdgeId] = useState<string | null>(null);
  const [guides, setGuides] = useState<AlignmentGuide[]>([]);
  const [marquee, setMarquee] = useState<MarqueeBox | null>(null);
  const [wirePreview, setWirePreview] = useState<WirePreview | null>(null);
  const [wireHoverNodeId, setWireHoverNodeId] = useState<string | null>(null);
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [toolMode, setToolMode] = useState<'pan' | 'select'>('pan');
  const [spacePressed, setSpacePressed] = useState(false);
  const [canvasSize, setCanvasSize] = useState({ width: 1200, height: 700 });

  // Drawers, Popovers & Modals
  const [drawerNodeId, setDrawerNodeId] = useState<string | null>(null);
  const [pickerCtx, setPickerCtx] = useState<PickerContext | null>(null);
  const [filterEdgeId, setFilterEdgeId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [blueprintMenuOpen, setBlueprintMenuOpen] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');

  // Execution State
  const [isRunning, setIsRunning] = useState(false);
  const [activeEdgeId, setActiveEdgeId] = useState<string | null>(null);
  const [liveNodeStatuses, setLiveNodeStatuses] = useState<Record<string, ScenarioRunStep['status']>>({});
  const [lastRun, setLastRun] = useState<ScenarioRunResult | null>(null);
  const [outputPanelOpen, setOutputPanelOpen] = useState(false);
  const [inspectNodeId, setInspectNodeId] = useState<string | null>(null);

  // Refs for 60fps pointer dragging & debounced Firestore persistence
  const canvasRef = useRef<HTMLDivElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);
  const nodesRef = useRef<ScenarioNodeData[]>(nodes);
  const edgesRef = useRef<ScenarioEdge[]>(edges);
  const viewportRef = useRef<ViewportState>(viewport);
  const saveTimerRef = useRef<number | null>(null);
  const isDirtyRef = useRef(false);
  const mountedRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const creatingDocPromiseRef = useRef<Promise<string> | null>(null);

  const activePointersRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchStateRef = useRef<{ dist: number; midX: number; midY: number } | null>(null);

  const dragNodeRef = useRef<{
    pointerId: number;
    primaryId: string;
    groupIds: string[];
    startClientX: number;
    startClientY: number;
    moved: boolean;
    initialPositions: Map<string, { x: number; y: number }>;
    pendingClientX: number;
    pendingClientY: number;
  } | null>(null);

  const panRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startVpX: number;
    startVpY: number;
  } | null>(null);

  const marqueeRef = useRef<{
    pointerId: number;
    startWorldX: number;
    startWorldY: number;
  } | null>(null);

  const wireDragRef = useRef<{
    pointerId: number;
    sourceNodeId: string;
    branchId?: string;
    x1: number;
    y1: number;
    startClientX: number;
    startClientY: number;
    moved: boolean;
  } | null>(null);

  // Keep refs synced
  useEffect(() => {
    nodesRef.current = nodes;
  }, [nodes]);
  useEffect(() => {
    edgesRef.current = edges;
  }, [edges]);
  useEffect(() => {
    viewportRef.current = viewport;
  }, [viewport]);

  // Load dynamic module definitions & saved connections from Firestore
  useEffect(() => {
    let active = true;
    void (async () => {
      const [registry, conns] = await Promise.all([
        fetchModuleRegistry(),
        fetchSavedConnections(),
      ]);
      if (!active) return;
      setConnections(conns);
      setCatalog(mergeDynamicModules(registry, conns));
    })();
    return () => {
      active = false;
    };
  }, []);

  // Measure canvas container for minimap & Fit-to-View
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const updateSize = () => {
      setCanvasSize({ width: el.clientWidth || 1200, height: el.clientHeight || 700 });
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Helper: screen coords -> world coords
  const screenToWorld = useCallback((clientX: number, clientY: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    const vp = viewportRef.current;
    if (!rect) return { x: clientX, y: clientY };
    return {
      x: (clientX - rect.left - vp.x) / vp.zoom,
      y: (clientY - rect.top - vp.y) / vp.zoom,
    };
  }, []);

  // Trigger type derived from trigger node or schedule
  const derivedTriggerType: Scenario['triggerType'] = useMemo(() => {
    const triggerNode = nodes.find((n) => n.type === 'trigger');
    if (triggerNode?.moduleId === 'schedule_trigger') return 'schedule';
    if (schedule.frequency !== 'instant' && !triggerNode?.webhookId) return 'schedule';
    return 'webhook';
  }, [nodes, schedule.frequency]);

  // Persist to Firestore (creates doc lazily on first save in /scenarios/new)
  const persistNow = useCallback(
    async (overrides?: Partial<Scenario>) => {
      const currentNodes = overrides?.nodes ?? nodesRef.current;
      const currentEdges = overrides?.edges ?? edgesRef.current;
      const currentVp = overrides?.viewport ?? viewportRef.current;
      const payload = {
        name: (overrides?.name ?? name).trim() || 'Untitled Scenario',
        folderId,
        isActive: overrides?.isActive ?? isActive,
        triggerType: overrides?.triggerType ?? derivedTriggerType,
        schedule: overrides?.schedule ?? schedule,
        settings: overrides?.settings ?? settings,
        notes: overrides?.notes ?? notes,
        viewport: currentVp,
        nodes: currentNodes,
        edges: currentEdges,
      };

      setSaveStatus('saving');
      try {
        let targetId = scenarioId;
        if (!targetId) {
          if (!creatingDocPromiseRef.current) {
            creatingDocPromiseRef.current = createScenario(payload).then((created) => {
              setScenarioId(created.id);
              if (typeof window !== 'undefined' && mode === 'create') {
                window.history.replaceState(null, '', `/scenarios/${created.id}/edit`);
              }
              return created.id;
            });
          }
          targetId = await creatingDocPromiseRef.current;
          creatingDocPromiseRef.current = null;
        } else {
          await saveScenario(targetId, payload);
        }
        isDirtyRef.current = false;
        setSaveStatus('saved');
        return targetId;
      } catch (err) {
        creatingDocPromiseRef.current = null;
        setSaveStatus('error');
        pushToast(
          'error',
          'Save failed',
          err instanceof Error ? err.message : 'Check Firestore permissions.'
        );
        return null;
      }
    },
    [derivedTriggerType, folderId, isActive, mode, name, notes, pushToast, scenarioId, schedule, settings]
  );

  // Debounced auto-save (650ms after drag/edit ends)
  const scheduleSave = useCallback(() => {
    isDirtyRef.current = true;
    setSaveStatus('unsaved');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      void persistNow();
    }, 650);
  }, [persistNow]);

  // Clear timer on unmount
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // Guard unsaved edits before closing tab
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirtyRef.current) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  // History helper (records ONE snapshot per logical change or drag end)
  const commitGraph = useCallback(
    (nextNodes: ScenarioNodeData[], nextEdges: ScenarioEdge[]) => {
      setNodes(nextNodes);
      setEdges(nextEdges);
      nodesRef.current = nextNodes;
      edgesRef.current = nextEdges;
      setHistory((prev) => {
        const truncated = prev.slice(0, historyIndex + 1);
        const updated = [...truncated, { nodes: nextNodes, edges: nextEdges }].slice(-40);
        setHistoryIndex(updated.length - 1);
        return updated;
      });
      scheduleSave();
    },
    [historyIndex, scheduleSave]
  );

  const handleUndo = useCallback(() => {
    if (historyIndex <= 0) return;
    const prevIdx = historyIndex - 1;
    const snap = history[prevIdx];
    if (!snap) return;
    setHistoryIndex(prevIdx);
    setNodes(snap.nodes);
    setEdges(snap.edges);
    nodesRef.current = snap.nodes;
    edgesRef.current = snap.edges;
    scheduleSave();
  }, [history, historyIndex, scheduleSave]);

  const handleRedo = useCallback(() => {
    if (historyIndex >= history.length - 1) return;
    const nextIdx = historyIndex + 1;
    const snap = history[nextIdx];
    if (!snap) return;
    setHistoryIndex(nextIdx);
    setNodes(snap.nodes);
    setEdges(snap.edges);
    nodesRef.current = snap.nodes;
    edgesRef.current = snap.edges;
    scheduleSave();
  }, [history, historyIndex, scheduleSave]);

  // Fit all nodes cleanly inside viewport
  const handleFitToView = useCallback(() => {
    const curNodes = nodesRef.current;
    if (curNodes.length === 0) {
      setViewport({ x: 0, y: 0, zoom: 1 });
      return;
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const n of curNodes) {
      minX = Math.min(minX, n.position.x);
      minY = Math.min(minY, n.position.y);
      maxX = Math.max(maxX, n.position.x + NODE_WIDTH);
      maxY = Math.max(maxY, n.position.y + NODE_HEIGHT);
    }
    const pad = 120;
    const worldW = Math.max(1, maxX - minX + pad * 2);
    const worldH = Math.max(1, maxY - minY + pad * 2);
    const zoom = Math.min(1.25, Math.max(0.25, Math.min(canvasSize.width / worldW, canvasSize.height / worldH)));
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    setViewport({
      x: canvasSize.width / 2 - centerX * zoom,
      y: canvasSize.height / 2 - centerY * zoom,
      zoom,
    });
  }, [canvasSize.height, canvasSize.width]);

  // Auto-align nodes cleanly left-to-right
  const handleAutoAlign = useCallback(() => {
    const posMap = computeAutoAlignPositions(nodesRef.current, edgesRef.current);
    const nextNodes = nodesRef.current.map((n) =>
      posMap[n.id] ? { ...n, position: posMap[n.id] } : n
    );
    commitGraph(nextNodes, edgesRef.current);
    window.setTimeout(() => handleFitToView(), 40);
    pushToast('success', 'Layout aligned');
  }, [commitGraph, handleFitToView, pushToast]);

  // Zoom button helper centered on canvas center
  const zoomBy = useCallback(
    (targetZoom: number) => {
      const clamped = Math.min(2, Math.max(0.25, targetZoom));
      setViewport((prev) => {
        const cx = canvasSize.width / 2;
        const cy = canvasSize.height / 2;
        const wx = (cx - prev.x) / prev.zoom;
        const wy = (cy - prev.y) / prev.zoom;
        return {
          x: cx - wx * clamped,
          y: cy - wy * clamped,
          zoom: clamped,
        };
      });
    },
    [canvasSize.height, canvasSize.width]
  );

  // Non-passive mouse wheel zoom centered on cursor
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;

      if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) >= Math.abs(e.deltaX)) {
        const factor = Math.exp(-e.deltaY * 0.0014);
        setViewport((prev) => {
          const nextZoom = Math.min(2, Math.max(0.25, prev.zoom * factor));
          const wx = (mx - prev.x) / prev.zoom;
          const wy = (my - prev.y) / prev.zoom;
          return {
            x: mx - wx * nextZoom,
            y: my - wy * nextZoom,
            zoom: nextZoom,
          };
        });
      } else {
        setViewport((prev) => ({ ...prev, x: prev.x - e.deltaX, y: prev.y - e.deltaY }));
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  // Delete nodes/edges cleanly (no orphaned wires!)
  const handleDeleteNodes = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return;
      const idSet = new Set(ids);
      const nextNodes = nodesRef.current.filter((n) => !idSet.has(n.id));
      const nextEdges = edgesRef.current.filter(
        (e) => !idSet.has(e.sourceNodeId) && !idSet.has(e.targetNodeId)
      );
      commitGraph(nextNodes, nextEdges);
      setSelectedNodeIds((prev) => prev.filter((id) => !idSet.has(id)));
      if (drawerNodeId && idSet.has(drawerNodeId)) setDrawerNodeId(null);
      pushToast('info', ids.length === 1 ? 'Module removed' : `${ids.length} modules removed`);
    },
    [commitGraph, drawerNodeId, pushToast]
  );

  const handleDuplicateNode = useCallback(
    (source: ScenarioNodeData) => {
      const dup: ScenarioNodeData = {
        ...source,
        id: makeScenarioId('node'),
        label: `${source.label} (Copy)`,
        position: {
          x: source.position.x + 40,
          y: source.position.y + 40,
        },
        ...(source.webhookId ? { webhookId: makeScenarioId('wh') } : {}),
        config: { ...source.config },
        ...(source.routerBranches
          ? {
              routerBranches: source.routerBranches.map((b, i) => ({
                id: `branch_${i + 1}_${Math.random().toString(36).slice(2, 5)}`,
                label: b.label,
              })),
            }
          : {}),
      };
      commitGraph([...nodesRef.current, dup], edgesRef.current);
      setSelectedNodeIds([dup.id]);
      pushToast('success', 'Module duplicated');
    },
    [commitGraph, pushToast]
  );

  // Add an Error Handler route directly from a node hover toolbar
  const handleAddErrorHandler = useCallback(
    (source: ScenarioNodeData) => {
      const item = findCatalogItem(catalog, 'flow_error_handler');
      if (!item) return;
      const errNode: ScenarioNodeData = {
        id: makeScenarioId('node'),
        moduleId: item.moduleId,
        app: item.app,
        action: item.actions[0].id,
        label: 'Error Handler',
        type: 'utility',
        position: {
          x: source.position.x + NODE_WIDTH + 96,
          y: source.position.y + NODE_HEIGHT + 56,
        },
        config: makeDefaultConfigForItem(item),
      };
      const errEdge: ScenarioEdge = {
        id: makeScenarioId('edge'),
        sourceNodeId: source.id,
        targetNodeId: errNode.id,
        label: 'On Error',
        isErrorRoute: true,
      };
      commitGraph([...nodesRef.current, errNode], [...edgesRef.current, errEdge]);
      setSelectedNodeIds([errNode.id]);
      setDrawerNodeId(errNode.id);
      pushToast('info', 'Error handler attached');
    },
    [catalog, commitGraph, pushToast]
  );

  // Router: immediately append a new branch slot
  const handleAddRouterBranch = useCallback(
    (routerNode: ScenarioNodeData) => {
      const existing = routerNode.routerBranches ?? [];
      const nextNum = existing.length + 1;
      const newBranch = {
        id: `branch_${Date.now().toString(36)}_${nextNum}`,
        label: `Branch ${nextNum}`,
      };
      const nextNodes = nodesRef.current.map((n) =>
        n.id === routerNode.id
          ? { ...n, routerBranches: [...existing, newBranch] }
          : n
      );
      commitGraph(nextNodes, edgesRef.current);
      pushToast('success', `Added ${newBranch.label}`);
    },
    [commitGraph, pushToast]
  );

  // Pick a module from ModulePickerModal (handles trigger, after_node, insert_between, router_branch)
  const handlePickModule = useCallback(
    (item: ModuleCatalogItem) => {
      const ctx = pickerCtx;
      setPickerCtx(null);
      if (!ctx) return;

      if (item.isFilterHelper) {
        if (ctx.kind === 'insert_between') {
          setFilterEdgeId(ctx.edgeId);
          return;
        }
        pushToast('info', 'Wire filter rule', 'Hover over any connector line and click the funnel badge.');
        return;
      }

      const defaultAction = item.actions[0];
      const basePos = (() => {
        if (ctx.kind === 'first_trigger') {
          return {
            x: snapValue(canvasSize.width / 2 - NODE_WIDTH / 2, snapToGrid),
            y: snapValue(canvasSize.height / 2 - NODE_HEIGHT / 2, snapToGrid),
          };
        }
        if (ctx.kind === 'after_node') {
          const parent = nodesRef.current.find((n) => n.id === ctx.sourceNodeId);
          const siblings = edgesRef.current.filter(
            (e) => e.sourceNodeId === ctx.sourceNodeId && !e.isErrorRoute
          ).length;
          return {
            x: snapValue((parent?.position.x ?? 120) + NODE_WIDTH + 120, snapToGrid),
            y: snapValue((parent?.position.y ?? 160) + siblings * (NODE_HEIGHT + 44), snapToGrid),
          };
        }
        if (ctx.kind === 'insert_between') {
          return {
            x: snapValue(ctx.midX - NODE_WIDTH / 2, snapToGrid),
            y: snapValue(ctx.midY - NODE_HEIGHT / 2, snapToGrid),
          };
        }
        if (ctx.kind === 'router_branch') {
          return {
            x: snapValue(ctx.slotX, snapToGrid),
            y: snapValue(ctx.slotY - (NODE_HEIGHT - SLOT_HEIGHT) / 2, snapToGrid),
          };
        }
        const parent = nodesRef.current.find((n) => n.id === ctx.sourceNodeId);
        return {
          x: snapValue((parent?.position.x ?? 120) + NODE_WIDTH + 120, snapToGrid),
          y: snapValue((parent?.position.y ?? 160) + NODE_HEIGHT + 60, snapToGrid),
        };
      })();

      const newNode: ScenarioNodeData = {
        id: makeScenarioId('node'),
        moduleId: item.moduleId,
        app: item.app,
        action: defaultAction?.id || 'run',
        label: item.name,
        type: item.nodeType,
        position: basePos,
        ...(item.isWebhook ? { webhookId: makeScenarioId('wh') } : {}),
        config: makeDefaultConfigForItem(item),
        // Rule: Router ALWAYS immediately generates TWO distinct empty branch paths!
        ...(item.isRouter
          ? {
              routerBranches: [
                { id: `branch_${Date.now().toString(36)}_1`, label: 'Branch 1' },
                { id: `branch_${Date.now().toString(36)}_2`, label: 'Branch 2' },
              ],
            }
          : {}),
      };

      let nextNodes = [...nodesRef.current, newNode];
      let nextEdges = [...edgesRef.current];

      if (ctx.kind === 'first_trigger') {
        if (item.isSchedule) {
          setSchedule((prev) => ({ ...prev, frequency: '1h' }));
        }
        // Center viewport comfortably around the new first trigger
        setViewport({ x: 0, y: 0, zoom: 1 });
      } else if (ctx.kind === 'after_node') {
        nextEdges.push({
          id: makeScenarioId('edge'),
          sourceNodeId: ctx.sourceNodeId,
          targetNodeId: newNode.id,
        });
      } else if (ctx.kind === 'router_branch') {
        nextEdges.push({
          id: makeScenarioId('edge'),
          sourceNodeId: ctx.sourceNodeId,
          targetNodeId: newNode.id,
          sourceBranchId: ctx.branchId,
          label: ctx.branchLabel,
        });
      } else if (ctx.kind === 'insert_between') {
        const oldEdge = nextEdges.find((e) => e.id === ctx.edgeId);
        nextEdges = nextEdges.filter((e) => e.id !== ctx.edgeId);
        nextEdges.push({
          id: makeScenarioId('edge'),
          sourceNodeId: ctx.sourceNodeId,
          targetNodeId: newNode.id,
          ...(ctx.sourceBranchId ? { sourceBranchId: ctx.sourceBranchId } : {}),
          ...(oldEdge?.filter ? { filter: oldEdge.filter } : {}),
          ...(oldEdge?.label ? { label: oldEdge.label } : {}),
        });
        nextEdges.push({
          id: makeScenarioId('edge'),
          sourceNodeId: newNode.id,
          targetNodeId: ctx.targetNodeId,
        });
        // Gently nudge target right if it overlaps
        const tgt = nextNodes.find((n) => n.id === ctx.targetNodeId);
        if (tgt && tgt.position.x < newNode.position.x + NODE_WIDTH + 60) {
          const shiftX = newNode.position.x + NODE_WIDTH + 100 - tgt.position.x;
          nextNodes = nextNodes.map((n) =>
            n.id === tgt.id ? { ...n, position: { x: n.position.x + shiftX, y: n.position.y } } : n
          );
        }
      }

      commitGraph(nextNodes, nextEdges);
      setSelectedNodeIds([newNode.id]);
      if (!item.isRouter) {
        setDrawerNodeId(newNode.id);
      }
      if (item.isRouter) {
        pushToast('success', 'Router added with 2 branches', 'Click Branch 1 or Branch 2 to pick modules.');
      }
    },
    [canvasSize.height, canvasSize.width, commitGraph, pickerCtx, pushToast, snapToGrid]
  );

  // ============================================================================
  // Pointer Engine — True 1:1 Dragging, Multi-Select, Marquee, Pan & Pinch Zoom
  // ============================================================================
  const handleNodePointerDown = useCallback(
    (e: React.PointerEvent, node: ScenarioNodeData) => {
      if (e.button !== 0) return;
      e.stopPropagation();

      // Update selection on click/shift-click
      let groupIds: string[];
      if (e.shiftKey) {
        const next = selectedNodeIds.includes(node.id)
          ? selectedNodeIds.filter((id) => id !== node.id)
          : [...selectedNodeIds, node.id];
        setSelectedNodeIds(next);
        groupIds = next.includes(node.id) ? next : [node.id];
      } else if (selectedNodeIds.includes(node.id)) {
        groupIds = selectedNodeIds;
      } else {
        setSelectedNodeIds([node.id]);
        groupIds = [node.id];
      }
      setSelectedEdgeId(null);
      setWireMenuEdgeId(null);

      const initialPositions = new Map<string, { x: number; y: number }>();
      for (const n of nodesRef.current) {
        if (groupIds.includes(n.id)) {
          initialPositions.set(n.id, { x: n.position.x, y: n.position.y });
        }
      }

      dragNodeRef.current = {
        pointerId: e.pointerId,
        primaryId: node.id,
        groupIds,
        startClientX: e.clientX,
        startClientY: e.clientY,
        moved: false,
        initialPositions,
        pendingClientX: e.clientX,
        pendingClientY: e.clientY,
      };

      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    },
    [selectedNodeIds]
  );

  const handleOutputPortPointerDown = useCallback(
    (e: React.PointerEvent, node: ScenarioNodeData, branchId?: string) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      const x1 = node.position.x + NODE_WIDTH;
      const y1 = node.position.y + NODE_HEIGHT / 2;
      wireDragRef.current = {
        pointerId: e.pointerId,
        sourceNodeId: node.id,
        branchId,
        x1,
        y1,
        startClientX: e.clientX,
        startClientY: e.clientY,
        moved: false,
      };
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    },
    []
  );

  const handleOutputPortClick = useCallback(
    (node: ScenarioNodeData, branchId?: string) => {
      // Only open picker if not finished dragging a wire
      if (wireDragRef.current?.moved) return;
      if (branchId) {
        const br = node.routerBranches?.find((b) => b.id === branchId);
        setPickerCtx({
          kind: 'router_branch',
          sourceNodeId: node.id,
          branchId,
          branchLabel: br?.label || 'Branch',
          slotX: node.position.x + NODE_WIDTH + 120,
          slotY: node.position.y + 40,
        });
      } else {
        setPickerCtx({ kind: 'after_node', sourceNodeId: node.id });
      }
    },
    []
  );

  const handleInputPortPointerUp = useCallback(
    (e: React.PointerEvent, targetNode: ScenarioNodeData) => {
      const wd = wireDragRef.current;
      if (!wd || !wd.moved) return;
      e.stopPropagation();
      if (wd.sourceNodeId === targetNode.id) return;
      const exists = edgesRef.current.some(
        (ed) =>
          ed.sourceNodeId === wd.sourceNodeId &&
          ed.targetNodeId === targetNode.id &&
          ed.sourceBranchId === wd.branchId
      );
      if (!exists) {
        const newEdge: ScenarioEdge = {
          id: makeScenarioId('edge'),
          sourceNodeId: wd.sourceNodeId,
          targetNodeId: targetNode.id,
          ...(wd.branchId ? { sourceBranchId: wd.branchId } : {}),
        };
        commitGraph(nodesRef.current, [...edgesRef.current, newEdge]);
        pushToast('success', 'Connected modules');
      }
      wireDragRef.current = null;
      setWirePreview(null);
      setWireHoverNodeId(null);
    },
    [commitGraph, pushToast]
  );

  const handleCanvasPointerDown = useCallback(
    (e: React.PointerEvent) => {
      // Track pointers for mobile touch pinch-zoom
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activePointersRef.current.size === 2) {
        const pts = Array.from(activePointersRef.current.values());
        pinchStateRef.current = {
          dist: Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y),
          midX: (pts[0].x + pts[1].x) / 2,
          midY: (pts[0].y + pts[1].y) / 2,
        };
        panRef.current = null;
        return;
      }

      if (e.button !== 0 && e.button !== 1) return;
      const target = e.target as HTMLElement;
      const onBackground =
        target === e.currentTarget || target.dataset.canvasLayer === 'bg';
      if (!onBackground) return;

      setSelectedEdgeId(null);
      setWireMenuEdgeId(null);
      setBlueprintMenuOpen(false);
      setNotesOpen(false);
      setScheduleOpen(false);

      const useMarquee =
        !spacePressed &&
        e.button === 0 &&
        (toolMode === 'select' || e.shiftKey);

      if (useMarquee) {
        const w = screenToWorld(e.clientX, e.clientY);
        marqueeRef.current = {
          pointerId: e.pointerId,
          startWorldX: w.x,
          startWorldY: w.y,
        };
        setMarquee({ startX: w.x, startY: w.y, currentX: w.x, currentY: w.y });
        setSelectedNodeIds([]);
      } else {
        setSelectedNodeIds([]);
        panRef.current = {
          pointerId: e.pointerId,
          startClientX: e.clientX,
          startClientY: e.clientY,
          startVpX: viewportRef.current.x,
          startVpY: viewportRef.current.y,
        };
      }
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    },
    [screenToWorld, spacePressed, toolMode]
  );

  // Global window pointer move / up listeners for ultra-smooth 60fps capture
  useEffect(() => {
    const flushNodeDrag = () => {
      rafRef.current = null;
      const drag = dragNodeRef.current;
      if (!drag) return;

      const zoom = viewportRef.current.zoom;
      const totalDx = (drag.pendingClientX - drag.startClientX) / zoom;
      const totalDy = (drag.pendingClientY - drag.startClientY) / zoom;

      const primaryInit = drag.initialPositions.get(drag.primaryId);
      if (!primaryInit) return;

      let targetX = snapValue(primaryInit.x + totalDx, snapToGrid);
      let targetY = snapValue(primaryInit.y + totalDy, snapToGrid);

      // Subtle dynamic alignment guide snapping against other nodes' centers
      const nextGuides: AlignmentGuide[] = [];
      const primaryCx = targetX + NODE_WIDTH / 2;
      const primaryCy = targetY + NODE_HEIGHT / 2;
      let snappedX = false;
      let snappedY = false;

      for (const other of nodesRef.current) {
        if (drag.groupIds.includes(other.id)) continue;
        const otherCx = other.position.x + NODE_WIDTH / 2;
        const otherCy = other.position.y + NODE_HEIGHT / 2;
        if (!snappedX && Math.abs(primaryCx - otherCx) < 6) {
          targetX = otherCx - NODE_WIDTH / 2;
          nextGuides.push({ axis: 'x', pos: otherCx });
          snappedX = true;
        }
        if (!snappedY && Math.abs(primaryCy - otherCy) < 6) {
          targetY = otherCy - NODE_HEIGHT / 2;
          nextGuides.push({ axis: 'y', pos: otherCy });
          snappedY = true;
        }
      }

      const appliedDx = targetX - primaryInit.x;
      const appliedDy = targetY - primaryInit.y;

      setGuides(nextGuides);
      setNodes((prev) =>
        prev.map((n) => {
          const init = drag.initialPositions.get(n.id);
          if (!init) return n;
          return {
            ...n,
            position: { x: init.x + appliedDx, y: init.y + appliedDy },
          };
        })
      );
    };

    const onPointerMove = (e: PointerEvent) => {
      // Pinch zoom tracking
      if (activePointersRef.current.has(e.pointerId)) {
        activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
      if (activePointersRef.current.size === 2 && pinchStateRef.current && canvasRef.current) {
        const pts = Array.from(activePointersRef.current.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const midX = (pts[0].x + pts[1].x) / 2;
        const midY = (pts[0].y + pts[1].y) / 2;
        const rect = canvasRef.current.getBoundingClientRect();
        const localMidX = midX - rect.left;
        const localMidY = midY - rect.top;
        const ratio = dist / Math.max(10, pinchStateRef.current.dist);
        const dMidX = midX - pinchStateRef.current.midX;
        const dMidY = midY - pinchStateRef.current.midY;
        pinchStateRef.current = { dist, midX, midY };

        setViewport((prev) => {
          const nextZoom = Math.min(2, Math.max(0.25, prev.zoom * ratio));
          const wx = (localMidX - prev.x) / prev.zoom;
          const wy = (localMidY - prev.y) / prev.zoom;
          return {
            x: localMidX - wx * nextZoom + dMidX,
            y: localMidY - wy * nextZoom + dMidY,
            zoom: nextZoom,
          };
        });
        return;
      }

      // 1) Node Dragging (4px threshold + rAF 60fps throttling)
      const drag = dragNodeRef.current;
      if (drag && drag.pointerId === e.pointerId) {
        const dist = Math.hypot(
          e.clientX - drag.startClientX,
          e.clientY - drag.startClientY
        );
        if (!drag.moved && dist >= 4) {
          drag.moved = true;
          setDraggingNodeIds(drag.groupIds);
        }
        if (drag.moved) {
          drag.pendingClientX = e.clientX;
          drag.pendingClientY = e.clientY;
          if (!rafRef.current) {
            rafRef.current = requestAnimationFrame(flushNodeDrag);
          }
        }
        return;
      }

      // 2) Wire Dragging
      const wd = wireDragRef.current;
      if (wd && wd.pointerId === e.pointerId) {
        const dist = Math.hypot(
          e.clientX - wd.startClientX,
          e.clientY - wd.startClientY
        );
        if (!wd.moved && dist >= 6) {
          wd.moved = true;
        }
        if (wd.moved) {
          const worldPt = screenToWorld(e.clientX, e.clientY);
          setWirePreview({
            sourceNodeId: wd.sourceNodeId,
            branchId: wd.branchId,
            x1: wd.x1,
            y1: wd.y1,
            x2: worldPt.x,
            y2: worldPt.y,
          });
          const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
          const hoverNode = el?.closest('[data-node-id]') as HTMLElement | null;
          const hoverId = hoverNode?.dataset.nodeId ?? null;
          setWireHoverNodeId(hoverId && hoverId !== wd.sourceNodeId ? hoverId : null);
        }
        return;
      }

      // 3) Marquee Selection Box
      const mq = marqueeRef.current;
      if (mq && mq.pointerId === e.pointerId) {
        const w = screenToWorld(e.clientX, e.clientY);
        setMarquee({
          startX: mq.startWorldX,
          startY: mq.startWorldY,
          currentX: w.x,
          currentY: w.y,
        });
        const minX = Math.min(mq.startWorldX, w.x);
        const maxX = Math.max(mq.startWorldX, w.x);
        const minY = Math.min(mq.startWorldY, w.y);
        const maxY = Math.max(mq.startWorldY, w.y);
        const hitIds = nodesRef.current
          .filter(
            (n) =>
              n.position.x + NODE_WIDTH >= minX &&
              n.position.x <= maxX &&
              n.position.y + NODE_HEIGHT >= minY &&
              n.position.y <= maxY
          )
          .map((n) => n.id);
        setSelectedNodeIds(hitIds);
        return;
      }

      // 4) Canvas Background Panning
      const pan = panRef.current;
      if (pan && pan.pointerId === e.pointerId) {
        setViewport((prev) => ({
          ...prev,
          x: pan.startVpX + (e.clientX - pan.startClientX),
          y: pan.startVpY + (e.clientY - pan.startClientY),
        }));
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      activePointersRef.current.delete(e.pointerId);
      if (activePointersRef.current.size < 2) {
        pinchStateRef.current = null;
      }

      // Finish Node Drag
      const drag = dragNodeRef.current;
      if (drag && drag.pointerId === e.pointerId) {
        if (rafRef.current) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
        if (drag.moved) {
          flushNodeDrag();
          setDraggingNodeIds([]);
          setGuides([]);
          // Record EXACTLY ONE Undo/Redo snapshot on pointerUp + debounced Firestore save
          window.setTimeout(() => {
            commitGraph(nodesRef.current, edgesRef.current);
          }, 0);
        } else {
          // Click under 4px threshold -> open config drawer cleanly
          setDrawerNodeId(drag.primaryId);
        }
        dragNodeRef.current = null;
      }

      // Finish Wire Drag
      const wd = wireDragRef.current;
      if (wd && wd.pointerId === e.pointerId) {
        if (wd.moved) {
          const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
          const targetEl = el?.closest('[data-node-id]') as HTMLElement | null;
          const targetId = targetEl?.dataset.nodeId;
          if (targetId && targetId !== wd.sourceNodeId) {
            const exists = edgesRef.current.some(
              (ed) =>
                ed.sourceNodeId === wd.sourceNodeId &&
                ed.targetNodeId === targetId &&
                ed.sourceBranchId === wd.branchId
            );
            if (!exists) {
              commitGraph(nodesRef.current, [
                ...edgesRef.current,
                {
                  id: makeScenarioId('edge'),
                  sourceNodeId: wd.sourceNodeId,
                  targetNodeId: targetId,
                  ...(wd.branchId ? { sourceBranchId: wd.branchId } : {}),
                },
              ]);
              pushToast('success', 'Wire connected');
            }
          }
        }
        setWirePreview(null);
        setWireHoverNodeId(null);
        // Reset moved on next tick so click handler knows whether it was a wire drag
        const wasMoved = wd.moved;
        if (!wasMoved) {
          wireDragRef.current = null;
        } else {
          window.setTimeout(() => {
            wireDragRef.current = null;
          }, 20);
        }
      }

      // Finish Marquee
      const mq = marqueeRef.current;
      if (mq && mq.pointerId === e.pointerId) {
        marqueeRef.current = null;
        setMarquee(null);
      }

      // Finish Pan
      const pan = panRef.current;
      if (pan && pan.pointerId === e.pointerId) {
        panRef.current = null;
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [commitGraph, pushToast, screenToWorld, snapToGrid]);

  // Keyboard Shortcuts (Undo/Redo, Save, Duplicate, Delete, Escape, Arrow Nudge, Space Pan)
  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      if (!el) return false;
      const tag = el.tagName?.toLowerCase();
      return tag === 'input' || tag === 'textarea' || el.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !isTypingTarget(e.target)) {
        setSpacePressed(true);
        return;
      }
      const mod = e.ctrlKey || e.metaKey;

      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void persistNow();
        return;
      }

      if (isTypingTarget(e.target)) return;

      if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (mod && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) {
        e.preventDefault();
        handleRedo();
      } else if (mod && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        if (selectedNodeIds.length > 0) {
          const target = nodesRef.current.find((n) => n.id === selectedNodeIds[0]);
          if (target) handleDuplicateNode(target);
        }
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedEdgeId) {
          e.preventDefault();
          commitGraph(
            nodesRef.current,
            edgesRef.current.filter((ed) => ed.id !== selectedEdgeId)
          );
          setSelectedEdgeId(null);
          pushToast('info', 'Wire detached');
        } else if (selectedNodeIds.length > 0) {
          e.preventDefault();
          handleDeleteNodes(selectedNodeIds);
        }
      } else if (e.key === 'Escape') {
        setDrawerNodeId(null);
        setFilterEdgeId(null);
        setPickerCtx(null);
        setSelectedNodeIds([]);
        setSelectedEdgeId(null);
        setWireMenuEdgeId(null);
        setNotesOpen(false);
        setScheduleOpen(false);
        setBlueprintMenuOpen(false);
      } else if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) &&
        selectedNodeIds.length > 0
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 24 : 8;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        const idSet = new Set(selectedNodeIds);
        const nextNodes = nodesRef.current.map((n) =>
          idSet.has(n.id)
            ? { ...n, position: { x: n.position.x + dx, y: n.position.y + dy } }
            : n
        );
        commitGraph(nextNodes, edgesRef.current);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    commitGraph,
    handleDeleteNodes,
    handleDuplicateNode,
    handleRedo,
    handleUndo,
    persistNow,
    pushToast,
    selectedEdgeId,
    selectedNodeIds,
  ]);

  // Empty Router Branch Slots (ALWAYS visible immediately after adding a Router!)
  const routerEmptySlots = useMemo(() => {
    const slots: {
      routerNodeId: string;
      branchId: string;
      branchLabel: string;
      x1: number;
      y1: number;
      slotX: number;
      slotY: number;
    }[] = [];

    for (const node of nodes) {
      if (node.type !== 'router' || !node.routerBranches?.length) continue;
      const connectedBranchIds = new Set(
        edges
          .filter((e) => e.sourceNodeId === node.id && !e.isErrorRoute && e.sourceBranchId)
          .map((e) => e.sourceBranchId!)
      );
      const total = node.routerBranches.length;
      const startY =
        node.position.y + NODE_HEIGHT / 2 - ((total - 1) * 116) / 2 - SLOT_HEIGHT / 2;

      node.routerBranches.forEach((branch, idx) => {
        if (connectedBranchIds.has(branch.id)) return;
        slots.push({
          routerNodeId: node.id,
          branchId: branch.id,
          branchLabel: branch.label,
          x1: node.position.x + NODE_WIDTH,
          y1: node.position.y + NODE_HEIGHT / 2,
          slotX: node.position.x + NODE_WIDTH + 132,
          slotY: startY + idx * 116,
        });
      });
    }
    return slots;
  }, [nodes, edges]);

  // Upstream field chips for drawer / filter popover
  const getUpstreamChipsForNode = useCallback(
    (targetNodeId: string): UpstreamFieldChip[] => {
      const upstreamIds = getUpstreamNodeIds(targetNodeId, edges);
      const chips: UpstreamFieldChip[] = [];
      for (const uid of upstreamIds) {
        const uNode = nodes.find((n) => n.id === uid);
        if (!uNode) continue;
        const item = findCatalogItem(catalog, uNode.moduleId);
        const actionDef =
          item?.actions.find((a) => a.id === uNode.action) ?? item?.actions[0];
        for (const out of actionDef?.outputs ?? []) {
          chips.push({
            token: `{{${uNode.id}.${out.key}}}`,
            label: out.key,
            nodeLabel: uNode.label,
          });
        }
        // Also expose real captured webhook JSON keys!
        if (item?.isWebhook && lastPayload) {
          for (const key of Object.keys(lastPayload).slice(0, 12)) {
            if (chips.some((c) => c.token === `{{${uNode.id}.${key}}}`)) continue;
            chips.push({
              token: `{{${uNode.id}.${key}}}`,
              label: key,
              nodeLabel: uNode.label,
            });
          }
        }
      }
      return chips;
    },
    [catalog, edges, lastPayload, nodes]
  );

  // Run Once or Single Module Execution
  const handleRun = useCallback(
    async (targetNodeId?: string) => {
      if (nodesRef.current.length === 0) {
        pushToast('warning', 'Canvas is empty', 'Add a trigger module first.');
        return;
      }
      setIsRunning(true);
      setLiveNodeStatuses({});
      const savedId = await persistNow();
      const scenarioObj: Scenario = {
        id: savedId || scenarioId || 'unsaved',
        name,
        folderId,
        isActive,
        triggerType: derivedTriggerType,
        schedule,
        settings,
        viewport: viewportRef.current,
        nodes: nodesRef.current,
        edges: edgesRef.current,
        notes,
        lastRunAt: null,
        lastRunStatus: 'running',
        createdAt: initialScenario?.createdAt ?? new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const result = await runScenarioInteractive({
        scenario: scenarioObj,
        targetNodeId,
        initialPayload: lastPayload,
        callbacks: {
          onNodeStatus: (nid, st) => {
            setLiveNodeStatuses((prev) => ({ ...prev, [nid]: st }));
          },
          onActiveEdge: (eid) => setActiveEdgeId(eid),
        },
      });

      setLastRun(result);
      setOutputPanelOpen(true);
      setIsRunning(false);

      if (savedId) {
        void recordScenarioRun({ ...result, scenarioId: savedId }).catch(() => {});
        void saveScenario(savedId, {
          lastRunAt: result.createdAt,
          lastRunStatus: result.status,
          lastError: result.errorMessage,
        }).catch(() => {});
      }

      if (result.status === 'success') {
        pushToast('success', 'Run completed', `${result.steps.length} step(s) in ${result.durationMs}ms`);
      } else if (result.status === 'warning') {
        pushToast('warning', 'Run completed with warnings', result.errorMessage ?? undefined);
      } else {
        pushToast('error', 'Run failed', result.errorMessage ?? 'Inspect output panel for details.');
      }
    },
    [
      derivedTriggerType,
      folderId,
      initialScenario?.createdAt,
      isActive,
      lastPayload,
      name,
      notes,
      persistNow,
      pushToast,
      scenarioId,
      schedule,
      settings,
    ]
  );

  // Blueprint Export / Import inside Builder
  const handleExportBlueprint = () => {
    const obj: Scenario = {
      id: scenarioId || 'draft',
      name,
      folderId,
      isActive,
      triggerType: derivedTriggerType,
      schedule,
      settings,
      viewport,
      nodes,
      edges,
      notes,
      lastRunAt: lastRun?.createdAt ?? null,
      lastRunStatus: lastRun?.status ?? null,
      createdAt: initialScenario?.createdAt ?? new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const bp = buildBlueprintExport(obj);
    const blob = new Blob([JSON.stringify(bp, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'scenario'}_blueprint.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBlueprintMenuOpen(false);
    pushToast('success', 'Blueprint exported');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    const res = parseAndValidateBlueprint(text);
    if (!res.ok) {
      pushToast('error', 'Invalid Blueprint', res.error);
      return;
    }
    setName(res.data.name);
    setSchedule(res.data.schedule);
    setSettings(res.data.settings);
    setNotes(res.data.notes);
    commitGraph(res.data.nodes, res.data.edges);
    window.setTimeout(() => handleFitToView(), 50);
    setBlueprintMenuOpen(false);
    pushToast('success', 'Blueprint imported', `${res.data.nodes.length} modules loaded.`);
  };

  const drawerNode = useMemo(
    () => nodes.find((n) => n.id === drawerNodeId) ?? null,
    [nodes, drawerNodeId]
  );

  const filterEdge = useMemo(
    () => edges.find((e) => e.id === filterEdgeId) ?? null,
    [edges, filterEdgeId]
  );

  const existingWebhooks = useMemo(
    () =>
      nodes
        .filter((n) => n.webhookId)
        .map((n) => ({ id: n.webhookId!, label: n.label })),
    [nodes]
  );

  const handleBackClick = (e: React.MouseEvent) => {
    if (isDirtyRef.current) {
      const ok = window.confirm('You have unsaved changes. Leave this scenario anyway?');
      if (!ok) {
        e.preventDefault();
        return;
      }
    }
    e.preventDefault();
    router.push('/scenarios');
  };

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Hidden Blueprint File Input */}
      <input
        ref={importInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => void handleImportFile(e)}
      />

      {/* Minimal Sticky Top Header (56px) */}
      <header className="z-50 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <Link
            href="/scenarios"
            onClick={handleBackClick}
            title="Back to Scenarios"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>

          <input
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              scheduleSave();
            }}
            aria-label="Scenario name"
            className="w-36 rounded-lg border border-transparent bg-transparent px-2 py-1 text-sm font-bold text-slate-900 transition hover:border-slate-200 focus:border-indigo-500 focus:bg-slate-50 focus:outline-none sm:w-64 dark:text-slate-100 dark:hover:border-slate-700 dark:focus:bg-slate-950"
          />

          {/* Save Status Pill */}
          <span
            className={`hidden items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold sm:inline-flex ${
              saveStatus === 'saved'
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                : saveStatus === 'saving'
                  ? 'bg-sky-500/10 text-sky-600 dark:text-sky-400'
                  : saveStatus === 'error'
                    ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                    : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
            }`}
          >
            {saveStatus === 'saving' ? (
              <>
                <Loader2 className="h-3 w-3 animate-spin" /> Saving...
              </>
            ) : saveStatus === 'saved' ? (
              <>
                <Check className="h-3 w-3" /> Saved
              </>
            ) : saveStatus === 'error' ? (
              'Save error'
            ) : (
              'Unsaved changes'
            )}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {/* Undo / Redo */}
          <button
            type="button"
            disabled={historyIndex <= 0}
            onClick={handleUndo}
            title="Undo (Ctrl+Z)"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={historyIndex >= history.length - 1}
            onClick={handleRedo}
            title="Redo (Ctrl+Shift+Z)"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>

          {/* Blueprint JSON Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setBlueprintMenuOpen((prev) => !prev)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <FileJson className="h-3.5 w-3.5 text-indigo-500" />
              <span className="hidden md:inline">Blueprint</span>
              <ChevronDown className="h-3 w-3 text-slate-400" />
            </button>
            {blueprintMenuOpen && (
              <div className="absolute right-0 top-10 z-50 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => importInputRef.current?.click()}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Upload className="h-3.5 w-3.5 text-indigo-500" /> Import JSON
                </button>
                <button
                  type="button"
                  onClick={handleExportBlueprint}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Download className="h-3.5 w-3.5 text-emerald-500" /> Export JSON
                </button>
              </div>
            )}
          </div>

          {/* Notes Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setNotesOpen((prev) => !prev)}
              title="Scenario notes"
              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                notesOpen || notes.trim()
                  ? 'border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <StickyNote className="h-3.5 w-3.5" />
            </button>
            {notesOpen && (
              <div className="absolute right-0 top-10 z-50 w-72 rounded-xl border border-slate-200 bg-white p-3 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold">Scenario Notes</span>
                  <button
                    type="button"
                    onClick={() => setNotesOpen(false)}
                    className="rounded p-0.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <textarea
                  rows={5}
                  value={notes}
                  onChange={(e) => {
                    setNotes(e.target.value);
                    scheduleSave();
                  }}
                  placeholder="Write reminders, endpoint docs, or mapping notes..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            )}
          </div>

          {/* Force Save */}
          <button
            type="button"
            onClick={() => void persistNow()}
            title="Save now (Ctrl+S)"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Save className="h-3.5 w-3.5" />
          </button>

          {/* Scenario Settings */}
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            title="Scenario settings"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Settings className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* Infinite Dotted Canvas */}
      <div
        ref={canvasRef}
        data-canvas-layer="bg"
        onPointerDown={handleCanvasPointerDown}
        style={{
          touchAction: 'none',
          backgroundImage:
            'radial-gradient(circle, rgba(148,163,184,0.38) 1.15px, transparent 1.15px)',
          backgroundSize: `${GRID_SIZE * viewport.zoom}px ${GRID_SIZE * viewport.zoom}px`,
          backgroundPosition: `${viewport.x}px ${viewport.y}px`,
        }}
        className={`relative flex-1 overflow-hidden ${
          draggingNodeIds.length > 0
            ? 'cursor-grabbing'
            : spacePressed || toolMode === 'pan'
              ? 'cursor-grab'
              : 'cursor-crosshair'
        }`}
      >
        {/* Blank Canvas Start: Explicit "+ Add trigger module" Button (NEVER auto-insert random modules!) */}
        {nodes.length === 0 && (
          <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center p-6 text-center">
            <button
              type="button"
              onClick={() => setPickerCtx({ kind: 'first_trigger' })}
              className="pointer-events-auto group flex h-28 w-28 flex-col items-center justify-center gap-2 rounded-full border-2 border-dashed border-indigo-500/70 bg-white/95 text-indigo-600 shadow-xl transition hover:scale-105 hover:border-indigo-600 hover:bg-indigo-600 hover:text-white dark:bg-slate-900/95 dark:text-indigo-400"
            >
              <Plus className="h-8 w-8 stroke-[2.2] transition group-hover:rotate-90" />
            </button>
            <p className="mt-4 text-sm font-bold text-slate-800 dark:text-slate-100">
              Add trigger module
            </p>
            <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
              Start with a Custom Webhook, Schedule Trigger, or any personal integration.
            </p>
          </div>
        )}

        {/* World Space Transform Layer */}
        <div
          style={{
            transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
            transformOrigin: '0 0',
          }}
          className="absolute left-0 top-0"
        >
          {/* Alignment Guide Hairlines */}
          {guides.map((g, i) =>
            g.axis === 'x' ? (
              <div
                key={`gx_${i}`}
                style={{ left: g.pos, top: -4000, height: 8000 }}
                className="pointer-events-none absolute w-px border-l border-dashed border-indigo-500/80"
              />
            ) : (
              <div
                key={`gy_${i}`}
                style={{ top: g.pos, left: -4000, width: 8000 }}
                className="pointer-events-none absolute h-px border-t border-dashed border-indigo-500/80"
              />
            )
          )}

          {/* Elastic Curved SVG Connectors Layer (behind nodes) */}
          <svg
            style={{ overflow: 'visible', pointerEvents: 'none' }}
            className="absolute left-0 top-0 z-0 h-1 w-1"
          >
            {/* Connected Edges */}
            {edges.map((edge) => {
              const src = nodes.find((n) => n.id === edge.sourceNodeId);
              const tgt = nodes.find((n) => n.id === edge.targetNodeId);
              if (!src || !tgt) return null;
              const x1 = src.position.x + NODE_WIDTH;
              const y1 = src.position.y + NODE_HEIGHT / 2;
              const x2 = tgt.position.x;
              const y2 = tgt.position.y + NODE_HEIGHT / 2;
              const { d } = computeBezierPath(x1, y1, x2, y2);
              const isSelected = selectedEdgeId === edge.id;
              const isHovered = hoveredEdgeId === edge.id;
              const isActivePulse = activeEdgeId === edge.id;
              const strokeColor = edge.isErrorRoute
                ? '#f59e0b'
                : isSelected || isHovered || isActivePulse
                  ? '#6366f1'
                  : edge.filter?.rules.length
                    ? '#8b5cf6'
                    : '#94a3b8';

              return (
                <g
                  key={edge.id}
                  onMouseEnter={() => setHoveredEdgeId(edge.id)}
                  onMouseLeave={() => setHoveredEdgeId((prev) => (prev === edge.id ? null : prev))}
                >
                  {/* Wide clickable transparent hit stroke */}
                  <path
                    d={d}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={18}
                    style={{ pointerEvents: 'stroke', cursor: 'pointer' }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedEdgeId(edge.id);
                      setSelectedNodeIds([]);
                    }}
                  />
                  {/* Visible Elastic Curve */}
                  <path
                    d={d}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={isSelected || isHovered || isActivePulse ? 3 : 2.2}
                    strokeDasharray={edge.isErrorRoute ? '6 5' : undefined}
                    strokeLinecap="round"
                  />
                  {/* Animated Pulse Dot during Live / Test Run */}
                  {isActivePulse && (
                    <circle r={5.5} fill="#6366f1" stroke="#ffffff" strokeWidth={1.5}>
                      <animateMotion dur="0.55s" repeatCount="indefinite" path={d} />
                    </circle>
                  )}
                </g>
              );
            })}

            {/* Empty Router Branch Slot Curves */}
            {routerEmptySlots.map((slot) => {
              const { d } = computeBezierPath(
                slot.x1,
                slot.y1,
                slot.slotX,
                slot.slotY + SLOT_HEIGHT / 2
              );
              return (
                <path
                  key={`slot_wire_${slot.routerNodeId}_${slot.branchId}`}
                  d={d}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth={2}
                  strokeDasharray="6 5"
                  strokeLinecap="round"
                  opacity={0.75}
                />
              );
            })}

            {/* Manual Wire Drag Preview Curve */}
            {wirePreview && (
              <path
                d={computeBezierPath(wirePreview.x1, wirePreview.y1, wirePreview.x2, wirePreview.y2).d}
                fill="none"
                stroke="#6366f1"
                strokeWidth={2.5}
                strokeDasharray="5 5"
                strokeLinecap="round"
              />
            )}
          </svg>

          {/* Midpoint Connector Controls (Filter Badge + Always-Visible + Popup: Add Module / Unlink) */}
          {edges.map((edge) => {
            const src = nodes.find((n) => n.id === edge.sourceNodeId);
            const tgt = nodes.find((n) => n.id === edge.targetNodeId);
            if (!src || !tgt) return null;
            const { midX, midY } = computeBezierPath(
              src.position.x + NODE_WIDTH,
              src.position.y + NODE_HEIGHT / 2,
              tgt.position.x,
              tgt.position.y + NODE_HEIGHT / 2
            );
            const hasFilter = Boolean(edge.filter?.rules?.length);
            const isMenuOpen = wireMenuEdgeId === edge.id;

            return (
              <div
                key={`mid_${edge.id}`}
                onMouseEnter={() => setHoveredEdgeId(edge.id)}
                onMouseLeave={() => setHoveredEdgeId((prev) => (prev === edge.id ? null : prev))}
                style={{
                  position: 'absolute',
                  left: midX,
                  top: midY,
                  transform: 'translate(-50%, -50%)',
                }}
                className="z-20 flex flex-col items-center"
              >
                <div className="flex items-center gap-1">
                  {/* Filter badge (visible when filter set or hovered) */}
                  {(hasFilter || Boolean(edge.label) || hoveredEdgeId === edge.id || selectedEdgeId === edge.id) && (
                    <button
                      type="button"
                      title={hasFilter ? 'Edit filter rule' : 'Add filter rule'}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        setFilterEdgeId(edge.id);
                        setWireMenuEdgeId(null);
                      }}
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[10px] font-bold shadow-sm transition ${
                        hasFilter
                          ? 'border-violet-500 bg-violet-600 text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-500 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                      }`}
                    >
                      <Filter className="h-2.5 w-2.5" />
                      {(edge.filter?.label || edge.label) && (
                        <span className="max-w-[84px] truncate">
                          {edge.filter?.label || edge.label}
                        </span>
                      )}
                    </button>
                  )}

                  {/* Always-visible + button on wire */}
                  <button
                    type="button"
                    title="Add module or unlink"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      setWireMenuEdgeId(isMenuOpen ? null : edge.id);
                    }}
                    className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-indigo-600 text-white shadow-md transition hover:scale-110 hover:bg-indigo-700 dark:border-slate-900"
                  >
                    <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
                  </button>
                </div>

                {/* Small Popup: Add Module / Unlink */}
                {isMenuOpen && (
                  <div
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => e.stopPropagation()}
                    className="absolute top-8 z-50 w-36 rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-slate-700 dark:bg-slate-900"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setWireMenuEdgeId(null);
                        setPickerCtx({
                          kind: 'insert_between',
                          edgeId: edge.id,
                          sourceNodeId: edge.sourceNodeId,
                          targetNodeId: edge.targetNodeId,
                          sourceBranchId: edge.sourceBranchId,
                          midX,
                          midY,
                        });
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[11px] font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-600 dark:text-slate-200 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-300"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add module
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setWireMenuEdgeId(null);
                        commitGraph(
                          nodesRef.current,
                          edgesRef.current.filter((ed) => ed.id !== edge.id)
                        );
                        setSelectedEdgeId(null);
                        pushToast('info', 'Wire unlinked');
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[11px] font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15"
                    >
                      <Unlink className="h-3.5 w-3.5" /> Unlink
                    </button>
                  </div>
                )}
              </div>
            );
          })}

          {/* Empty Router Branch Target Slots */}
          {routerEmptySlots.map((slot) => (
            <button
              key={`slot_${slot.routerNodeId}_${slot.branchId}`}
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() =>
                setPickerCtx({
                  kind: 'router_branch',
                  sourceNodeId: slot.routerNodeId,
                  branchId: slot.branchId,
                  branchLabel: slot.branchLabel,
                  slotX: slot.slotX,
                  slotY: slot.slotY,
                })
              }
              style={{
                position: 'absolute',
                left: slot.slotX,
                top: slot.slotY,
                width: SLOT_WIDTH,
                height: SLOT_HEIGHT,
              }}
              className="z-10 flex items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-emerald-500/60 bg-white/90 px-3 text-xs font-bold text-emerald-700 shadow-sm transition hover:scale-[1.03] hover:border-emerald-500 hover:bg-emerald-50 dark:bg-slate-900/90 dark:text-emerald-300 dark:hover:bg-emerald-500/15"
            >
              <Plus className="h-4 w-4" />
              <span className="truncate">{slot.branchLabel}</span>
            </button>
          ))}

          {/* Movable Rounded-Square Module Cards */}
          {nodes.map((node) => (
            <ScenarioNode
              key={node.id}
              node={node}
              catalog={catalog}
              selected={selectedNodeIds.includes(node.id)}
              dragging={draggingNodeIds.includes(node.id)}
              liveStatus={liveNodeStatuses[node.id]}
              runStep={lastRun?.steps.find((s) => s.nodeId === node.id)}
              wireTargetHighlight={wireHoverNodeId === node.id}
              onPointerDown={handleNodePointerDown}
              onOutputPortPointerDown={handleOutputPortPointerDown}
              onOutputPortClick={handleOutputPortClick}
              onInputPortPointerUp={handleInputPortPointerUp}
              onConfigure={(n) => setDrawerNodeId(n.id)}
              onRunSingle={(n) => void handleRun(n.id)}
              onDuplicate={handleDuplicateNode}
              onAddErrorHandler={handleAddErrorHandler}
              onDelete={(n) => handleDeleteNodes([n.id])}
              onAddRouterBranch={handleAddRouterBranch}
              onInspectStatus={(n) => {
                setInspectNodeId(n.id);
                setOutputPanelOpen(true);
              }}
            />
          ))}

          {/* Marquee Selection Rectangle */}
          {marquee && (
            <div
              style={{
                position: 'absolute',
                left: Math.min(marquee.startX, marquee.currentX),
                top: Math.min(marquee.startY, marquee.currentY),
                width: Math.abs(marquee.currentX - marquee.startX),
                height: Math.abs(marquee.currentY - marquee.startY),
              }}
              className="pointer-events-none z-40 rounded-lg border border-indigo-500 bg-indigo-500/10"
            />
          )}
        </div>

        {/* Bottom-Right Zoom & Collapsible Minimap */}
        <div className="absolute bottom-20 right-4 z-30 flex flex-col items-end gap-2">
          <CanvasMinimap
            nodes={nodes}
            viewport={viewport}
            canvasSize={canvasSize}
            onJumpToWorld={(wx, wy) =>
              setViewport((prev) => ({
                ...prev,
                x: canvasSize.width / 2 - wx * prev.zoom,
                y: canvasSize.height / 2 - wy * prev.zoom,
              }))
            }
          />
          <div className="flex items-center gap-0.5 rounded-xl border border-slate-200 bg-white/95 p-1 shadow-lg backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">
            <button
              type="button"
              onClick={() => zoomBy(viewport.zoom - 0.15)}
              title="Zoom out"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => zoomBy(1)}
              title="Reset zoom to 100%"
              className="min-w-[44px] rounded-lg px-1.5 py-1 text-center font-mono text-[11px] font-bold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {Math.round(viewport.zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => zoomBy(viewport.zoom + 0.15)}
              title="Zoom in"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <div className="mx-0.5 h-4 w-px bg-slate-200 dark:bg-slate-700" />
            <button
              type="button"
              onClick={handleFitToView}
              title="Fit to view"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Action Toolbar */}
      <footer className="z-50 flex h-14 shrink-0 items-center justify-between gap-2 overflow-x-auto border-t border-slate-200 bg-white/95 px-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 sm:px-4">
        <div className="flex shrink-0 items-center gap-2">
          {/* Primary Run Once */}
          <button
            type="button"
            disabled={isRunning}
            onClick={() => void handleRun()}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
          >
            {isRunning ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current" />
            )}
            <span>{isRunning ? 'Running...' : 'Run Once'}</span>
          </button>

          {/* Schedule Control Popover (CustomSelect) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setScheduleOpen((prev) => !prev)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Clock className="h-3.5 w-3.5 text-sky-500" />
              <span className="whitespace-nowrap">
                {SCHEDULE_OPTIONS.find((o) => o.value === schedule.frequency)?.label || 'Schedule'}
              </span>
            </button>
            {scheduleOpen && (
              <div className="fixed bottom-16 left-4 z-[100] w-72 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xl dark:border-slate-700 dark:bg-slate-900 sm:left-32">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-xs font-bold">Schedule Control</span>
                  <button
                    type="button"
                    onClick={() => setScheduleOpen(false)}
                    className="rounded p-0.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="space-y-2.5 text-xs">
                  <CustomSelect
                    value={schedule.frequency}
                    onChange={(v) => {
                      setSchedule((prev) => ({
                        ...prev,
                        frequency: v as ScenarioScheduleFrequency,
                      }));
                      scheduleSave();
                    }}
                    options={SCHEDULE_OPTIONS}
                  />
                  {schedule.frequency === 'daily' && (
                    <div className="grid gap-2">
                      <input
                        type="time"
                        value={schedule.dailyTime || '09:00'}
                        onChange={(e) => {
                          setSchedule((prev) => ({ ...prev, dailyTime: e.target.value }));
                          scheduleSave();
                        }}
                        className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                      />
                      <CustomSelect
                        value={schedule.timezone || 'Asia/Kolkata'}
                        onChange={(v) => {
                          setSchedule((prev) => ({ ...prev, timezone: v }));
                          scheduleSave();
                        }}
                        options={TIMEZONE_OPTIONS}
                      />
                    </div>
                  )}
                  {schedule.frequency === 'cron' && (
                    <input
                      value={schedule.cronExpression || ''}
                      onChange={(e) => {
                        setSchedule((prev) => ({ ...prev, cronExpression: e.target.value }));
                        scheduleSave();
                      }}
                      placeholder="*/15 * * * *"
                      className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Active On/Off Toggle */}
          <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900">
            <span className={isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}>
              {isActive ? 'ON' : 'OFF'}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={isActive}
              onClick={() => {
                const next = !isActive;
                setIsActive(next);
                void persistNow({ isActive: next });
              }}
              className={`relative h-5 w-9 rounded-full transition ${
                isActive ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition ${
                  isActive ? 'translate-x-4 left-0.5' : 'left-0.5'
                }`}
              />
            </button>
          </label>
        </div>

        {/* Right Canvas Utilities */}
        <div className="flex shrink-0 items-center gap-1.5">
          <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-950">
            <button
              type="button"
              onClick={() => setToolMode('pan')}
              title="Pan tool (drag background)"
              className={`inline-flex h-7 w-7 items-center justify-center rounded-lg transition ${
                toolMode === 'pan'
                  ? 'bg-white text-indigo-600 shadow-sm dark:bg-slate-800 dark:text-indigo-400'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Hand className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setToolMode('select')}
              title="Marquee select tool (or Shift+Drag)"
              className={`inline-flex h-7 w-7 items-center justify-center rounded-lg transition ${
                toolMode === 'select'
                  ? 'bg-white text-indigo-600 shadow-sm dark:bg-slate-800 dark:text-indigo-400'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <MousePointer2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSnapToGrid((prev) => !prev)}
            title="Toggle Snap to Grid"
            className={`inline-flex h-8 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition ${
              snapToGrid
                ? 'border-indigo-500/40 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400'
                : 'border-slate-200 text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800'
            }`}
          >
            <Grid3X3 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Snap</span>
          </button>

          <button
            type="button"
            onClick={handleAutoAlign}
            disabled={nodes.length === 0}
            title="Auto-align & tidy layout"
            className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-slate-200 px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <AlignLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Auto-Align</span>
          </button>
        </div>
      </footer>

      {/* Collapsible Execution Output Panel */}
      <ExecutionOutputPanel
        run={lastRun}
        selectedNodeId={inspectNodeId}
        open={outputPanelOpen}
        onToggleOpen={() => setOutputPanelOpen((prev) => !prev)}
        onClose={() => {
          setLastRun(null);
          setOutputPanelOpen(false);
        }}
        onSelectStep={(nid) => setInspectNodeId(nid)}
      />

      {/* Non-Blocking Right Configuration Drawer */}
      <NodeConfigDrawer
        node={drawerNode}
        catalog={catalog}
        connections={connections}
        existingWebhooks={existingWebhooks}
        upstreamFields={drawerNode ? getUpstreamChipsForNode(drawerNode.id) : []}
        onClose={() => setDrawerNodeId(null)}
        onSave={(updated) => {
          const nextNodes = nodesRef.current.map((n) =>
            n.id === updated.id ? updated : n
          );
          commitGraph(nextNodes, edgesRef.current);
          pushToast('success', 'Module saved');
        }}
        onRunNode={(n) => void handleRun(n.id)}
        onConnectionAdded={(conn) => {
          setConnections((prev) => [...prev, conn]);
        }}
        onNotify={(kind, title, msg) => pushToast(kind, title, msg)}
        onWebhookCaptured={(payload) => setLastPayload(payload)}
      />

      {/* Connector Wire Filter Popover */}
      <FilterPopover
        edge={filterEdge}
        upstreamFields={
          filterEdge ? getUpstreamChipsForNode(filterEdge.targetNodeId) : []
        }
        onClose={() => setFilterEdgeId(null)}
        onSave={(edgeId, filter: NodeFilter | undefined, label?: string) => {
          const nextEdges = edgesRef.current.map((ed) =>
            ed.id === edgeId
              ? { ...ed, filter, label }
              : ed
          );
          commitGraph(nodesRef.current, nextEdges);
          pushToast('success', filter ? 'Wire filter saved' : 'Filter removed');
        }}
      />

      {/* Searchable Module Picker Modal */}
      <ModulePickerModal
        open={Boolean(pickerCtx)}
        title={
          pickerCtx?.kind === 'first_trigger'
            ? 'Choose your trigger module'
            : pickerCtx?.kind === 'router_branch'
              ? `Pick module for ${pickerCtx.branchLabel}`
              : pickerCtx?.kind === 'insert_between'
                ? 'Insert module on connector'
                : 'Add connected module'
        }
        subtitle={
          pickerCtx?.kind === 'first_trigger'
            ? 'Pick the event that starts your scenario.'
            : 'Choose any module — Router splits automatically into 2 branch slots.'
        }
        catalog={catalog}
        preferTriggers={pickerCtx?.kind === 'first_trigger'}
        onClose={() => setPickerCtx(null)}
        onSelect={handlePickModule}
      />

      {/* Scenario Settings Modal */}
      <ScenarioSettingsModal
        open={settingsOpen}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onSave={(next) => {
          setSettings(next);
          scheduleSave();
          pushToast('success', 'Scenario settings updated');
        }}
      />

      {/* Toasts */}
      <ScenarioToastStack toasts={toasts} onDismiss={dismiss} />
    </div>
  );
}
