import { fsBatchCommit, fsGetDoc, fsQuery, fsSetDoc, type FsBatchWrite } from './firebase/firestore-rest';
import type { ExecutionLog, Workflow } from './types';

export function getCurrentMonthKey(date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getMonthStartIso(monthKey = getCurrentMonthKey()): string {
  return `${monthKey}-01T00:00:00.000Z`;
}

export interface MonthlyDashboardStats {
  monthKey: string;
  monthStartIso: string;
  totalTransferBytes: number;
  totalTransferMb: number;
  totalRunsThisMonth: number;
  successRunsThisMonth: number;
  failedRunsThisMonth: number;
  activeAutomations: number;
  pausedAutomations: number;
  totalAutomations: number;
  perScenario: {
    workflowId: string;
    name: string;
    isActive: boolean;
    runsThisMonth: number;
    failedThisMonth: number;
    transferMbThisMonth: number;
  }[];
}

/**
 * Calculates 100% real monthly MB data transfer and automation status counts
 * directly from Firestore `workflows` and `execution_logs`.
 */
export async function computeUserMonthlyStats(userId: string): Promise<MonthlyDashboardStats> {
  const monthKey = getCurrentMonthKey();
  const monthStartIso = getMonthStartIso(monthKey);
  const monthStartMs = new Date(monthStartIso).getTime();

  const [workflows, logs] = await Promise.all([
    fsQuery<Workflow>('workflows', {
      where: [{ field: 'user_id', op: 'EQUAL', value: userId }],
      limit: 500,
    }).catch(() => [] as Workflow[]),
    fsQuery<ExecutionLog>('execution_logs', {
      where: [{ field: 'user_id', op: 'EQUAL', value: userId }],
      orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
      limit: 1000,
    }).catch(() => [] as ExecutionLog[]),
  ]);

  const monthLogs = logs.filter((l) => {
    const ts = l.created_at ? new Date(l.created_at).getTime() : 0;
    return ts >= monthStartMs;
  });

  const scenarioAgg = new Map<string, { runs: number; failed: number; bytes: number }>();
  let totalBytes = 0;
  let successRuns = 0;
  let failedRuns = 0;

  for (const l of monthLogs) {
    const b = Math.max(0, Number(l.file_size_bytes || 0));
    totalBytes += b;
    if (l.status === 'success') successRuns += 1;
    if (l.status === 'failed') failedRuns += 1;
    const wfId = l.workflow_id || 'unknown';
    const prev = scenarioAgg.get(wfId) ?? { runs: 0, failed: 0, bytes: 0 };
    prev.runs += 1;
    if (l.status === 'failed') prev.failed += 1;
    prev.bytes += b;
    scenarioAgg.set(wfId, prev);
  }

  const activeAutomations = workflows.filter((w) => w.is_active).length;
  const pausedAutomations = workflows.length - activeAutomations;

  const perScenario = workflows.map((w) => {
    const agg = scenarioAgg.get(w.id) ?? { runs: 0, failed: 0, bytes: 0 };
    return {
      workflowId: w.id,
      name: w.name,
      isActive: Boolean(w.is_active),
      runsThisMonth: agg.runs,
      failedThisMonth: agg.failed,
      transferMbThisMonth: Number((agg.bytes / (1024 * 1024)).toFixed(2)),
    };
  });

  const stats: MonthlyDashboardStats = {
    monthKey,
    monthStartIso,
    totalTransferBytes: totalBytes,
    totalTransferMb: Number((totalBytes / (1024 * 1024)).toFixed(2)),
    totalRunsThisMonth: monthLogs.length,
    successRunsThisMonth: successRuns,
    failedRunsThisMonth: failedRuns,
    activeAutomations,
    pausedAutomations,
    totalAutomations: workflows.length,
    perScenario,
  };

  // Persist current month rollup document for instant dashboard reads
  await fsSetDoc(`monthly_usage/${userId}_${monthKey}`, {
    user_id: userId,
    month_key: monthKey,
    total_transfer_bytes: totalBytes,
    total_transfer_mb: stats.totalTransferMb,
    total_runs: stats.totalRunsThisMonth,
    success_runs: successRuns,
    failed_runs: failedRuns,
    updated_at: new Date().toISOString(),
  }).catch(() => {});

  return stats;
}

/**
 * Deletes all execution_logs created BEFORE the start of the current month (`YYYY-MM-01`).
 * Also removes stale `monthly_usage` documents from previous months so database stays clean.
 */
export async function purgePreviousMonthData(): Promise<{
  monthKey: string;
  deletedLogs: number;
  deletedRollups: number;
}> {
  const monthKey = getCurrentMonthKey();
  const monthStartIso = getMonthStartIso(monthKey);
  const monthStartMs = new Date(monthStartIso).getTime();

  const [allLogs, allRollups] = await Promise.all([
    fsQuery<ExecutionLog>('execution_logs', { limit: 1000 }).catch(() => [] as ExecutionLog[]),
    fsQuery<{ id: string; month_key?: string }>('monthly_usage', { limit: 500 }).catch(() => []),
  ]);

  const writes: FsBatchWrite[] = [];
  let deletedLogs = 0;
  let deletedRollups = 0;

  for (const l of allLogs) {
    const ts = l.created_at ? new Date(l.created_at).getTime() : 0;
    if (ts > 0 && ts < monthStartMs) {
      writes.push({ type: 'delete', path: `execution_logs/${l.id}` });
      deletedLogs += 1;
    }
  }

  for (const r of allRollups) {
    if (r.month_key && r.month_key < monthKey) {
      writes.push({ type: 'delete', path: `monthly_usage/${r.id}` });
      deletedRollups += 1;
    }
  }

  if (writes.length > 0) {
    // Firestore batch commit max 450 writes per batch
    for (let i = 0; i < writes.length; i += 400) {
      await fsBatchCommit(writes.slice(i, i + 400));
    }
  }

  return { monthKey, deletedLogs, deletedRollups };
}
