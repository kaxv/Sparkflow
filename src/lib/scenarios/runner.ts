import type {
  FilterRule,
  NodeFilter,
  Scenario,
  ScenarioEdge,
  ScenarioNode,
  ScenarioRunResult,
  ScenarioRunStep,
} from '@/lib/types';

function getPathValue(source: unknown, path: string): unknown {
  if (!path || source === null || source === undefined) return undefined;
  const clean = path.trim().replace(/^\{\{/, '').replace(/\}\}$/, '').trim();
  const parts = clean.split('.').filter(Boolean);
  let cur: unknown = source;
  for (const part of parts) {
    if (cur === null || cur === undefined) return undefined;
    if (typeof cur !== 'object') return undefined;
    cur = (cur as Record<string, unknown>)[part];
  }
  return cur;
}

export function resolveTemplateString(
  template: string,
  context: Record<string, Record<string, unknown>>
): string {
  if (typeof template !== 'string') return String(template ?? '');
  return template.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_match, expr: string) => {
    const val = getPathValue(context, expr);
    if (val === undefined || val === null) return '';
    return typeof val === 'object' ? JSON.stringify(val) : String(val);
  });
}

function evaluateRule(
  rule: FilterRule,
  context: Record<string, Record<string, unknown>>
): boolean {
  const actual = getPathValue(context, rule.field);
  const actualStr = actual === undefined || actual === null ? '' : String(actual);
  const expected = resolveTemplateString(rule.value ?? '', context);

  switch (rule.operator) {
    case 'exists':
      return actual !== undefined && actual !== null && actualStr !== '';
    case 'not_exists':
      return actual === undefined || actual === null || actualStr === '';
    case 'equals':
      return actualStr === expected;
    case 'not_equals':
      return actualStr !== expected;
    case 'contains':
      return actualStr.toLowerCase().includes(expected.toLowerCase());
    case 'not_contains':
      return !actualStr.toLowerCase().includes(expected.toLowerCase());
    case 'starts_with':
      return actualStr.toLowerCase().startsWith(expected.toLowerCase());
    case 'ends_with':
      return actualStr.toLowerCase().endsWith(expected.toLowerCase());
    case 'greater_than':
      return Number(actual) > Number(expected);
    case 'less_than':
      return Number(actual) < Number(expected);
    case 'regex':
      try {
        return new RegExp(expected).test(actualStr);
      } catch {
        return false;
      }
    default:
      return true;
  }
}

export function evaluateNodeFilter(
  filter: NodeFilter | undefined,
  context: Record<string, Record<string, unknown>>
): boolean {
  if (!filter || !Array.isArray(filter.rules) || filter.rules.length === 0) {
    return true;
  }
  if (filter.logic === 'OR') {
    return filter.rules.some((r) => evaluateRule(r, context));
  }
  return filter.rules.every((r) => evaluateRule(r, context));
}

