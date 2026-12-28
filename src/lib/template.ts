import type { BranchCondition, RouterBranch } from './types';

export function getByPath(obj: unknown, path: string): unknown {
  const cleaned = path.replace(/^\{\{\s*|\s*\}\}$/g, '').trim();
  if (!cleaned) return undefined;
  return cleaned.split('.').reduce<unknown>((acc, key) => {
    if (acc === null || acc === undefined) return undefined;
    if (Array.isArray(acc)) return acc[Number(key)];
    if (typeof acc === 'object') return (acc as Record<string, unknown>)[key];
    return undefined;
  }, obj);
}

export function resolveVariable(expr: string, context: Record<string, unknown>): unknown {
  const trimmed = expr.trim();
  // Support step-scoped lookup first: steps.step_id.field -> falls back to flat context
  if (trimmed.startsWith('steps.')) {
    const val = getByPath(context, trimmed);
    if (val !== undefined) return val;
  }
  const direct = getByPath(context, trimmed);
  if (direct !== undefined) return direct;
  const stepsObj = context.steps as Record<string, unknown> | undefined;
  if (stepsObj && typeof stepsObj === 'object') {
    const fromSteps = getByPath(stepsObj, trimmed);
    if (fromSteps !== undefined) return fromSteps;
  }
  return undefined;
}

export function interpolateTemplate(template: string, context: Record<string, unknown>): string {
  if (!template) return '';
  return template.replace(/\{\{\s*([^}]+)\s*\}\}/g, (_, expr: string) => {
    const val = resolveVariable(expr, context);
    if (val === undefined || val === null) return '';
    return typeof val === 'object' ? JSON.stringify(val) : String(val);
  });
}

export function flattenPayloadKeys(
  obj: unknown,
  prefix = '',
  maxDepth = 4
): { path: string; preview: string; valueType: string }[] {
  const result: { path: string; preview: string; valueType: string }[] = [];
  if (!obj || typeof obj !== 'object' || maxDepth <= 0) return result;

  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    const fullPath = prefix ? `${prefix}.${key}` : key;
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      result.push(...flattenPayloadKeys(value, fullPath, maxDepth - 1));
    } else if (Array.isArray(value)) {
      result.push({
        path: fullPath,
        preview: `[${value.length} items]`,
        valueType: 'array',
      });
    } else {
      const str = String(value ?? '');
      const inferredType =
        typeof value === 'number'
          ? 'number'
          : typeof value === 'boolean'
            ? 'boolean'
            : /^https?:\/\//i.test(str)
              ? 'url'
              : 'string';
      result.push({
        path: fullPath,
        preview: str.length > 48 ? `${str.slice(0, 45)}...` : str,
        valueType: inferredType,
      });
    }
    if (result.length >= 60) break;
  }
  return result.slice(0, 60);
}

export function evaluateCondition(cond: BranchCondition, context: Record<string, unknown>): boolean {
  if (cond.operator === 'always') return true;
  if (cond.operator === 'fallback') return false;

  const rawField = cond.field?.trim() || '';
  const actualVal = rawField.includes('{{')
    ? interpolateTemplate(rawField, context)
    : resolveVariable(rawField, context);
  const actualStr = actualVal === undefined || actualVal === null ? '' : String(actualVal);
  const targetStr = interpolateTemplate(cond.value ?? '', context);

  switch (cond.operator) {
    case 'equals':
      return actualStr.toLowerCase() === targetStr.toLowerCase();
    case 'not_equals':
      return actualStr.toLowerCase() !== targetStr.toLowerCase();
    case 'contains':
      return actualStr.toLowerCase().includes(targetStr.toLowerCase());
    case 'not_contains':
      return !actualStr.toLowerCase().includes(targetStr.toLowerCase());
    case 'starts_with':
      return actualStr.toLowerCase().startsWith(targetStr.toLowerCase());
    case 'ends_with':
      return actualStr.toLowerCase().endsWith(targetStr.toLowerCase());
    case 'exists':
      return actualVal !== undefined && actualVal !== null && actualStr.trim() !== '';
    case 'not_exists':
      return actualVal === undefined || actualVal === null || actualStr.trim() === '';
    case 'greater_than':
      return Number(actualStr) > Number(targetStr);
    case 'less_than':
      return Number(actualStr) < Number(targetStr);
    case 'regex':
      try {
        return new RegExp(targetStr, 'i').test(actualStr);
      } catch {
        return false;
      }
    default:
      return false;
  }
}

export function evaluateBranch(branch: RouterBranch, context: Record<string, unknown>): boolean {
  if (branch.mode === 'always') return true;
  if (branch.mode === 'fallback') return false;
  const conds = branch.conditions ?? [];
  if (conds.length === 0) return true;
  return branch.mode === 'any'
    ? conds.some((c) => evaluateCondition(c, context))
    : conds.every((c) => evaluateCondition(c, context));
}

export function parseKeyValueConfig(raw?: string): Record<string, string> {
  if (!raw || !raw.trim()) return {};
  const trimmed = raw.trim();
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (k.trim()) out[k.trim()] = String(v ?? '');
      }
      return out;
    } catch {
      return {};
    }
  }
  const out: Record<string, string> = {};
  for (const line of trimmed.split('\n')) {
    const idx = line.indexOf(':');
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim();
    if (key) out[key] = val;
  }
  return out;
}
