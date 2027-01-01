import type {
  Scenario,
  ScenarioBlueprint,
  ScenarioEdge,
  ScenarioNode,
} from '@/lib/types';

export const NODE_WIDTH = 176;
export const NODE_HEIGHT = 116;
export const SLOT_WIDTH = 152;
export const SLOT_HEIGHT = 64;
export const H_GAP = 128;
export const V_GAP = 64;
export const GRID_SIZE = 20;

export function snapValue(value: number, enabled: boolean, grid = GRID_SIZE): number {
  if (!enabled) return value;
  return Math.round(value / grid) * grid;
}

export function makeScenarioId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Clean left-to-right auto-align layout respecting Router branches and cycles.
 */
export function computeAutoAlignPositions(
  nodes: ScenarioNode[],
  edges: ScenarioEdge[]
): Record<string, { x: number; y: number }> {
  if (nodes.length === 0) return {};

  const nodeMap = new Map<string, ScenarioNode>(nodes.map((n) => [n.id, n]));
  const outgoing = new Map<string, ScenarioEdge[]>();
  const incomingCount = new Map<string, number>();

  for (const n of nodes) {
    outgoing.set(n.id, []);
    incomingCount.set(n.id, 0);
  }
  for (const e of edges) {
    if (!nodeMap.has(e.sourceNodeId) || !nodeMap.has(e.targetNodeId)) continue;
    outgoing.get(e.sourceNodeId)!.push(e);
    incomingCount.set(e.targetNodeId, (incomingCount.get(e.targetNodeId) ?? 0) + 1);
  }

  // Sort outgoing edges by router branch order or error route last
  for (const [sourceId, list] of outgoing.entries()) {
    const src = nodeMap.get(sourceId);
    const branchOrder = new Map<string, number>();
    (src?.routerBranches ?? []).forEach((b, idx) => branchOrder.set(b.id, idx));
    list.sort((a, b) => {
      if (Boolean(a.isErrorRoute) !== Boolean(b.isErrorRoute)) {
        return a.isErrorRoute ? 1 : -1;
      }
      const oa = a.sourceBranchId ? (branchOrder.get(a.sourceBranchId) ?? 99) : 0;
      const ob = b.sourceBranchId ? (branchOrder.get(b.sourceBranchId) ?? 99) : 0;
      return oa - ob;
    });
  }

  const roots = nodes.filter(
    (n) => (incomingCount.get(n.id) ?? 0) === 0 || n.type === 'trigger'
  );
  const uniqueRoots = roots.length > 0 ? Array.from(new Set(roots)) : [nodes[0]];

  // Tree subtree leaf-count vertical allocation
  const visited = new Set<string>();
  const positions: Record<string, { x: number; y: number }> = {};

  function measureSubtreeSlots(nodeId: string, seen: Set<string>): number {
    if (seen.has(nodeId)) return 1;
    const nextSeen = new Set(seen);
    nextSeen.add(nodeId);
    const node = nodeMap.get(nodeId);
    const children = (outgoing.get(nodeId) ?? []).filter((e) => !nextSeen.has(e.targetNodeId));
    const emptyBranchCount = Math.max(
      0,
      (node?.routerBranches?.length ?? 0) -
        new Set(children.map((c) => c.sourceBranchId).filter(Boolean)).size
    );
    if (children.length === 0 && emptyBranchCount === 0) return 1;
    let sum = emptyBranchCount;
    for (const c of children) {
      sum += measureSubtreeSlots(c.targetNodeId, nextSeen);
    }
    return Math.max(1, sum);
  }

  function assign(nodeId: string, depth: number, yStart: number): number {
    if (visited.has(nodeId)) return 0;
    visited.add(nodeId);
    const node = nodeMap.get(nodeId);
    const slots = measureSubtreeSlots(nodeId, visited);
    const heightSpan = slots * (NODE_HEIGHT + V_GAP) - V_GAP;
    const centerY = yStart + heightSpan / 2 - NODE_HEIGHT / 2;

    positions[nodeId] = {
      x: 120 + depth * (NODE_WIDTH + H_GAP),
      y: Math.round(centerY / GRID_SIZE) * GRID_SIZE,
    };

    const children = outgoing.get(nodeId) ?? [];
    let cursorY = yStart;
    for (const edge of children) {
      if (visited.has(edge.targetNodeId)) continue;
      const childSlots = measureSubtreeSlots(edge.targetNodeId, visited);
      assign(edge.targetNodeId, depth + 1, cursorY);
      cursorY += childSlots * (NODE_HEIGHT + V_GAP);
    }

    // Account for empty router branches vertically
    const filledBranches = new Set(children.map((c) => c.sourceBranchId).filter(Boolean));
    const emptyBranches = (node?.routerBranches ?? []).filter(
      (b) => !filledBranches.has(b.id)
    );
    if (emptyBranches.length > 0) {
      const totalSpan = slots * (NODE_HEIGHT + V_GAP);
      return totalSpan;
    }

    return Math.max(NODE_HEIGHT + V_GAP, slots * (NODE_HEIGHT + V_GAP));
  }

  let rootCursorY = 120;
  for (const r of uniqueRoots) {
    if (visited.has(r.id)) continue;
    rootCursorY += assign(r.id, 0, rootCursorY) + V_GAP;
  }

  // Place any remaining disconnected nodes neatly in a column below
  for (const n of nodes) {
    if (!visited.has(n.id)) {
      positions[n.id] = { x: 120, y: Math.round(rootCursorY / GRID_SIZE) * GRID_SIZE };
      rootCursorY += NODE_HEIGHT + V_GAP;
    }
  }

  return positions;
}