function stripMarkdownAndHashtags(input: string): string {
  return input
    .replace(/[#*_~`>]+/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

async function runSingleNodeExecution(
  node: ScenarioNode,
  context: Record<string, Record<string, unknown>>,
  seedInput?: Record<string, unknown>
): Promise<{ output: Record<string, unknown>; itemCount: number }> {
  const cfg = node.config ?? {};
  const str = (key: string, fallback = '') =>
    resolveTemplateString(String(cfg[key] ?? fallback), context);

  switch (node.moduleId) {
    case 'custom_webhook': {
      const payload = seedInput ?? {
        method: 'POST',
        webhook_type: 'custom_json',
        received_at: new Date().toISOString(),
        webhook_id: node.webhookId || null,
      };
      return { output: payload, itemCount: 1 };
    }

    case 'schedule_trigger': {
      let parsed: Record<string, unknown> = {};
      const rawJson = String(cfg.payloadJson ?? '').trim();
      if (rawJson) {
        parsed = JSON.parse(rawJson) as Record<string, unknown>;
      }
      return {
        output: {
          ...parsed,
          triggered_at: new Date().toISOString(),
          schedule: node.action,
        },
        itemCount: 1,
      };
    }

    case 'flow_router': {
      return {
        output: {
          branch_count: node.routerBranches?.length ?? 0,
          routed_at: new Date().toISOString(),
        },
        itemCount: Math.max(1, node.routerBranches?.length ?? 1),
      };
    }

    case 'flow_iterator': {
      const rawVal = getPathValue(context, String(cfg.arrayPath ?? ''));
      const arr = Array.isArray(rawVal)
        ? rawVal
        : rawVal !== undefined && rawVal !== null
          ? [rawVal]
          : [];
      return {
        output: {
          item: arr[0] ?? null,
          index: arr.length > 0 ? 0 : -1,
          total: arr.length,
          items: arr,
        },
        itemCount: arr.length,
      };
    }

    case 'flow_aggregator': {
      const targetKey = str('targetKey', 'items') || 'items';
      const val = str('sourceValue', '');
      const items = val ? [val] : Object.keys(context);
      return {
        output: {
          [targetKey]: items,
          count: items.length,
        },
        itemCount: items.length,
      };
    }

    case 'flow_sleep': {
      const requestedSec = Math.max(0, Math.min(300, Number(cfg.seconds ?? 1) || 0));
      const actualMs = Math.min(requestedSec * 1000, 3000); // keep interactive Run Once snappy
      await new Promise((resolve) => setTimeout(resolve, actualMs));
      return {
        output: {
          requested_seconds: requestedSec,
          waited_ms: actualMs,
          resumed_at: new Date().toISOString(),
        },
        itemCount: 1,
      };
    }

    case 'flow_error_handler': {
      return {
        output: {
          strategy: String(cfg.strategy ?? 'retry'),
          recovered: true,
          ...(cfg.fallbackValue ? { fallback: str('fallbackValue') } : {}),
        },
        itemCount: 1,
      };
    }

    case 'http_request': {
      const method = (str('method', 'GET') || 'GET').toUpperCase();
      const url = str('url', '').trim();
      if (!url) throw new Error('Endpoint URL is required for HTTP Request.');
      let headers: Record<string, string> = {};
      const rawHeaders = str('headersJson', '').trim();
      if (rawHeaders) {
        headers = JSON.parse(rawHeaders) as Record<string, string>;
      }
      const timeoutMs = Math.max(1000, Math.min(60000, (Number(cfg.timeoutSec ?? 20) || 20) * 1000));
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(url, {
          method,
          headers,
          body: ['POST', 'PUT', 'PATCH'].includes(method) ? str('body', '') : undefined,
          signal: controller.signal,
        });
        // Single-read response body parsing
        const text = await res.text();
        let json: unknown = null;
        try {
          json = text ? JSON.parse(text) : null;
        } catch {
          json = null;
        }
        return {
          output: {
            status: res.status,
            ok: res.ok,
            json,
            text: text.slice(0, 4000),
          },
          itemCount: 1,
        };
      } finally {
        clearTimeout(timer);
      }
    }

    case 'json_helper': {
      if (node.action === 'format_json') {
        const tmpl = str('template', '{}').trim();
        const obj = JSON.parse(tmpl) as Record<string, unknown>;
        return {
          output: {
            json: obj,
            stringified: JSON.stringify(obj, null, 2),
          },
          itemCount: 1,
        };
      }
      const raw = str('jsonString', '').trim();
      if (!raw) throw new Error('JSON String input is empty.');
      const parsed = JSON.parse(raw) as unknown;
      return {
        output: {
          parsed,
          keys:
            parsed && typeof parsed === 'object' && !Array.isArray(parsed)
              ? Object.keys(parsed as Record<string, unknown>)
              : [],
        },
        itemCount: 1,
      };
    }

    case 'text_math_helper': {
      if (node.action === 'calculate_math') {
        const a = Number(str('a', '0'));
        const b = Number(str('b', '0'));
        if (!Number.isFinite(a) || !Number.isFinite(b)) {
          throw new Error('Math inputs must be valid numbers.');
        }
        const op = String(cfg.op ?? 'add');
        const result =
          op === 'sub' ? a - b : op === 'mul' ? a * b : op === 'div' ? (b === 0 ? NaN : a / b) : a + b;
        if (!Number.isFinite(result)) throw new Error('Division by zero or invalid math result.');
        return { output: { result }, itemCount: 1 };
      }
      const input = str('input', '');
      const op = String(cfg.operation ?? 'strip_markdown');
      let result = input;
      if (op === 'strip_markdown') result = stripMarkdownAndHashtags(input);
      else if (op === 'trim') result = input.trim();
      else if (op === 'upper') result = input.toUpperCase();
      else if (op === 'lower') result = input.toLowerCase();
      else if (op === 'replace') result = input.split(str('find', '')).join(str('replaceWith', ''));
      return { output: { result, length: result.length }, itemCount: 1 };
    }

    default: {
      // External integrations (Telegram, Google Sheets, Email/SMTP, Social APIs) require server credentials
      if (!node.connectionId) {
        throw new Error(`No connection selected for ${node.app}. Open the node drawer and select or add a connection.`);
      }
      throw new Error(
        `${node.app} (${node.action}) requires server-side credential execution via your backend API endpoint. Connect a server runner or use HTTP Request to test directly.`
      );
    }
  }
}

export interface RunCallbacks {
  onNodeStatus?: (nodeId: string, status: ScenarioRunStep['status']) => void;
  onActiveEdge?: (edgeId: string | null) => void;
}

export async function runScenarioInteractive(params: {
  scenario: Scenario;
  targetNodeId?: string;
  initialPayload?: Record<string, unknown> | null;
  callbacks?: RunCallbacks;
}): Promise<ScenarioRunResult> {
  const { scenario, targetNodeId, initialPayload, callbacks } = params;
  const runStartedAt = Date.now();
  const context: Record<string, Record<string, unknown>> = {};
  const steps: ScenarioRunStep[] = [];
  let overallStatus: ScenarioRunResult['status'] = 'success';
  let errorMessage: string | null = null;

  const nodeMap = new Map<string, ScenarioNode>(scenario.nodes.map((n) => [n.id, n]));
  const outgoing = new Map<string, ScenarioEdge[]>();
  for (const e of scenario.edges) {
    if (!outgoing.has(e.sourceNodeId)) outgoing.set(e.sourceNodeId, []);
    outgoing.get(e.sourceNodeId)!.push(e);
  }

  const executeNode = async (node: ScenarioNode, seed?: Record<string, unknown>) => {
    const startedAt = new Date().toISOString();
    const t0 = Date.now();
    callbacks?.onNodeStatus?.(node.id, 'running');

    try {
      const { output, itemCount } = await runSingleNodeExecution(node, context, seed);
      context[node.id] = output;
      if (node.type === 'trigger') {
        context.trigger = output;
      }
      const step: ScenarioRunStep = {
        nodeId: node.id,
        label: node.label,
        app: node.app,
        action: node.action,
        status: 'success',
        durationMs: Date.now() - t0,
        itemCount,
        input: seed ?? { ...node.config },
        output,
        startedAt,
        finishedAt: new Date().toISOString(),
      };
      steps.push(step);
      callbacks?.onNodeStatus?.(node.id, 'success');
      return { ok: true as const };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const step: ScenarioRunStep = {
        nodeId: node.id,
        label: node.label,
        app: node.app,
        action: node.action,
        status: 'error',
        durationMs: Date.now() - t0,
        itemCount: 0,
        input: seed ?? { ...node.config },
        output: {},
        error: msg,
        startedAt,
        finishedAt: new Date().toISOString(),
      };
      steps.push(step);
      callbacks?.onNodeStatus?.(node.id, 'error');
      return { ok: false as const, error: msg };
    }
  };

  if (targetNodeId) {
    const node = nodeMap.get(targetNodeId);
    if (!node) {
      return {
        id: `run_${Date.now()}`,
        scenarioId: scenario.id,
        scenarioName: scenario.name,
        status: 'error',
        mode: 'single_node',
        durationMs: 0,
        steps: [],
        errorMessage: 'Target module not found.',
        createdAt: new Date().toISOString(),
      };
    }
    const res = await executeNode(node, initialPayload ?? undefined);
    if (!res.ok) {
      overallStatus = 'error';
      errorMessage = res.error;
    }
  } else {
    const incomingCount = new Map<string, number>();
    scenario.nodes.forEach((n) => incomingCount.set(n.id, 0));
    scenario.edges.forEach((e) => {
      incomingCount.set(e.targetNodeId, (incomingCount.get(e.targetNodeId) ?? 0) + 1);
    });

    const roots = scenario.nodes.filter(
      (n) => n.type === 'trigger' || (incomingCount.get(n.id) ?? 0) === 0
    );
    const visited = new Set<string>();

    const traverse = async (node: ScenarioNode, isRoot = false) => {
      if (visited.has(node.id)) return;
      visited.add(node.id);

      const res = await executeNode(node, isRoot ? (initialPayload ?? undefined) : undefined);
      if (!res.ok) {
        const strategy = node.errorHandler?.strategy ?? 'stop';
        const errorEdges = (outgoing.get(node.id) ?? []).filter((e) => e.isErrorRoute);
        if (errorEdges.length > 0) {
          overallStatus = 'warning';
          for (const ee of errorEdges) {
            const target = nodeMap.get(ee.targetNodeId);
            if (target) {
              callbacks?.onActiveEdge?.(ee.id);
              await new Promise((r) => setTimeout(r, 250));
              await traverse(target);
              callbacks?.onActiveEdge?.(null);
            }
          }
          return;
        }
        if (strategy === 'ignore' || strategy === 'resume') {
          overallStatus = 'warning';
        } else {
          overallStatus = 'error';
          errorMessage = `[${node.label}] ${res.error}`;
          return;
        }
      }

      const stopFirst = Boolean(node.config?.stopOnFirstMatch);
      const nextEdges = (outgoing.get(node.id) ?? []).filter((e) => !e.isErrorRoute);
      for (const edge of nextEdges) {
        const passed = evaluateNodeFilter(edge.filter, context);
        if (!passed) continue;
        const target = nodeMap.get(edge.targetNodeId);
        if (!target) continue;
        callbacks?.onActiveEdge?.(edge.id);
        await new Promise((r) => setTimeout(r, 260));
        await traverse(target);
        callbacks?.onActiveEdge?.(null);
        if (overallStatus === 'error') return;
        if (node.type === 'router' && stopFirst) break;
      }
    };

    for (const root of roots) {
      await traverse(root, true);
      for (const root of roots) {
  await traverse(root, true);
  if ((overallStatus as string) === 'error') break;
}
    }
  }

  callbacks?.onActiveEdge?.(null);

  return {
    id: `run_${Date.now().toString(36)}`,
    scenarioId: scenario.id,
    scenarioName: scenario.name,
    status: overallStatus,
    mode: targetNodeId ? 'single_node' : 'manual',
    durationMs: Date.now() - runStartedAt,
    steps,
    errorMessage,
    createdAt: new Date().toISOString(),
  };
}
