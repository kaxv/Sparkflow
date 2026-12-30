'use client';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckSquare, Copy, Download, Folder, FolderPlus, Grid, History, Layers,
  List, Loader2, MoreVertical, Pencil, Play, Plus, Search, Trash2, X,
} from 'lucide-react';
import { getModuleIcon } from '@/lib/icons';
import type { ModuleDefinition, Workflow } from '@/lib/types';
import { ConfirmModal } from './ConfirmModal';
import { CustomSelect } from './CustomSelect';
import { useWorkspace } from './WorkspaceProvider';

const STATUS_TABS = ['All', 'Active', 'Inactive', 'Errors', 'Draft'] as const;
const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest First' },
  { value: 'name', label: 'Name (A-Z)' },
  { value: 'runs', label: 'Most Operations' },
  { value: 'last_run', label: 'Last Run' },
];
const TRIGGER_OPTIONS = [
  { value: 'all', label: 'All Triggers' },
  { value: 'instant', label: 'Instant / Webhook' },
  { value: 'scheduled', label: 'Scheduled' },
];

export function ScenariosClient() {
  const {
    folders, createFolder, deleteFolder, scenarioFoldersMap, assignScenarioFolder,
    openCreateScenarioModal, pushToast, addAuditLog, canEdit,
  } = useWorkspace();

  const [items, setItems] = useState<Workflow[]>([]);
  const [modules, setModules] = useState<ModuleDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusTab, setStatusTab] = useState<(typeof STATUS_TABS)[number]>('All');
  const [triggerFilter, setTriggerFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [selectedFolder, setSelectedFolder] = useState<string>('all');
  const [newFolderName, setNewFolderName] = useState('');
  const [showFolderInput, setShowFolderInput] = useState(false);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [moveModalId, setMoveModalId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Workflow | null>(null);
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [draggingScenarioId, setDraggingScenarioId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [wfRes, modRes] = await Promise.all([
        fetch('/api/workflows?limit=100'),
        fetch('/api/modules'),
      ]);
      const wfData = (await wfRes.json().catch(() => ({ items: [] }))) as { items?: Workflow[] };
      const modData = (await modRes.json().catch(() => [])) as ModuleDefinition[];
      setItems(Array.isArray(wfData.items) ? wfData.items : []);
      setModules(Array.isArray(modData) ? modData : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadData(); }, [loadData]);

  const moduleMap = useMemo(() => new Map(modules.map((m) => [m.slug, m])), [modules]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = items.filter((wf) => {
      const fId = scenarioFoldersMap[wf.id] || wf.folder_id || null;
      if (selectedFolder === 'uncategorised' && fId) return false;
      if (selectedFolder !== 'all' && selectedFolder !== 'uncategorised' && fId !== selectedFolder) return false;

      if (statusTab === 'Active' && !wf.is_active) return false;
      if (statusTab === 'Inactive' && (wf.is_active || wf.is_draft)) return false;
      if (statusTab === 'Errors' && !(wf.last_error || wf.paused_reason)) return false;
      if (statusTab === 'Draft' && !(wf.is_draft || (wf.steps ?? []).length === 0)) return false;

      const isInstant = !wf.schedule || wf.schedule === 'instant';
      if (triggerFilter === 'instant' && !isInstant) return false;
      if (triggerFilter === 'scheduled' && isInstant) return false;

      if (q) {
        const hitName = wf.name.toLowerCase().includes(q);
        const hitPurpose = (wf.purpose || wf.description || '').toLowerCase().includes(q);
        const hitApp = (wf.steps ?? []).some((s) => {
          const d = moduleMap.get(s.module_slug);
          return (d?.app_name || d?.name || s.module_slug).toLowerCase().includes(q);
        });
        if (!hitName && !hitPurpose && !hitApp) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'runs') return Number(b.total_runs || 0) - Number(a.total_runs || 0);
      if (sortBy === 'last_run') return new Date(b.last_run_at || 0).getTime() - new Date(a.last_run_at || 0).getTime();
      return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
    });
    return list;
  }, [items, search, statusTab, triggerFilter, sortBy, selectedFolder, scenarioFoldersMap, moduleMap]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id); else n.add(id);
      return n;
    });
  };

  async function toggleActive(wf: Workflow) {
    if (!canEdit) return;
    const next = !wf.is_active;
    const res = await fetch(`/api/workflows/${wf.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active: next }),
    });
    if (res.ok) {
      setItems((prev) => prev.map((x) => (x.id === wf.id ? { ...x, is_active: next, paused_reason: next ? null : x.paused_reason } : x)));
      addAuditLog('scenario.toggled', wf.name, `Switched scenario ${next ? 'ON' : 'OFF'}.`);
      pushToast('success', next ? 'Scenario Activated' : 'Scenario Paused', wf.name);
    }
  }

  async function runOnce(wf: Workflow) {
    setRunningId(wf.id);
    setOpenMenuId(null);
    const res = await fetch(`/api/workflows/${wf.id}/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ use_existing: true }),
    });
    setRunningId(null);
    if (res.ok) pushToast('success', 'Run Completed', `${wf.name} executed cleanly.`);
    else pushToast('error', 'Run Failed', `Inspect execution history for ${wf.name}.`);
  }

  async function duplicate(wf: Workflow) {
    setOpenMenuId(null);
    const res = await fetch(`/api/workflows/${wf.id}/clone`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: `${wf.name} (Copy)` }),
    });
    if (res.ok) {
      pushToast('success', 'Scenario Duplicated', `${wf.name} (Copy)`);
      await loadData();
    }
  }

  function exportBlueprint(wf: Workflow) {
    setOpenMenuId(null);
    const blob = new Blob([JSON.stringify({ name: wf.name, purpose: wf.purpose || wf.description, schedule: wf.schedule, steps: wf.steps, unlinked_steps: wf.unlinked_steps }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${wf.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-blueprint.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('success', 'Blueprint Exported', wf.name);
  }

  async function confirmDeleteOne() {
    if (!deleteTarget) return;
    await fetch(`/api/workflows/${deleteTarget.id}`, { method: 'DELETE' });
    setItems((prev) => prev.filter((x) => x.id !== deleteTarget.id));
    addAuditLog('scenario.deleted', deleteTarget.name, 'Deleted scenario permanently.');
    pushToast('info', 'Scenario Deleted', deleteTarget.name);
    setDeleteTarget(null);
  }

  async function bulkUpdateActive(nextActive: boolean) {
    const ids = Array.from(selectedIds);
    await Promise.all(ids.map((id) => fetch(`/api/workflows/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ is_active: nextActive }) })));
    setItems((prev) => prev.map((x) => (selectedIds.has(x.id) ? { ...x, is_active: nextActive } : x)));
    setSelectedIds(new Set());
    pushToast('success', `${ids.length} Scenarios ${nextActive ? 'Enabled' : 'Disabled'}`);
  }

  async function bulkDelete() {
    const ids = Array.from(selectedIds);
    await Promise.all(ids.map((id) => fetch(`/api/workflows/${id}`, { method: 'DELETE' })));
    setItems((prev) => prev.filter((x) => !selectedIds.has(x.id)));
    setSelectedIds(new Set());
    setBulkDeleteConfirm(false);
    pushToast('info', `${ids.length} Scenarios Deleted`);
  }

  const renderChain = (wf: Workflow) => {
    const chain = (wf.steps ?? []).slice(0, 5);
    if (chain.length === 0) return <span className="rounded-lg bg-slate-100 px-2 py-1 text-[10px] text-slate-400 dark:bg-slate-800">Empty canvas</span>;
    return (
      <div className="flex items-center -space-x-1">
        {chain.map((s) => {
          const def = moduleMap.get(s.module_slug);
          const Icon = getModuleIcon(def?.icon);
          return (
            <span
              key={s.id}
              title={def?.name || s.label}
              className="flex h-7 w-7 items-center justify-center rounded-lg border-2 border-white text-white shadow-sm dark:border-slate-900"
              style={{ backgroundColor: def?.color || '#6366f1' }}
            >
              <Icon className="h-3.5 w-3.5" />
            </span>
          );
        })}
        {(wf.steps ?? []).length > 5 && (
          <span className="flex h-7 items-center justify-center rounded-lg border-2 border-white bg-slate-200 px-1.5 text-[10px] font-bold text-slate-600 dark:border-slate-900 dark:bg-slate-800 dark:text-slate-300">
            +{(wf.steps ?? []).length - 5}
          </span>
        )}
      </div>
    );
  };

  return (
    <div className="mx-auto flex max-w-[1440px] flex-col gap-5 lg:flex-row">
      {/* Folder Sidebar */}
      <aside className="w-full shrink-0 space-y-2 rounded-2xl border border-slate-200 bg-white p-3 lg:w-60 dark:border-slate-800 dark:bg-slate-900 h-fit">
        <div className="flex items-center justify-between px-2 py-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Folders</span>
          {canEdit && (
            <button type="button" onClick={() => setShowFolderInput((v) => !v)} className="rounded-lg p-1 text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-950/30" title="New Folder">
              <FolderPlus className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {showFolderInput && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newFolderName.trim()) return;
              createFolder(newFolderName.trim(), '#6366f1');
              setNewFolderName('');
              setShowFolderInput(false);
            }}
            className="flex gap-1 px-1 pb-1"
          >
            <input autoFocus value={newFolderName} onChange={(e) => setNewFolderName(e.target.value)} placeholder="Folder name..." className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950" />
            <button type="submit" className="rounded-lg bg-indigo-600 px-2 text-xs font-bold text-white">Add</button>
          </form>
        )}

        <button type="button" onClick={() => setSelectedFolder('all')} className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-xs font-medium ${selectedFolder === 'all' ? 'bg-indigo-600 text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
          <span className="inline-flex items-center gap-2"><Layers className="h-3.5 w-3.5" /> All Scenarios</span>
          <span className="text-[10px] opacity-80">{items.length}</span>
        </button>

        <button
          type="button"
          onClick={() => setSelectedFolder('uncategorised')}
          onDragOver={(e) => e.preventDefault()}
          onDrop={() => { if (draggingScenarioId) { assignScenarioFolder(draggingScenarioId, null); pushToast('info', 'Moved to Uncategorised'); } }}
          className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-xs font-medium ${selectedFolder === 'uncategorised' ? 'bg-indigo-600 text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`}
        >
          <span className="inline-flex items-center gap-2"><Folder className="h-3.5 w-3.5" /> Uncategorised</span>
          <span className="text-[10px] opacity-80">{items.filter((x) => !(scenarioFoldersMap[x.id] || x.folder_id)).length}</span>
        </button>

        {folders.map((fld) => {
          const count = items.filter((x) => (scenarioFoldersMap[x.id] || x.folder_id) === fld.id).length;
          return (
            <div
              key={fld.id}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (draggingScenarioId) {
                  assignScenarioFolder(draggingScenarioId, fld.id);
                  pushToast('success', `Moved to ${fld.name}`);
                }
              }}
              className={`group flex items-center justify-between rounded-xl px-2.5 py-2 text-xs font-medium transition ${selectedFolder === fld.id ? 'bg-indigo-600 text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`}
            >
              <button type="button" onClick={() => setSelectedFolder(fld.id)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: fld.color }} />
                <span className="truncate">{fld.name}</span>
              </button>
              <div className="flex items-center gap-1">
                <span className="text-[10px] opacity-75">{count}</span>
                {canEdit && (
                  <button type="button" onClick={() => deleteFolder(fld.id)} className="hidden opacity-60 hover:opacity-100 group-hover:inline">
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
        <p className="px-2 pt-2 text-[10px] text-slate-400">Tip: Drag any scenario card onto a folder to move it.</p>
      </aside>

      {/* Main Content */}
      <div className="min-w-0 flex-1 space-y-4">
        {/* Filter Toolbar */}
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1">
              {STATUS_TABS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setStatusTab(t)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${statusTab === t ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'}`}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-xl border border-slate-200 p-0.5 dark:border-slate-700">
                <button type="button" onClick={() => setViewMode('grid')} className={`rounded-lg p-1.5 ${viewMode === 'grid' ? 'bg-indigo-600 text-white' : 'text-slate-400'}`} title="Grid view"><Grid className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => setViewMode('list')} className={`rounded-lg p-1.5 ${viewMode === 'list' ? 'bg-indigo-600 text-white' : 'text-slate-400'}`} title="List view"><List className="h-3.5 w-3.5" /></button>
              </div>
              {canEdit && (
                <button type="button" onClick={() => openCreateScenarioModal({ folderId: selectedFolder !== 'all' && selectedFolder !== 'uncategorised' ? selectedFolder : null })} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700">
                  <Plus className="h-3.5 w-3.5" /> Create scenario
                </button>
              )}
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-12">
            <div className="relative sm:col-span-6">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by scenario name, purpose, or app..." className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <div className="sm:col-span-3">
              <CustomSelect compact value={triggerFilter} onChange={setTriggerFilter} options={TRIGGER_OPTIONS} />
            </div>
            <div className="sm:col-span-3">
              <CustomSelect compact value={sortBy} onChange={setSortBy} options={SORT_OPTIONS} />
            </div>
          </div>
        </div>

        {/* Bulk Selection Bar */}
        {selectedIds.size > 0 && canEdit && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-500/40 bg-indigo-50 px-4 py-2.5 text-xs dark:bg-indigo-950/30">
            <span className="inline-flex items-center gap-2 font-bold text-indigo-700 dark:text-indigo-300">
              <CheckSquare className="h-4 w-4" /> {selectedIds.size} selected
            </span>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => void bulkUpdateActive(true)} className="rounded-lg bg-emerald-600 px-3 py-1 font-semibold text-white">Enable</button>
              <button type="button" onClick={() => void bulkUpdateActive(false)} className="rounded-lg bg-amber-500 px-3 py-1 font-semibold text-white">Disable</button>
              <button type="button" onClick={() => setBulkDeleteConfirm(true)} className="rounded-lg bg-rose-600 px-3 py-1 font-semibold text-white">Delete</button>
              <button type="button" onClick={() => setSelectedIds(new Set())} className="rounded-lg border border-slate-300 px-2.5 py-1 dark:border-slate-700">Clear</button>
            </div>
          </div>
        )}

        {/* Loading / Empty / Items */}
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3].map((i) => <div key={i} className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-3xl border-2 border-dashed border-slate-300 bg-white/70 p-12 text-center dark:border-slate-700 dark:bg-slate-900/50">
            <Layers className="mx-auto h-10 w-10 text-indigo-400" />
            <h3 className="mt-3 text-sm font-bold">No scenarios match your view</h3>
            <p className="mt-1 text-xs text-slate-500">Create a new scenario by entering its Name and Purpose, then attach modules on the visual canvas.</p>
            <button type="button" onClick={() => openCreateScenarioModal()} className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700">
              <Plus className="h-3.5 w-3.5" /> Create scenario
            </button>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((wf) => (
              <div
                key={wf.id}
                draggable={canEdit}
                onDragStart={() => setDraggingScenarioId(wf.id)}
                onDragEnd={() => setDraggingScenarioId(null)}
                className="relative flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-indigo-400 dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <input type="checkbox" checked={selectedIds.has(wf.id)} onChange={() => toggleSelect(wf.id)} className="h-3.5 w-3.5 accent-indigo-600" />
                      {renderChain(wf)}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={!canEdit}
                        onClick={() => void toggleActive(wf)}
                        className={`h-5 w-9 rounded-full p-0.5 transition ${wf.is_active ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'}`}
                        title={wf.is_active ? 'Active — click to pause' : 'Paused — click to activate'}
                      >
                        <span className={`block h-4 w-4 rounded-full bg-white shadow transition-transform ${wf.is_active ? 'translate-x-4' : 'translate-x-0'}`} />
                      </button>
                      <div className="relative">
                        <button type="button" onClick={() => setOpenMenuId(openMenuId === wf.id ? null : wf.id)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
                          <MoreVertical className="h-4 w-4" />
                        </button>
                        {openMenuId === wf.id && (
                          <div className="absolute right-0 z-40 mt-1 w-44 rounded-xl border border-slate-200 bg-white p-1 text-xs shadow-2xl dark:border-slate-700 dark:bg-slate-900">
                            <Link href={`/scenarios/${wf.id}/edit`} className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"><Pencil className="h-3.5 w-3.5" /> Edit canvas</Link>
                            <button type="button" onClick={() => void runOnce(wf)} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"><Play className="h-3.5 w-3.5" /> Run once</button>
                            <button type="button" onClick={() => void duplicate(wf)} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"><Copy className="h-3.5 w-3.5" /> Duplicate</button>
                            <button type="button" onClick={() => { setOpenMenuId(null); setMoveModalId(wf.id); }} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"><Folder className="h-3.5 w-3.5" /> Move to folder</button>
                            <button type="button" onClick={() => exportBlueprint(wf)} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"><Download className="h-3.5 w-3.5" /> Export blueprint</button>
                            <Link href="/history" className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"><History className="h-3.5 w-3.5" /> View history</Link>
                            {canEdit && (
                              <button type="button" onClick={() => { setOpenMenuId(null); setDeleteTarget(wf); }} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"><Trash2 className="h-3.5 w-3.5" /> Delete</button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <Link href={`/scenarios/${wf.id}/edit`} className="mt-3 block">
                    <h3 className="truncate text-sm font-bold text-slate-900 hover:text-indigo-600 dark:text-slate-100 dark:hover:text-indigo-400">{wf.name}</h3>
                    <p className="mt-1 line-clamp-2 text-[11px] text-slate-500 dark:text-slate-400">
                      {wf.purpose || wf.description || 'No purpose provided.'}
                    </p>
                  </Link>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[10px] dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {wf.schedule && wf.schedule !== 'instant' ? wf.schedule : 'Instant webhook'}
                    </span>
                    <span className="text-slate-400">{wf.total_runs || 0} ops</span>
                  </div>
                  {runningId === wf.id ? (
                    <span className="inline-flex items-center gap-1 text-indigo-500"><Loader2 className="h-3 w-3 animate-spin" /> Running</span>
                  ) : wf.last_error ? (
                    <span className="rounded-full bg-rose-500/15 px-2 py-0.5 font-bold text-rose-500">Error</span>
                  ) : wf.is_active ? (
                    <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-bold text-emerald-600 dark:text-emerald-400">Active</span>
                  ) : (
                    <span className="rounded-full bg-slate-500/15 px-2 py-0.5 font-bold text-slate-500">{wf.is_draft ? 'Draft' : 'Paused'}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
                <tr>
                  <th className="px-4 py-2.5"></th>
                  <th className="px-4 py-2.5">Flow</th>
                  <th className="px-4 py-2.5">Scenario Name</th>
                  <th className="px-4 py-2.5">Schedule</th>
                  <th className="px-4 py-2.5">Ops</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((wf) => (
                  <tr key={wf.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3"><input type="checkbox" checked={selectedIds.has(wf.id)} onChange={() => toggleSelect(wf.id)} className="h-3.5 w-3.5 accent-indigo-600" /></td>
                    <td className="px-4 py-3">{renderChain(wf)}</td>
                    <td className="px-4 py-3">
                      <Link href={`/scenarios/${wf.id}/edit`} className="font-bold hover:text-indigo-500">{wf.name}</Link>
                      <p className="max-w-xs truncate text-[10px] text-slate-400">{wf.purpose || wf.description}</p>
                    </td>
                    <td className="px-4 py-3 text-[11px]">{wf.schedule || 'instant'}</td>
                    <td className="px-4 py-3 font-mono text-[11px]">{wf.total_runs || 0}</td>
                    <td className="px-4 py-3">
                      <button type="button" onClick={() => void toggleActive(wf)} className={`h-5 w-9 rounded-full p-0.5 ${wf.is_active ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'}`}>
                        <span className={`block h-4 w-4 rounded-full bg-white transition-transform ${wf.is_active ? 'translate-x-4' : 'translate-x-0'}`} />
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <Link href={`/scenarios/${wf.id}/edit`} className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold hover:border-indigo-500 dark:border-slate-700">Edit</Link>
                        <button type="button" onClick={() => void runOnce(wf)} className="rounded-lg bg-indigo-600/10 px-2 py-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-300">Run</button>
                        <button type="button" onClick={() => exportBlueprint(wf)} className="rounded-lg border border-slate-200 p-1 text-slate-400 dark:border-slate-700"><Download className="h-3 w-3" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Move to Folder Modal */}
      {moveModalId && (
        <div className="fixed inset-0 z-[105] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-sm space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
            <h3 className="text-sm font-bold">Move Scenario to Folder</h3>
            <div className="space-y-1.5">
              <button type="button" onClick={() => { assignScenarioFolder(moveModalId, null); setMoveModalId(null); pushToast('info', 'Moved to Uncategorised'); }} className="block w-full rounded-xl border border-slate-200 px-3 py-2 text-left text-xs hover:border-indigo-500 dark:border-slate-700">Uncategorised</button>
              {folders.map((f) => (
                <button key={f.id} type="button" onClick={() => { assignScenarioFolder(moveModalId, f.id); setMoveModalId(null); pushToast('success', `Moved to ${f.name}`); }} className="flex w-full items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-left text-xs hover:border-indigo-500 dark:border-slate-700">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: f.color }} /> {f.name}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setMoveModalId(null)} className="w-full rounded-xl border border-slate-200 py-1.5 text-xs dark:border-slate-700">Cancel</button>
          </div>
        </div>
      )}

      {deleteTarget && (
        <ConfirmModal
          title="Delete Scenario?"
          message={`Permanently delete "${deleteTarget.name}"? This action cannot be undone.`}
          confirmLabel="Delete Scenario"
          onConfirm={() => void confirmDeleteOne()}
          onCancel={() => setDeleteTarget(null)}
        />
      )}

      {bulkDeleteConfirm && (
        <ConfirmModal
          title={`Delete ${selectedIds.size} Scenarios?`}
          message="All selected scenarios and their webhook listener history will be permanently removed."
          confirmLabel="Delete Selected"
          onConfirm={() => void bulkDelete()}
          onCancel={() => setBulkDeleteConfirm(false)}
        />
      )}
    </div>
  );
}