/**
 * Find all upstream ancestor node IDs feeding into `targetNodeId`.
 */
export function getUpstreamNodeIds(
  targetNodeId: string,
  edges: ScenarioEdge[]
): string[] {
  const result: string[] = [];
  const seen = new Set<string>([targetNodeId]);
  const queue = [targetNodeId];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const e of edges) {
      if (e.targetNodeId === cur && !seen.has(e.sourceNodeId)) {
        seen.add(e.sourceNodeId);
        result.push(e.sourceNodeId);
        queue.push(e.sourceNodeId);
      }
    }
  }
  return result;
}

/**
 * Build a clean ScenarioBlueprint JSON object for export.
 */
export function buildBlueprintExport(scenario: Scenario): ScenarioBlueprint {
  return {
    format: 'sparkflow-scenario-blueprint',
    version: 1,
    exportedAt: new Date().toISOString(),
    scenario: {
      name: scenario.name,
      triggerType: scenario.triggerType,
      schedule: scenario.schedule,
      settings: scenario.settings,
      notes: scenario.notes || '',
      nodes: scenario.nodes,
      edges: scenario.edges,
    },
  };
}

export function parseAndValidateBlueprint(
  rawJson: string
):
  | { ok: true; data: ScenarioBlueprint['scenario'] }
  | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'Invalid JSON file. Please provide a valid Blueprint JSON.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Blueprint must be a JSON object.' };
  }

  const root = parsed as Record<string, unknown>;
  const body =
    root.scenario && typeof root.scenario === 'object' && !Array.isArray(root.scenario)
      ? (root.scenario as Record<string, unknown>)
      : root;

  const nodesRaw = Array.isArray(body.nodes) ? body.nodes : null;
  const edgesRaw = Array.isArray(body.edges) ? body.edges : [];

  if (!nodesRaw) {
    return { ok: false, error: 'Blueprint JSON is missing a valid "nodes" array.' };
  }

  const idMap = new Map<string, string>();
  const nodes: ScenarioNode[] = [];
  for (let i = 0; i < nodesRaw.length; i++) {
    const n = nodesRaw[i] as Record<string, unknown>;
    if (!n || typeof n !== 'object') {
      return { ok: false, error: `Invalid node at index ${i}.` };
    }
    const oldId = typeof n.id === 'string' && n.id.trim() ? n.id.trim() : makeScenarioId('node');
    const newId = makeScenarioId('node');
    idMap.set(oldId, newId);

    const pos = n.position && typeof n.position === 'object' ? (n.position as Record<string, unknown>) : {};
    nodes.push({
      id: newId,
      moduleId: String(n.moduleId || 'http_request'),
      app: String(n.app || 'App'),
      action: String(n.action || 'make_request'),
      label: String(n.label || n.app || 'Module'),
      type:
        n.type === 'trigger' || n.type === 'action' || n.type === 'router' || n.type === 'utility'
          ? n.type
          : 'action',
      position: {
        x: Number.isFinite(Number(pos.x)) ? Number(pos.x) : 140 + i * 260,
        y: Number.isFinite(Number(pos.y)) ? Number(pos.y) : 180,
      },
      ...(typeof n.connectionId === 'string' && n.connectionId ? { connectionId: n.connectionId } : {}),
      ...(typeof n.webhookId === 'string' && n.webhookId ? { webhookId: n.webhookId } : {}),
      config: n.config && typeof n.config === 'object' && !Array.isArray(n.config)
        ? (n.config as Record<string, unknown>)
        : {},
      ...(n.errorHandler && typeof n.errorHandler === 'object'
        ? { errorHandler: n.errorHandler as ScenarioNode['errorHandler'] }
        : {}),
      ...(Array.isArray(n.routerBranches)
        ? {
            routerBranches: n.routerBranches.map((b, idx) => {
              const br = b as Record<string, unknown>;
              return {
                id: typeof br?.id === 'string' && br.id ? br.id : `branch_${idx + 1}`,
                label: typeof br?.label === 'string' && br.label ? br.label : `Branch ${idx + 1}`,
              };
            }),
          }
        : {}),
    });
  }

  const edges: ScenarioEdge[] = [];
  for (const rawEdge of edgesRaw) {
    const e = rawEdge as Record<string, unknown>;
    if (!e || typeof e !== 'object') continue;
    const src = idMap.get(String(e.sourceNodeId || ''));
    const tgt = idMap.get(String(e.targetNodeId || ''));
    if (!src || !tgt || src === tgt) continue;
    edges.push({
      id: makeScenarioId('edge'),
      sourceNodeId: src,
      targetNodeId: tgt,
      ...(typeof e.sourceBranchId === 'string' && e.sourceBranchId
        ? { sourceBranchId: e.sourceBranchId }
        : {}),
      ...(typeof e.label === 'string' && e.label ? { label: e.label } : {}),
      ...(e.filter && typeof e.filter === 'object'
        ? { filter: e.filter as ScenarioEdge['filter'] }
        : {}),
      ...(e.isErrorRoute ? { isErrorRoute: true } : {}),
    });
  }

  const schedRaw = (body.schedule && typeof body.schedule === 'object'
    ? body.schedule
    : {}) as Record<string, unknown>;
  const settingsRaw = (body.settings && typeof body.settings === 'object'
    ? body.settings
    : {}) as Record<string, unknown>;

  return {
    ok: true,
    data: {
      name: String(body.name || 'Imported Scenario').trim() || 'Imported Scenario',
      triggerType: body.triggerType === 'schedule' ? 'schedule' : 'webhook',
      schedule: {
        frequency:
          typeof schedRaw.frequency === 'string' &&
          ['instant', '5m', '15m', '30m', '1h', 'daily', 'cron'].includes(schedRaw.frequency)
            ? (schedRaw.frequency as Scenario['schedule']['frequency'])
            : 'instant',
        ...(typeof schedRaw.dailyTime === 'string' ? { dailyTime: schedRaw.dailyTime } : {}),
        ...(typeof schedRaw.timezone === 'string' ? { timezone: schedRaw.timezone } : {}),
        ...(typeof schedRaw.cronExpression === 'string' ? { cronExpression: schedRaw.cronExpression } : {}),
      },
      settings: {
        autoPauseAfterErrors: Number.isFinite(Number(settingsRaw.autoPauseAfterErrors))
          ? Math.max(1, Number(settingsRaw.autoPauseAfterErrors))
          : 3,
        sequential: Boolean(settingsRaw.sequential),
        alertOnFailure: settingsRaw.alertOnFailure !== false,
        retentionDays: Number.isFinite(Number(settingsRaw.retentionDays))
          ? Math.max(1, Number(settingsRaw.retentionDays))
          : 30,
      },
      notes: typeof body.notes === 'string' ? body.notes : '',
      nodes,
      edges,
    },
  };
}
