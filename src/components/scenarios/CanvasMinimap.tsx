'use client';

import { useMemo, useState } from 'react';
import { Map as MapIcon, Minimize2 } from 'lucide-react';
import { NODE_HEIGHT, NODE_WIDTH } from '@/lib/scenarios/layout';
import type { ScenarioNode, ViewportState } from '@/lib/types';

export interface CanvasMinimapProps {
  nodes: ScenarioNode[];
  viewport: ViewportState;
  canvasSize: { width: number; height: number };
  onJumpToWorld: (worldX: number, worldY: number) => void;
}

const MAP_W = 168;
const MAP_H = 104;

export function CanvasMinimap({
  nodes,
  viewport,
  canvasSize,
  onJumpToWorld,
}: CanvasMinimapProps) {
  const [collapsed, setCollapsed] = useState(false);

  const bounds = useMemo(() => {
    const viewLeft = -viewport.x / viewport.zoom;
    const viewTop = -viewport.y / viewport.zoom;
    const viewRight = viewLeft + canvasSize.width / viewport.zoom;
    const viewBottom = viewTop + canvasSize.height / viewport.zoom;

    let minX = Math.min(viewLeft, 0);
    let minY = Math.min(viewTop, 0);
    let maxX = Math.max(viewRight, 600);
    let maxY = Math.max(viewBottom, 400);

    for (const n of nodes) {
      minX = Math.min(minX, n.position.x - 100);
      minY = Math.min(minY, n.position.y - 100);
      maxX = Math.max(maxX, n.position.x + NODE_WIDTH + 100);
      maxY = Math.max(maxY, n.position.y + NODE_HEIGHT + 100);
    }

    const worldW = Math.max(1, maxX - minX);
    const worldH = Math.max(1, maxY - minY);
    const scale = Math.min((MAP_W - 12) / worldW, (MAP_H - 12) / worldH);

    return { minX, minY, scale, viewLeft, viewTop, viewW: viewRight - viewLeft, viewH: viewBottom - viewTop };
  }, [nodes, viewport, canvasSize]);

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={() => setCollapsed(false)}
        title="Expand minimap"
        className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white/95 text-slate-600 shadow-md backdrop-blur hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-300"
      >
        <MapIcon className="h-4 w-4" />
      </button>
    );
  }

  const handleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - rect.left - 6;
    const my = e.clientY - rect.top - 6;
    onJumpToWorld(bounds.minX + mx / bounds.scale, bounds.minY + my / bounds.scale);
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white/95 shadow-lg backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">
      <div className="flex items-center justify-between border-b border-slate-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-slate-400 dark:border-slate-800">
        <span>Minimap</span>
        <button
          type="button"
          onClick={() => setCollapsed(true)}
          aria-label="Collapse minimap"
          className="rounded p-0.5 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
        >
          <Minimize2 className="h-3 w-3" />
        </button>
      </div>
      <svg
        width={MAP_W}
        height={MAP_H}
        onClick={handleClick}
        className="block cursor-crosshair bg-slate-50 dark:bg-slate-950"
      >
        <g transform="translate(6,6)">
          {nodes.map((n) => (
            <rect
              key={n.id}
              x={(n.position.x - bounds.minX) * bounds.scale}
              y={(n.position.y - bounds.minY) * bounds.scale}
              width={Math.max(4, NODE_WIDTH * bounds.scale)}
              height={Math.max(3, NODE_HEIGHT * bounds.scale)}
              rx={2}
              className="fill-indigo-500/75"
            />
          ))}
          <rect
            x={(bounds.viewLeft - bounds.minX) * bounds.scale}
            y={(bounds.viewTop - bounds.minY) * bounds.scale}
            width={Math.max(8, bounds.viewW * bounds.scale)}
            height={Math.max(6, bounds.viewH * bounds.scale)}
            rx={2}
            className="fill-indigo-500/10 stroke-indigo-500"
            strokeWidth={1.2}
          />
        </g>
      </svg>
    </div>
  );
}
