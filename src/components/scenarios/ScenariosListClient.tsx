'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase/client';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Edit3,
  Folder,
  FolderInput,
  FolderPlus,
  History,
  LayoutGrid,
  List,
  Loader2,
  MoreVertical,
  Play,
  Plus,
  Search,
  Trash2,
  Upload,
  Webhook,
  Workflow,
  X,
  XCircle,
} from 'lucide-react';
import { CustomSelect } from '@/components/ui/CustomSelect';
import {
  BUILTIN_MODULE_CATALOG,
  findCatalogItem,
  mergeDynamicModules,
  resolveModuleIcon,
} from '@/lib/scenarios/catalog';
import {
  bulkDeleteScenarios,
  bulkUpdateScenarios,
  createFolder,
  createScenario,
  deleteFolder,
  deleteScenario,
  duplicateScenario,
  fetchModuleRegistry,
  fetchSavedConnections,
  fetchScenarioRuns,
  recordScenarioRun,
  saveScenario,
  subscribeFolders,
  subscribeScenarios,
} from '@/lib/scenarios/firestore';
import {
  buildBlueprintExport,
  parseAndValidateBlueprint,
} from '@/lib/scenarios/layout';
import { runScenarioInteractive } from '@/lib/scenarios/runner';
import type {
  ModuleCatalogItem,
  Scenario,
  ScenarioFolder,
  ScenarioRunResult,
} from '@/lib/types';
import { ScenarioToastStack, useScenarioToasts } from './ScenarioToast';

type StatusTab = 'all' | 'active' | 'inactive' | 'errors';
type SortKey = 'updated' | 'last_run' | 'name' | 'status';

const FOLDER_COLORS = ['#6366f1', '#10b981', '#0ea5e9', '#f59e0b', '#ec4899', '#8b5cf6'];

function formatRelativeTime(iso: string | null): string {
  if (!iso) return 'Never run';
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return 'Never run';
  const diffSec = Math.floor((Date.now() - ts) / 1000);
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(ts).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
}

function getOrderedChain(scenario: Scenario) {
  if (scenario.nodes.length === 0) return [];
  const triggers = scenario.nodes.filter((n) => n.type === 'trigger');
  const rest = scenario.nodes.filter((n) => n.type !== 'trigger');
  return [...triggers, ...rest].slice(0, 5);
}

