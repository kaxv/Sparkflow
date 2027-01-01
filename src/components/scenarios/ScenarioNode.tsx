'use client';

import {
  AlertTriangle,
  Check,
  Copy,
  GitBranch,
  Loader2,
  Play,
  Plus,
  Settings2,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import {
  findCatalogItem,
  getNodeActionDef,
  isNodeConfigIncomplete,
  resolveModuleIcon,
} from '@/lib/scenarios/catalog';
import { NODE_HEIGHT, NODE_WIDTH } from '@/lib/scenarios/layout';
import type {
  ModuleCatalogItem,
  ScenarioNode as ScenarioNodeData,
  ScenarioRunStep,
} from '@/lib/types';

export interface ScenarioNodeProps {
  node: ScenarioNodeData;
  catalog: ModuleCatalogItem[];
  selected: boolean;
  dragging: boolean;
  runStep?: ScenarioRunStep;
  liveStatus?: ScenarioRunStep['status'];
  wireTargetHighlight?: boolean;
  onPointerDown: (e: React.PointerEvent, node: ScenarioNodeData) => void;
  onOutputPortPointerDown: (
    e: React.PointerEvent,
    node: ScenarioNodeData,
    branchId?: string
  ) => void;
  onOutputPortClick: (node: ScenarioNodeData, branchId?: string) => void;
  onInputPortPointerUp: (e: React.PointerEvent, node: ScenarioNodeData) => void;
  onConfigure: (node: ScenarioNodeData) => void;
  onRunSingle: (node: ScenarioNodeData) => void;
  onDuplicate: (node: ScenarioNodeData) => void;
  onAddErrorHandler: (node: ScenarioNodeData) => void;
  onDelete: (node: ScenarioNodeData) => void;
  onAddRouterBranch: (node: ScenarioNodeData) => void;
  onInspectStatus: (node: ScenarioNodeData, step: ScenarioRunStep) => void;
}

export function ScenarioNode({
  node,
  catalog,
  selected,
  dragging,
  runStep,
  liveStatus,
  wireTargetHighlight = false,
  onPointerDown,
  onOutputPortPointerDown,
  onOutputPortClick,
  onInputPortPointerUp,
  onConfigure,
  onRunSingle,
  onDuplicate,
  onAddErrorHandler,
  onDelete,
  onAddRouterBranch,
  onInspectStatus,
}: ScenarioNodeProps) {
  const item = findCatalogItem(catalog, node.moduleId);
  const actionDef = getNodeActionDef(catalog, node);
  const Icon = resolveModuleIcon(item?.icon);
  const color = item?.color ?? '#6366f1';
  const incomplete = isNodeConfigIncomplete(catalog, node);
  const status = liveStatus ?? runStep?.status;
  const isRouter = node.type === 'router' || Boolean(item?.isRouter);

  return (
    <div
      data-node-id={node.id}
      style={{
        position: 'absolute',
        left: node.position.x,
        top: node.position.y,
        width: NODE_WIDTH,
        height: NODE_HEIGHT,
        touchAction: 'none',
      }}
      className={`group select-none ${dragging ? 'z-30' : selected ? 'z-20' : 'z-10'}`}
    >
      {/* Floating Hover / Selected Toolbar */}
      <div
        className={`pointer-events-auto absolute -top-10 left-1/2 flex -translate-x-1/2 items-center gap-0.5 rounded-xl border border-slate-200/90 bg-white/95 p-1 shadow-lg backdrop-blur transition-all duration-150 dark:border-slate-700 dark:bg-slate-900/95 ${
          selected
            ? 'opacity-100 translate-y-0'
            : 'pointer-events-none opacity-0 translate-y-1 group-hover:pointer-events-auto group-hover:opacity-100 group-hover:translate-y-0'
        }`}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          title="Configure module"
          onClick={() => onConfigure(node)}
          className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-indigo-600 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-indigo-400"
        >
          <Settings2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="Run this module only"
          onClick={() => onRunSingle(node)}
          className="rounded-lg p-1.5 text-slate-600 hover:bg-emerald-50 hover:text-emerald-600 dark:text-slate-300 dark:hover:bg-emerald-500/15 dark:hover:text-emerald-400"
        >
          <Play className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="Duplicate module"
          onClick={() => onDuplicate(node)}
          className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          <Copy className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="Add error handler"
          onClick={() => onAddErrorHandler(node)}
          className="rounded-lg p-1.5 text-slate-600 hover:bg-amber-50 hover:text-amber-600 dark:text-slate-300 dark:hover:bg-amber-500/15 dark:hover:text-amber-400"
        >
          <ShieldAlert className="h-3.5 w-3.5" />
        </button>
        <div className="mx-0.5 h-4 w-px bg-slate-200 dark:bg-slate-700" />
        <button
          type="button"
          title="Delete module"
          onClick={() => onDelete(node)}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Main Module Card */}
      <div
        role="button"
        tabIndex={0}
        onPointerDown={(e) => onPointerDown(e, node)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onConfigure(node);
          }
        }}
        className={`relative flex h-full w-full flex-col items-center justify-center rounded-2xl border bg-white px-3 py-2.5 text-center transition-shadow dark:bg-slate-900 ${
          dragging
            ? 'cursor-grabbing border-indigo-500 shadow-2xl ring-2 ring-indigo-500/50'
            : selected
              ? 'cursor-grab border-indigo-500 shadow-lg ring-2 ring-indigo-500/35'
              : wireTargetHighlight
                ? 'cursor-copy border-emerald-500 shadow-lg ring-2 ring-emerald-500/40'
                : 'cursor-grab border-slate-200 shadow-sm hover:border-slate-300 hover:shadow-md dark:border-slate-700/90 dark:hover:border-slate-600'
        }`}
      >
        {/* Amber Incomplete Config Warning Dot */}
        {incomplete && (
          <span
            title="Required configuration fields incomplete"
            className="absolute left-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-amber-500/15 text-amber-500 ring-1 ring-amber-500/40"
          >
            <AlertTriangle className="h-3 w-3" />
          </span>
        )}

        {/* Execution Status Bubble (Clickable for JSON Inspector) */}
        {status && (
          <button
            type="button"
            title="Inspect input / output JSON"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              if (runStep) onInspectStatus(node, runStep);
            }}
            className={`absolute -right-2 -top-2 flex h-6 min-w-[24px] items-center justify-center gap-0.5 rounded-full border-2 border-white px-1.5 text-[10px] font-bold shadow-md transition hover:scale-110 dark:border-slate-950 ${
              status === 'success'
                ? 'bg-emerald-500 text-white'
                : status === 'error'
                  ? 'bg-rose-500 text-white'
                  : status === 'warning'
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-sky-500 text-white'
            }`}
          >
            {status === 'running' ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : status === 'error' ? (
              <X className="h-3 w-3" />
            ) : runStep && runStep.itemCount > 1 ? (
              <span>{runStep.itemCount}</span>
            ) : (
              <Check className="h-3 w-3" />
            )}
          </button>
        )}

        {/* Circular App Icon Badge */}
        <div
          style={{ backgroundColor: color }}
          className="mb-2 flex h-12 w-12 shrink-0 aspect-square items-center justify-center rounded-full overflow-hidden text-white shadow-sm ring-2 ring-white dark:ring-slate-900"
        >
          <Icon className="h-6 w-6" />
        </div>

        {/* Concise Label & Subtitle */}
        <p className="w-full truncate text-xs font-bold text-slate-900 dark:text-slate-100">
          {node.label}
        </p>
        <p className="mt-0.5 w-full truncate text-[10px] font-medium text-slate-500 dark:text-slate-400">
          {actionDef?.label || node.action}
        </p>

        {/* Subtle Trigger Tag */}
        {node.type === 'trigger' && (
          <span className="mt-1 rounded-full bg-violet-500/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-violet-600 dark:text-violet-300">
            Trigger
          </span>
        )}
      </div>

      {/* Router Quick "+ Add Branch" Pill */}
      {isRouter && (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onAddRouterBranch(node);
          }}
          className="absolute -bottom-8 left-1/2 flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full border border-emerald-500/40 bg-white px-2.5 py-1 text-[10px] font-bold text-emerald-600 shadow-sm transition hover:bg-emerald-50 dark:bg-slate-900 dark:text-emerald-400 dark:hover:bg-emerald-500/10"
        >
          <GitBranch className="h-3 w-3" />
          Add branch ({node.routerBranches?.length ?? 0})
        </button>
      )}

      {/* Left Circular Input Port */}
      {node.type !== 'trigger' && (
        <button
          type="button"
          data-port-type="input"
          data-node-id={node.id}
          title="Connect incoming wire here"
          onPointerUp={(e) => onInputPortPointerUp(e, node)}
          onPointerDown={(e) => e.stopPropagation()}
          className={`absolute -left-2.5 top-1/2 h-5 w-5 -translate-y-1/2 rounded-full border-2 bg-white shadow-sm transition dark:bg-slate-900 ${
            wireTargetHighlight
              ? 'scale-125 border-emerald-500 bg-emerald-50 dark:bg-emerald-500/20'
              : 'border-slate-300 hover:border-indigo-500 hover:scale-110 dark:border-slate-600'
          }`}
        />
      )}

      {/* Right Circular Output / + Handle */}
      {!isRouter && (
        <button
          type="button"
          data-port-type="output"
          data-node-id={node.id}
          title="Click to add module or drag to connect"
          onPointerDown={(e) => onOutputPortPointerDown(e, node)}
          onClick={(e) => {
            e.stopPropagation();
            onOutputPortClick(node);
          }}
          className="absolute -right-3.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border-2 border-indigo-500 bg-white text-indigo-600 shadow-md transition hover:scale-110 hover:bg-indigo-600 hover:text-white dark:bg-slate-900 dark:text-indigo-400 dark:hover:bg-indigo-500 dark:hover:text-white"
        >
          <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
        </button>
      )}

      {/* Router Right Anchor Handle */}
      {isRouter && (
        <button
          type="button"
          data-port-type="output"
          data-node-id={node.id}
          title="Click to add branch or drag to connect"
          onPointerDown={(e) => onOutputPortPointerDown(e, node)}
          onClick={(e) => {
            e.stopPropagation();
            onAddRouterBranch(node);
          }}
          className="absolute -right-3.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border-2 border-emerald-500 bg-white text-emerald-600 shadow-md transition hover:scale-110 hover:bg-emerald-600 hover:text-white dark:bg-slate-900 dark:text-emerald-400 dark:hover:bg-emerald-500 dark:hover:text-white"
        >
          <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
        </button>
      )}
    </div>
  );
}
