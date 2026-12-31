import type { ModuleDefinition, RouterBranch, WorkflowStep } from './types';

export function isRouterSlug(slug?: string): boolean {
  if (!slug) return false;
  const s = slug.toLowerCase();
  return s === 'flow_router' || s === 'router' || s === 'router_split' || s.includes('router');
}

export function makeDefaultRouterBranches(baseX = 320, baseY = 230): RouterBranch[] {
  const ts = Date.now();
  return [
    {
      id: `br_1_${ts}`,
      label: 'Route 1',
      mode: 'always',
      conditions: [],
      placeholder_pos: { x: baseX + 240, y: baseY - 110 },
      steps: [],
    },
    {
      id: `br_2_${ts}`,
      label: 'Route 2',
      mode: 'always',
      conditions: [],
      placeholder_pos: { x: baseX + 240, y: baseY + 110 },
      steps: [],
    },
  ];
}

/**
 * Creates a WorkflowStep from a chosen ModuleDefinition.
 * If it is a Router/Split module, it immediately creates 2 branches (Route 1 & Route 2).
 */
export function createStepFromModule(
  mod: ModuleDefinition,
  pos: { x: number; y: number }
): WorkflowStep {
  const step: WorkflowStep = {
    id: `step_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    module_slug: mod.slug,
    label: mod.name,
    config: {},
    position: pos,
  };

  if (isRouterSlug(mod.slug)) {
    step.branches = makeDefaultRouterBranches(pos.x, pos.y);
  }

  return step;
}

/**
 * Inserts a newly selected module into a specific router branch (by routerId + branchId).
 */
export function insertModuleIntoBranch(
  steps: WorkflowStep[],
  routerId: string,
  branchId: string,
  newStep: WorkflowStep
): WorkflowStep[] {
  return steps.map((step) => {
    if (step.id === routerId && Array.isArray(step.branches)) {
      return {
        ...step,
        branches: step.branches.map((br) =>
          br.id === branchId
            ? {
                ...br,
                steps: [...(br.steps ?? []), newStep],
              }
            : br
        ),
      };
    }

    if (Array.isArray(step.branches)) {
      return {
        ...step,
        branches: step.branches.map((br) => ({
          ...br,
          steps: insertModuleIntoBranch(br.steps ?? [], routerId, branchId, newStep),
        })),
      };
    }

    return step;
  });
}

/**
 * Adds a new empty branch (Route 3, Route 4, ...) to an existing router.
 */
export function addBranchToRouter(
  steps: WorkflowStep[],
  routerId: string
): WorkflowStep[] {
  return steps.map((step) => {
    if (step.id === routerId) {
      const existing = step.branches ?? [];
      const nextIdx = existing.length + 1;
      const baseX = step.position?.x ?? 320;
      const baseY = step.position?.y ?? 230;
      const newBranch: RouterBranch = {
        id: `br_${nextIdx}_${Date.now()}`,
        label: `Route ${nextIdx}`,
        mode: 'always',
        conditions: [],
        placeholder_pos: { x: baseX + 240, y: baseY + existing.length * 110 - 110 },
        steps: [],
      };
      return { ...step, branches: [...existing, newBranch] };
    }
    if (Array.isArray(step.branches)) {
      return {
        ...step,
        branches: step.branches.map((br) => ({
          ...br,
          steps: addBranchToRouter(br.steps ?? [], routerId),
        })),
      };
    }
    return step;
  });
}