export function ScenariosListClient() {
  const router = useRouter();
  const { toasts, pushToast, dismiss } = useScenarioToasts();
  const importRef = useRef<HTMLInputElement>(null);

  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [folders, setFolders] = useState<ScenarioFolder[]>([]);
  const [catalog, setCatalog] = useState<ModuleCatalogItem[]>(BUILTIN_MODULE_CATALOG);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Filters, Search, Sort & View Mode
  const [search, setSearch] = useState('');
  const [statusTab, setStatusTab] = useState<StatusTab>('all');
  const [folderFilter, setFolderFilter] = useState<string>('all'); // 'all' | 'uncategorised' | folderId
  const [sortBy, setSortBy] = useState<SortKey>('updated');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  // Selection, Menus & Modals
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [runningId, setRunningId] = useState<string | null>(null);

  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderColor, setNewFolderColor] = useState(FOLDER_COLORS[0]);
  const [savingFolder, setSavingFolder] = useState(false);

  const [moveTargetIds, setMoveTargetIds] = useState<string[] | null>(null);
  const [moveFolderId, setMoveFolderId] = useState<string>('uncategorised');
  const [deleteTargetIds, setDeleteTargetIds] = useState<string[] | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [historyScenario, setHistoryScenario] = useState<Scenario | null>(null);
  const [historyRuns, setHistoryRuns] = useState<ScenarioRunResult[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);


    // Subscribe to Firestore Scenarios (both userId & user_id) & Folders
  useEffect(() => {
    const auth = getFirebaseAuth();
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (!user?.uid) {
        setScenarios([]);
        setLoading(false);
        return;
      }

      const db = getFirebaseDb();
      const col = collection(db, 'scenarios');
      let docsCamel: Scenario[] = [];
      let docsSnake: Scenario[] = [];

      const emitMerged = () => {
        const map = new Map<string, Scenario>();
        for (const s of [...docsCamel, ...docsSnake]) {
          map.set(s.id, s);
        }
        setScenarios(Array.from(map.values()));
        setLoading(false);
        setLoadError(null);
      };

      const unsubCamel = onSnapshot(
        query(col, where('userId', '==', user.uid)),
        (snap) => {
          docsCamel = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Scenario);
          emitMerged();
        },
        (err) => {
          setLoadError(err.message);
          setLoading(false);
        }
      );

      const unsubSnake = onSnapshot(
        query(col, where('user_id', '==', user.uid)),
        (snap) => {
          docsSnake = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Scenario);
          emitMerged();
        },
        (err) => {
          setLoadError(err.message);
          setLoading(false);
        }
      );

      return () => {
        unsubCamel();
        unsubSnake();
      };
    });

    const unsubFolders = subscribeFolders((list) => setFolders(list));
    void Promise.all([fetchModuleRegistry(), fetchSavedConnections()]).then(
      ([registry, conns]) => {
        setCatalog(mergeDynamicModules(registry, conns));
      }
    );

    return () => {
      unsubAuth();
      unsubFolders();
    };
  }, []);

    void Promise.all([fetchModuleRegistry(), fetchSavedConnections()]).then(
      ([registry, conns]) => {
        setCatalog(mergeDynamicModules(registry, conns));
      }
    );

  // Close row menus on outside click
  useEffect(() => {
    if (!openMenuId) return;
    const close = () => setOpenMenuId(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [openMenuId]);

  const folderMap = useMemo(
    () => new Map(folders.map((f) => [f.id, f])),
    [folders]
  );

  const activeCount = useMemo(
    () => scenarios.filter((s) => s.isActive).length,
    [scenarios]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = scenarios.filter((s) => {
      if (statusTab === 'active' && !s.isActive) return false;
      if (statusTab === 'inactive' && s.isActive) return false;
      if (statusTab === 'errors' && s.lastRunStatus !== 'error') return false;

      if (folderFilter === 'uncategorised' && s.folderId) return false;
      if (
        folderFilter !== 'all' &&
        folderFilter !== 'uncategorised' &&
        s.folderId !== folderFilter
      ) {
        return false;
      }

      if (!q) return true;
      if (s.name.toLowerCase().includes(q)) return true;
      return s.nodes.some(
        (n) =>
          n.app.toLowerCase().includes(q) || n.label.toLowerCase().includes(q)
      );
    });

    list.sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'last_run') {
        return (Date.parse(b.lastRunAt || '') || 0) - (Date.parse(a.lastRunAt || '') || 0);
      }
      if (sortBy === 'status') {
        const score = (s: Scenario) =>
          s.lastRunStatus === 'error' ? 0 : s.isActive ? 1 : 2;
        return score(a) - score(b);
      }
      return (Date.parse(b.updatedAt || '') || 0) - (Date.parse(a.updatedAt || '') || 0);
    });
    return list;
  }, [scenarios, search, statusTab, folderFilter, sortBy]);

  // Optimistic On/Off Toggle with Rollback on Error
  const handleToggleActive = async (scenario: Scenario) => {
    const nextActive = !scenario.isActive;
    setScenarios((prev) =>
      prev.map((s) => (s.id === scenario.id ? { ...s, isActive: nextActive } : s))
    );
    try {
      await saveScenario(scenario.id, { isActive: nextActive });
      pushToast(
        'success',
        nextActive ? 'Scenario activated' : 'Scenario paused',
        scenario.name
      );
    } catch (err) {
      setScenarios((prev) =>
        prev.map((s) =>
          s.id === scenario.id ? { ...s, isActive: scenario.isActive } : s
        )
      );
      pushToast(
        'error',
        'Could not update status',
        err instanceof Error ? err.message : undefined
      );
    }
  };

  // Run Once directly from list card/row
  const handleRunOnce = async (scenario: Scenario) => {
    if (scenario.nodes.length === 0) {
      pushToast('warning', 'No modules in scenario', 'Open editor to add a trigger.');
      return;
    }
    setRunningId(scenario.id);
    setOpenMenuId(null);
    try {
      const result = await runScenarioInteractive({ scenario });
      await recordScenarioRun(result).catch(() => {});
      await saveScenario(scenario.id, {
        lastRunAt: result.createdAt,
        lastRunStatus: result.status,
        lastError: result.errorMessage,
      }).catch(() => {});
      if (result.status === 'success') {
        pushToast('success', 'Run succeeded', `${scenario.name} (${result.durationMs}ms)`);
      } else {
        pushToast(
          result.status === 'warning' ? 'warning' : 'error',
          result.status === 'warning' ? 'Run finished with warnings' : 'Run failed',
          result.errorMessage ?? scenario.name
        );
      }
    } finally {
      setRunningId(null);
    }
  };

  const handleDuplicate = async (scenario: Scenario) => {
    setOpenMenuId(null);
    try {
      const copy = await duplicateScenario(scenario);
      pushToast('success', 'Scenario duplicated', copy.name);
    } catch (err) {
      pushToast('error', 'Duplicate failed', err instanceof Error ? err.message : undefined);
    }
  };

  const handleExportBlueprint = (scenario: Scenario) => {
    setOpenMenuId(null);
    const bp = buildBlueprintExport(scenario);
    const blob = new Blob([JSON.stringify(bp, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${scenario.name.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'scenario'}_blueprint.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('success', 'Blueprint exported', scenario.name);
  };

  const handleImportBlueprint = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    const res = parseAndValidateBlueprint(text);
    if (!res.ok) {
      pushToast('error', 'Invalid Blueprint JSON', res.error);
      return;
    }
    try {
      const created = await createScenario({
        ...res.data,
        folderId:
          folderFilter !== 'all' && folderFilter !== 'uncategorised'
            ? folderFilter
            : null,
        isActive: false,
      });
      pushToast('success', 'Blueprint imported as draft', created.name);
      router.push(`/scenarios/${created.id}/edit`);
    } catch (err) {
      pushToast('error', 'Import failed', err instanceof Error ? err.message : undefined);
    }
  };

  const handleCreateFolder = async () => {
    if (!newFolderName.trim()) {
      pushToast('error', 'Folder name is required');
      return;
    }
    setSavingFolder(true);
    try {
      const created = await createFolder(newFolderName.trim(), newFolderColor);
      setFolderFilter(created.id);
      setNewFolderName('');
      setFolderModalOpen(false);
      pushToast('success', 'Folder created', created.name);
    } catch (err) {
      pushToast('error', 'Could not create folder', err instanceof Error ? err.message : undefined);
    } finally {
      setSavingFolder(false);
    }
  };

  const handleConfirmMove = async () => {
    if (!moveTargetIds || moveTargetIds.length === 0) return;
    const targetFolder = moveFolderId === 'uncategorised' ? null : moveFolderId;
    try {
      await bulkUpdateScenarios(moveTargetIds, { folderId: targetFolder });
      setMoveTargetIds(null);
      setSelectedIds([]);
      pushToast('success', `Moved ${moveTargetIds.length} scenario(s)`);
    } catch (err) {
      pushToast('error', 'Move failed', err instanceof Error ? err.message : undefined);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTargetIds || deleteTargetIds.length === 0) return;
    setDeleting(true);
    try {
      if (deleteTargetIds.length === 1) {
        await deleteScenario(deleteTargetIds[0]);
      } else {
        await bulkDeleteScenarios(deleteTargetIds);
      }
      setSelectedIds((prev) => prev.filter((id) => !deleteTargetIds.includes(id)));
      setDeleteTargetIds(null);
      pushToast('success', 'Deleted permanently');
    } catch (err) {
      pushToast('error', 'Delete failed', err instanceof Error ? err.message : undefined);
    } finally {
      setDeleting(false);
    }
  };

  const handleOpenHistory = async (scenario: Scenario) => {
    setOpenMenuId(null);
    setHistoryScenario(scenario);
    setHistoryLoading(true);
    try {
      const runs = await fetchScenarioRuns(scenario.id, 20);
      setHistoryRuns(runs);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleBulkToggle = async (active: boolean) => {
    if (selectedIds.length === 0) return;
    try {
      await bulkUpdateScenarios(selectedIds, { isActive: active });
      pushToast(
        'success',
        `${active ? 'Enabled' : 'Disabled'} ${selectedIds.length} scenario(s)`
      );
      setSelectedIds([]);
    } catch (err) {
      pushToast('error', 'Bulk update failed', err instanceof Error ? err.message : undefined);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const allSelected =
    filtered.length > 0 && filtered.every((s) => selectedIds.includes(s.id));

  const renderStatusPill = (scenario: Scenario) => {
    const isRunning = runningId === scenario.id || scenario.lastRunStatus === 'running';
    if (isRunning) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/10 px-2 py-0.5 text-[10px] font-bold text-blue-600 dark:text-blue-400">
          <Loader2 className="h-2.5 w-2.5 animate-spin" /> Running
        </span>
      );
    }
    if (scenario.lastRunStatus === 'success') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="h-2.5 w-2.5" /> Success
        </span>
      );
    }
    if (scenario.lastRunStatus === 'error') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 px-2 py-0.5 text-[10px] font-bold text-rose-600 dark:text-rose-400">
          <XCircle className="h-2.5 w-2.5" /> Error
        </span>
      );
    }
    if (scenario.lastRunStatus === 'warning') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400">
          <AlertTriangle className="h-2.5 w-2.5" /> Warning
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-slate-200/70 px-2 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
        Never run
      </span>
    );
  };

  const renderQuickMenu = (scenario: Scenario) => (
    <div className="relative" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        aria-label="Scenario actions"
        onClick={() => setOpenMenuId((prev) => (prev === scenario.id ? null : scenario.id))}
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-slate-400 transition hover:border-slate-200 hover:bg-slate-100 hover:text-slate-700 dark:hover:border-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
      >
        <MoreVertical className="h-4 w-4" />
      </button>

      {openMenuId === scenario.id && (
        <div className="absolute right-0 top-9 z-40 w-48 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-slate-700 dark:bg-slate-900">
          <Link
            href={`/scenarios/${scenario.id}/edit`}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Edit3 className="h-3.5 w-3.5 text-indigo-500" /> Edit
          </Link>
          <button
            type="button"
            onClick={() => void handleRunOnce(scenario)}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Play className="h-3.5 w-3.5 text-emerald-500" /> Run Once
          </button>
          <button
            type="button"
            onClick={() => void handleDuplicate(scenario)}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Copy className="h-3.5 w-3.5 text-slate-400" /> Duplicate
          </button>
          <button
            type="button"
            onClick={() => {
              setOpenMenuId(null);
              setMoveFolderId(scenario.folderId || 'uncategorised');
              setMoveTargetIds([scenario.id]);
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <FolderInput className="h-3.5 w-3.5 text-amber-500" /> Move to Folder
          </button>
          <button
            type="button"
            onClick={() => handleExportBlueprint(scenario)}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5 text-sky-500" /> Export Blueprint JSON
          </button>
          <button
            type="button"
            onClick={() => void handleOpenHistory(scenario)}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <History className="h-3.5 w-3.5 text-violet-500" /> View Run History
          </button>
          <div className="my-1 h-px bg-slate-100 dark:bg-slate-800" />
          <button
            type="button"
            onClick={() => {
              setOpenMenuId(null);
              setDeleteTargetIds([scenario.id]);
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
          >
            <Trash2 className="h-3.5 w-3.5" /> Delete
          </button>
        </div>
      )}
    </div>
  );

  const renderMiniChain = (scenario: Scenario) => {
    const chain = getOrderedChain(scenario);
    if (chain.length === 0) {
      return <span className="text-[11px] text-slate-400">Empty canvas</span>;
    }
    return (
      <div className="flex items-center gap-1 overflow-hidden">
        {chain.map((node, idx) => {
          const item = findCatalogItem(catalog, node.moduleId);
          const Icon = resolveModuleIcon(item?.icon);
          return (
            <div key={node.id} className="flex items-center gap-1">
              <span
                title={`${node.label} (${node.app})`}
                style={{ backgroundColor: item?.color ?? '#6366f1' }}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white shadow-sm ring-1 ring-black/5"
              >
                <Icon className="h-3.5 w-3.5" />
              </span>
              {idx < chain.length - 1 && (
                <ArrowRight className="h-3 w-3 shrink-0 text-slate-300 dark:text-slate-600" />
              )}
            </div>
          );
        })}
        {scenario.nodes.length > 5 && (
          <span className="ml-0.5 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            +{scenario.nodes.length - 5}
          </span>
        )}
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
      <input
        ref={importRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => void handleImportBlueprint(e)}
      />

      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
            Scenarios
          </h1>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            {activeCount} active
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Upload className="h-3.5 w-3.5 text-indigo-500" />
            Import Blueprint (JSON)
          </button>
          <Link
            href="/scenarios/new"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Create Scenario
          </Link>
        </div>
      </div>

      {/* Folder Filter Chips */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setFolderFilter('all')}
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
            folderFilter === 'all'
              ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
              : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          All Scenarios
          <span className="text-[10px] opacity-70">{scenarios.length}</span>
        </button>

        <button
          type="button"
          onClick={() => setFolderFilter('uncategorised')}
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
            folderFilter === 'uncategorised'
              ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
              : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          <Folder className="h-3 w-3 opacity-70" />
          Uncategorised
        </button>

        {folders.map((folder) => {
          const isSelected = folderFilter === folder.id;
          return (
            <div
              key={folder.id}
              className={`group inline-flex items-center gap-1 rounded-full border pl-2.5 pr-1.5 py-1 text-xs font-semibold transition ${
                isSelected
                  ? 'border-indigo-500 bg-indigo-600 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              <button
                type="button"
                onClick={() => setFolderFilter(folder.id)}
                className="inline-flex items-center gap-1.5"
              >
                <span
                  style={{ backgroundColor: isSelected ? '#ffffff' : folder.color }}
                  className="h-2 w-2 rounded-full"
                />
                <span>{folder.name}</span>
              </button>
              <button
                type="button"
                title="Delete folder"
                onClick={() => {
                  void deleteFolder(folder.id).then(() => {
                    if (folderFilter === folder.id) setFolderFilter('all');
                    pushToast('info', 'Folder deleted', folder.name);
                  });
                }}
                className="ml-0.5 rounded-full p-0.5 opacity-60 hover:bg-black/15 hover:opacity-100"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </div>
          );
        })}

        <button
          type="button"
          onClick={() => setFolderModalOpen(true)}
          className="inline-flex items-center gap-1 rounded-full border border-dashed border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-500 transition hover:border-indigo-500 hover:text-indigo-600 dark:border-slate-700 dark:text-slate-400"
        >
          <FolderPlus className="h-3.5 w-3.5" />
          New Folder
        </button>
      </div>

      {/* Compact Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex min-w-[220px] flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 focus-within:border-indigo-500 focus-within:bg-white dark:border-slate-700/80 dark:bg-slate-950">
          <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by scenario or app name..."
            className="w-full bg-transparent text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-950">
          {([
            ['all', 'All'],
            ['active', 'Active'],
            ['inactive', 'Inactive'],
            ['errors', 'Errors'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusTab(key)}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                statusTab === key
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="w-40">
            <CustomSelect
              size="sm"
              value={sortBy}
              onChange={(v) => setSortBy(v as SortKey)}
              options={[
                { value: 'updated', label: 'Last updated' },
                { value: 'last_run', label: 'Last run' },
                { value: 'name', label: 'Name A–Z' },
                { value: 'status', label: 'Status' },
              ]}
            />
          </div>
          <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-950">
            <button
              type="button"
              aria-label="Grid view"
              onClick={() => setViewMode('grid')}
              className={`rounded-lg p-1.5 transition ${
                viewMode === 'grid'
                  ? 'bg-white text-indigo-600 shadow-sm dark:bg-slate-800 dark:text-indigo-400'
                  : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label="List view"
              onClick={() => setViewMode('list')}
              className={`rounded-lg p-1.5 transition ${
                viewMode === 'list'
                  ? 'bg-white text-indigo-600 shadow-sm dark:bg-slate-800 dark:text-indigo-400'
                  : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {loadError && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-600 dark:text-rose-300">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>Failed to load scenarios from Firestore: {loadError}</span>
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      ) : scenarios.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center dark:border-slate-800 dark:bg-slate-900/60">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-600 ring-1 ring-indigo-500/20 dark:text-indigo-400">
            <Workflow className="h-8 w-8" />
          </div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            No scenarios yet
          </h2>
          <p className="mt-1.5 max-w-sm text-xs text-slate-500 dark:text-slate-400">
            Build your first personal automation visually using webhooks, schedules, routers, and HTTP or app connectors.
          </p>
          <Link
            href="/scenarios/new"
            className="mt-6 inline-flex h-10 items-center gap-2 rounded-xl bg-indigo-600 px-5 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Create your first scenario
          </Link>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          No scenarios match your current search or filters.
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((scenario) => {
            const folder = scenario.folderId ? folderMap.get(scenario.folderId) : null;
            const isSelected = selectedIds.includes(scenario.id);
            return (
              <div
                key={scenario.id}
                className={`group relative flex flex-col rounded-2xl border bg-white p-4 shadow-sm transition hover:shadow-md dark:bg-slate-900 ${
                  isSelected
                    ? 'border-indigo-500 ring-2 ring-indigo-500/25'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <button
                      type="button"
                      aria-label={`Select ${scenario.name}`}
                      onClick={() => toggleSelect(scenario.id)}
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                        isSelected
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-950'
                      }`}
                    >
                      {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                    </button>
                    {renderMiniChain(scenario)}
                  </div>
                  {renderQuickMenu(scenario)}
                </div>

                <Link
                  href={`/scenarios/${scenario.id}/edit`}
                  className="mt-4 block truncate text-sm font-bold text-slate-900 transition hover:text-indigo-600 dark:text-slate-100 dark:hover:text-indigo-400"
                >
                  {scenario.name}
                </Link>

                <div className="mb-4 mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {scenario.triggerType === 'schedule' ? (
                      <>
                        <Calendar className="h-2.5 w-2.5 text-sky-500" /> Scheduled
                      </>
                    ) : (
                      <>
                        <Webhook className="h-2.5 w-2.5 text-violet-500" /> Instant Webhook
                      </>
                    )}
                  </span>
                  {folder && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      <span
                        style={{ backgroundColor: folder.color }}
                        className="h-1.5 w-1.5 rounded-full"
                      />
                      {folder.name}
                    </span>
                  )}
                </div>

                <div className="mt-auto flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => void handleOpenHistory(scenario)}
                    className="flex items-center gap-1.5 text-left transition hover:opacity-80"
                  >
                    {renderStatusPill(scenario)}
                    <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
                      <Clock className="h-2.5 w-2.5" />
                      {formatRelativeTime(scenario.lastRunAt)}
                    </span>
                  </button>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={scenario.isActive}
                    aria-label={`Toggle ${scenario.name}`}
                    onClick={() => void handleToggleActive(scenario)}
                    className={`relative h-5 w-9 shrink-0 rounded-full transition ${
                      scenario.isActive
                        ? 'bg-emerald-500'
                        : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition ${
                        scenario.isActive ? 'translate-x-4 left-0.5' : 'left-0.5'
                      }`}
                    />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-950">
              <tr>
                <th className="w-10 px-4 py-3">
                  <button
                    type="button"
                    aria-label="Select all visible scenarios"
                    onClick={() =>
                      setSelectedIds(allSelected ? [] : filtered.map((s) => s.id))
                    }
                    className={`flex h-4 w-4 items-center justify-center rounded border ${
                      allSelected
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-900'
                    }`}
                  >
                    {allSelected && <Check className="h-3 w-3 stroke-[3]" />}
                  </button>
                </th>
                <th className="px-4 py-3">Scenario</th>
                <th className="px-4 py-3">Flow</th>
                <th className="px-4 py-3">Trigger</th>
                <th className="px-4 py-3">Last Run</th>
                <th className="px-4 py-3">Active</th>
                <th className="w-14 px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((scenario) => {
                const folder = scenario.folderId ? folderMap.get(scenario.folderId) : null;
                const isSelected = selectedIds.includes(scenario.id);
                return (
                  <tr
                    key={scenario.id}
                    className={`transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40 ${
                      isSelected ? 'bg-indigo-50/40 dark:bg-indigo-500/10' : ''
                    }`}
                  >
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSelect(scenario.id)}
                        className={`flex h-4 w-4 items-center justify-center rounded border ${
                          isSelected
                            ? 'border-indigo-600 bg-indigo-600 text-white'
                            : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-950'
                        }`}
                      >
                        {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/scenarios/${scenario.id}/edit`}
                        className="font-bold text-slate-900 hover:text-indigo-600 dark:text-slate-100 dark:hover:text-indigo-400"
                      >
                        {scenario.name}
                      </Link>
                      {folder && (
                        <div className="mt-0.5 flex items-center gap-1 text-[10px] text-slate-400">
                          <span
                            style={{ backgroundColor: folder.color }}
                            className="h-1.5 w-1.5 rounded-full"
                          />
                          {folder.name}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">{renderMiniChain(scenario)}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-300">
                        {scenario.triggerType === 'schedule' ? (
                          <>
                            <Calendar className="h-3 w-3 text-sky-500" /> Scheduled
                          </>
                        ) : (
                          <>
                            <Webhook className="h-3 w-3 text-violet-500" /> Webhook
                          </>
                        )}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => void handleOpenHistory(scenario)}
                        className="flex flex-col items-start gap-0.5"
                      >
                        {renderStatusPill(scenario)}
                        <span className="text-[10px] text-slate-400">
                          {formatRelativeTime(scenario.lastRunAt)}
                        </span>
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={scenario.isActive}
                        onClick={() => void handleToggleActive(scenario)}
                        className={`relative h-5 w-9 rounded-full transition ${
                          scenario.isActive
                            ? 'bg-emerald-500'
                            : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition ${
                            scenario.isActive ? 'translate-x-4 left-0.5' : 'left-0.5'
                          }`}
                        />
                      </button>
                    </td>
                    <td className="px-4 py-3">{renderQuickMenu(scenario)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Floating Bottom Bulk Selection Bar */}
      {selectedIds.length > 0 && (
        <div className="fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-2xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs text-white shadow-2xl">
          <span className="font-bold text-indigo-300">
            {selectedIds.length} selected
          </span>
          <div className="mx-1 h-4 w-px bg-slate-700" />
          <button
            type="button"
            onClick={() => void handleBulkToggle(true)}
            className="rounded-lg bg-emerald-500/20 px-2.5 py-1 font-semibold text-emerald-300 hover:bg-emerald-500/30"
          >
            Enable
          </button>
          <button
            type="button"
            onClick={() => void handleBulkToggle(false)}
            className="rounded-lg bg-slate-700/80 px-2.5 py-1 font-semibold text-slate-200 hover:bg-slate-700"
          >
            Disable
          </button>
          <button
            type="button"
            onClick={() => {
              setMoveFolderId('uncategorised');
              setMoveTargetIds([...selectedIds]);
            }}
            className="rounded-lg bg-amber-500/20 px-2.5 py-1 font-semibold text-amber-300 hover:bg-amber-500/30"
          >
            Move to Folder
          </button>
          <button
            type="button"
            onClick={() => setDeleteTargetIds([...selectedIds])}
            className="rounded-lg bg-rose-500/20 px-2.5 py-1 font-semibold text-rose-300 hover:bg-rose-500/30"
          >
            Delete
          </button>
          <button
            type="button"
            onClick={() => setSelectedIds([])}
            className="ml-1 rounded p-1 text-slate-400 hover:text-white"
            aria-label="Clear selection"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* New Folder Modal */}
      {folderModalOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          onClick={() => setFolderModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          >
            <h3 className="text-sm font-bold">New Folder</h3>
            <div className="mt-3 space-y-3 text-xs">
              <input
                autoFocus
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && void handleCreateFolder()}
                placeholder="e.g. YouTube Pipelines"
                className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
              />
              <div className="flex items-center gap-2">
                {FOLDER_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    style={{ backgroundColor: c }}
                    onClick={() => setNewFolderColor(c)}
                    className={`h-6 w-6 rounded-full transition ${
                      newFolderColor === c ? 'ring-2 ring-slate-900 ring-offset-2 dark:ring-white' : ''
                    }`}
                  />
                ))}
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFolderModalOpen(false)}
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingFolder}
                onClick={() => void handleCreateFolder()}
                className="rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                {savingFolder ? 'Creating...' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Move to Folder Modal */}
      {moveTargetIds && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          onClick={() => setMoveTargetIds(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          >
            <h3 className="text-sm font-bold">
              Move {moveTargetIds.length} scenario(s)
            </h3>
            <div className="mt-3">
              <CustomSelect
                value={moveFolderId}
                onChange={(v) => setMoveFolderId(v)}
                options={[
                  { value: 'uncategorised', label: 'Uncategorised' },
                  ...folders.map((f) => ({ value: f.id, label: f.name })),
                ]}
              />
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMoveTargetIds(null)}
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmMove()}
                className="rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white"
              >
                Move
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTargetIds && (
        <div
          className="fixed inset-0 z-[125] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          onClick={() => setDeleteTargetIds(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-rose-500/30 bg-white p-5 shadow-2xl dark:bg-slate-900"
          >
            <h3 className="text-sm font-bold text-rose-600 dark:text-rose-400">
              Delete {deleteTargetIds.length} scenario(s)?
            </h3>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              This permanently removes the selected scenario(s) and their canvas graph from Firestore.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTargetIds(null)}
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="rounded-xl bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
              >
                {deleting ? 'Deleting...' : 'Delete permanently'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inline Run History Modal */}
      {historyScenario && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          onClick={() => setHistoryScenario(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[80vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold">
                  <History className="h-4 w-4 text-violet-500" />
                  Run History — {historyScenario.name}
                </h3>
                <p className="text-[10px] text-slate-400">
                  Latest 20 execution records from Firestore
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryScenario(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 text-xs">
              {historyLoading ? (
                <div className="flex items-center justify-center py-10 text-slate-500">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading run history...
                </div>
              ) : historyRuns.length === 0 ? (
                <div className="py-10 text-center text-slate-400">
                  No execution runs recorded for this scenario yet.
                </div>
              ) : (
                <div className="space-y-2">
                  {historyRuns.map((run) => (
                    <div
                      key={run.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            run.status === 'success'
                              ? 'bg-emerald-500/15 text-emerald-600'
                              : run.status === 'warning'
                                ? 'bg-amber-500/15 text-amber-600'
                                : 'bg-rose-500/15 text-rose-600'
                          }`}
                        >
                          {run.status}
                        </span>
                        <span className="font-mono text-[10px] text-slate-400">
                          {new Date(run.createdAt).toLocaleString('en-IN')} · {run.durationMs}ms
                        </span>
                      </div>
                      {run.errorMessage && (
                        <p className="mt-1.5 font-mono text-[11px] text-rose-500">
                          {run.errorMessage}
                        </p>
                      )}
                      <p className="mt-1 text-[10px] text-slate-400">
                        {run.steps.length} step(s) executed · Mode: {run.mode}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ScenarioToastStack toasts={toasts} onDismiss={dismiss} />
    </div>
  );
}
