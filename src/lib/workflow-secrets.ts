import { encrypt, isEncrypted, MASK_TOKEN } from './crypto';
import type { ModuleDefinition, WorkflowStep } from './types';

export async function encryptWorkflowSteps(
  steps: WorkflowStep[],
  modules: ModuleDefinition[],
  existingSteps: WorkflowStep[] = []
): Promise<WorkflowStep[]> {
  const moduleMap = new Map(modules.map((m) => [m.slug, m]));
  const existingMap = new Map(existingSteps.map((s) => [s.id, s]));

  return Promise.all(
    steps.map(async (step) => {
      const def = moduleMap.get(step.module_slug);
      const oldStep = existingMap.get(step.id);
      const secretKeys = new Set(
        (def?.config_schema ?? [])
          .filter((f) => f.type === 'password_encrypted')
          .map((f) => f.key)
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

      return {
        id: step.id,
        module_slug: step.module_slug,
        label: step.label || def?.name || step.module_slug,
        config: cleanConfig,
      };
    })
  );
}

export function maskWorkflowSteps(
  steps: WorkflowStep[],
  modules: ModuleDefinition[]
): WorkflowStep[] {
  const moduleMap = new Map(modules.map((m) => [m.slug, m]));
  return steps.map((step) => {
    const def = moduleMap.get(step.module_slug);
    const secretKeys = new Set(
      (def?.config_schema ?? [])
        .filter((f) => f.type === 'password_encrypted')
        .map((f) => f.key)
    );
    const maskedConfig: Record<string, string> = {};
    for (const [key, val] of Object.entries(step.config ?? {})) {
      maskedConfig[key] = secretKeys.has(key) && val ? MASK_TOKEN : val;
    }
    return { ...step, config: maskedConfig };
  });
}
