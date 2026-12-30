import { encrypt, isEncrypted, MASK_TOKEN } from './crypto';
import type { ModuleDefinition, RouterBranch, WorkflowAlertConfig, WorkflowStep } from './types';

function collectExistingSteps(steps: WorkflowStep[] = [], map = new Map<string, WorkflowStep>()) {
  for (const s of steps) {
    map.set(s.id, s);
    if (Array.isArray(s.branches)) {
      for (const br of s.branches) collectExistingSteps(br.steps ?? [], map);
    }
    if (Array.isArray(s.children)) collectExistingSteps(s.children, map);
  }
  return map;
}

function sanitizePosition(pos: unknown): { x: number; y: number } | undefined {
  if (!pos || typeof pos !== 'object') return undefined;
  const p = pos as { x?: unknown; y?: unknown };
  if (typeof p.x === 'number' && Number.isFinite(p.x) && typeof p.y === 'number' && Number.isFinite(p.y)) {
    return { x: Math.round(p.x), y: Math.round(p.y) };
  }
  return undefined;
}

async function encryptStepTree(
  steps: WorkflowStep[],
  moduleMap: Map<string, ModuleDefinition>,
  existingMap: Map<string, WorkflowStep>
): Promise<WorkflowStep[]> {
  return Promise.all(
    steps.map(async (step) => {
      const def = moduleMap.get(step.module_slug);
      const oldStep = existingMap.get(step.id);
      const secretKeys = new Set(
        (def?.config_schema ?? []).filter((f) => f.type === 'password_encrypted').map((f) => f.key)
      );

      const cleanConfig: Record<string, string> = {};
      for (const [key, rawVal] of Object.entries(step.config ?? {})) {
        const val = typeof rawVal === 'string' ? rawVal.trim() : String(rawVal ?? '');
        if (secretKeys.has(key)) {
          const oldVal = oldStep?.config?.[key];
          if (!val || val === MASK_TOKEN) {
            cleanConfig[key] = oldVal && isEncrypted(oldVal) ? oldVal : '';
          } else if (isEncrypted(val)) {
            cleanConfig[key] = oldVal === val ? val : '';
          } else {
            cleanConfig[key] = await encrypt(val);
          }
        } else {
          cleanConfig[key] = val;
        }
      }

      const pos = sanitizePosition(step.position);
      const out: WorkflowStep = {
        id: step.id,
        module_slug: step.module_slug,
        label: step.label || def?.name || step.module_slug,
        config: cleanConfig,
        disabled: Boolean(step.disabled),
        ...(pos ? { position: pos } : {}),
        ...(typeof step.note === 'string' && step.note.trim() ? { note: step.note.trim().slice(0, 500) } : {}),
        ...(typeof step.retry_count === 'number'
          ? { retry_count: Math.max(0, Math.min(3, Math.round(step.retry_count))) }
          : {}),
        ...(step.continue_on_error ? { continue_on_error: true } : {}),
        ...(step.error_strategy ? { error_strategy: step.error_strategy } : {}),
        ...(step.connection_id ? { connection_id: step.connection_id } : {}),
      };

      if (Array.isArray(step.branches)) {
        out.branches = await Promise.all(
          step.branches.map(async (br): Promise<RouterBranch> => {
            const pPos = sanitizePosition(br.placeholder_pos);
            return {
              id: br.id,
              label: br.label || 'Route',
              mode: br.mode || 'always',
              conditions: Array.isArray(br.conditions) ? br.conditions : [],
              ...(pPos ? { placeholder_pos: pPos } : {}),
              steps: await encryptStepTree(br.steps ?? [], moduleMap, existingMap),
            };
          })
        );
      }

      if (Array.isArray(step.children)) {
        out.children = await encryptStepTree(step.children, moduleMap, existingMap);
      }
      return out;
    })
  );
}

export async function encryptWorkflowSteps(
  steps: WorkflowStep[],
  modules: ModuleDefinition[],
  existingSteps: WorkflowStep[] = []
): Promise<WorkflowStep[]> {
  const moduleMap = new Map(modules.map((m) => [m.slug, m]));
  const existingMap = collectExistingSteps(existingSteps);
  return encryptStepTree(steps, moduleMap, existingMap);
}

function maskStepTree(steps: WorkflowStep[], moduleMap: Map<string, ModuleDefinition>): WorkflowStep[] {
  return steps.map((step) => {
    const def = moduleMap.get(step.module_slug);
    const secretKeys = new Set(
      (def?.config_schema ?? []).filter((f) => f.type === 'password_encrypted').map((f) => f.key)
    );
    const maskedConfig: Record<string, string> = {};
    for (const [key, val] of Object.entries(step.config ?? {})) {
      maskedConfig[key] = secretKeys.has(key) && val ? MASK_TOKEN : val;
    }
    const out: WorkflowStep = { ...step, config: maskedConfig };
    if (Array.isArray(step.branches)) {
      out.branches = step.branches.map((br) => ({
        ...br,
        steps: maskStepTree(br.steps ?? [], moduleMap),
      }));
    }
    if (Array.isArray(step.children)) {
      out.children = maskStepTree(step.children, moduleMap);
    }
    return out;
  });
}

export function maskWorkflowSteps(steps: WorkflowStep[], modules: ModuleDefinition[]): WorkflowStep[] {
  const moduleMap = new Map(modules.map((m) => [m.slug, m]));
  return maskStepTree(steps, moduleMap);
}

export async function encryptAlertConfig(
  incoming: WorkflowAlertConfig | undefined,
  existing: WorkflowAlertConfig | undefined
): Promise<WorkflowAlertConfig> {
  const base: WorkflowAlertConfig = {
    auto_pause_on_failure: incoming?.auto_pause_on_failure ?? true,
    channel: incoming?.channel ?? 'none',
    use_account_defaults: incoming?.use_account_defaults ?? true,
    telegram_chat_id: (incoming?.telegram_chat_id ?? '').trim(),
    telegram_thread_id: (incoming?.telegram_thread_id ?? '').trim(),
    email_to: (incoming?.email_to ?? '').trim(),
    telegram_bot_token: '',
  };
  const rawTok = (incoming?.telegram_bot_token ?? '').trim();
  const oldTok = existing?.telegram_bot_token;
  if (!rawTok || rawTok === MASK_TOKEN) {
    base.telegram_bot_token = oldTok && isEncrypted(oldTok) ? oldTok : '';
  } else if (isEncrypted(rawTok)) {
    base.telegram_bot_token = oldTok === rawTok ? rawTok : '';
  } else {
    base.telegram_bot_token = await encrypt(rawTok);
  }
  return base;
}

export function maskAlertConfig(cfg: WorkflowAlertConfig | undefined): WorkflowAlertConfig {
  return {
    auto_pause_on_failure: cfg?.auto_pause_on_failure ?? true,
    channel: cfg?.channel ?? 'none',
    use_account_defaults: cfg?.use_account_defaults ?? true,
    telegram_chat_id: cfg?.telegram_chat_id ?? '',
    telegram_thread_id: cfg?.telegram_thread_id ?? '',
    email_to: cfg?.email_to ?? '',
    telegram_bot_token: cfg?.telegram_bot_token ? MASK_TOKEN : '',
  };
}
