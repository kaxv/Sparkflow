import { redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';
import { getSystemSettings } from '@/lib/firebase/bootstrap';
import { fsQuery } from '@/lib/firebase/firestore-rest';
import {
  AdminDashboardClient,
  type AdminOverviewStats,
} from '@/components/admin/AdminDashboardClient';
import type { BillingTransaction, ExecutionLog, Profile, Workflow } from '@/lib/types';

export const dynamic = 'force-dynamic';

function sanitizeRsc<T>(value: T, depth = 0): T {
  if (depth > 8 || value === null || value === undefined) return null as T;
  if (typeof value === 'string' || typeof value === 'boolean') return value;
  if (typeof value === 'number') return (Number.isFinite(value) ? value : 0) as T;
  if (typeof value === 'bigint') return value.toString() as T;
  if (value instanceof Date) {
    return (Number.isNaN(value.getTime()) ? '' : value.toISOString()) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeRsc(item, depth + 1)) as T;
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined || typeof v === 'function' || typeof v === 'symbol') continue;
      out[k] = sanitizeRsc(v, depth + 1);
    }
    return out as T;
  }
  return String(value) as T;
}

export default async function AdminDashboardPage() {
  const session = await getSessionProfile().catch(() => null);
  if (!session) redirect('/login');
  if (session.profile?.role !== 'admin') redirect('/dashboard');

  const [profiles, workflows, logs, transactions, sys] = await Promise.all([
    fsQuery<Profile>('profiles', { limit: 500 }).catch(() => [] as Profile[]),
    fsQuery<Workflow>('workflows', { limit: 500 }).catch(() => [] as Workflow[]),
    fsQuery<ExecutionLog>('execution_logs', {
      orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
      limit: 200,
    }).catch(() => [] as ExecutionLog[]),
    fsQuery<BillingTransaction>('transactions', {
      orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
      limit: 200,
    }).catch(() => [] as BillingTransaction[]),
    getSystemSettings().catch(() => null),
  ]);

  const safeProfiles = Array.isArray(profiles) ? profiles : [];
  const safeWorkflows = Array.isArray(workflows) ? workflows : [];
  const safeLogs = Array.isArray(logs) ? logs : [];
  const safeTransactions = Array.isArray(transactions) ? transactions : [];

  const paidRevenueInr = safeTransactions
    .filter((t) => t?.status === 'paid')
    .reduce(
      (sum, t) => sum + (Number.isFinite(Number(t?.amount_inr)) ? Number(t.amount_inr) : 0),
      0
    );

  const autoPausedWorkflows = safeWorkflows.filter(
    (w) => !w?.is_active && Boolean(w?.paused_reason)
  ).length;

  const initialStats: AdminOverviewStats = {
    totalUsers: safeProfiles.length,
    blockedUsers: safeProfiles.filter(
      (p) => p?.is_blocked || p?.account_status === 'banned' || p?.account_status === 'suspended'
    ).length,
    totalWorkflows: safeWorkflows.length,
    activeWorkflows: safeWorkflows.filter((w) => Boolean(w?.is_active)).length,
    autoPausedWorkflows,
    totalLogs: safeLogs.length,
    successRuns: safeLogs.filter((l) => l?.status === 'success').length,
    failedRuns: safeLogs.filter((l) => l?.status === 'failed').length,
    paidRevenueInr,
    globalCronPaused: Boolean(sys?.global_cron_paused),
    maintenanceMode: Boolean(sys?.maintenance_mode),
    razorpayEnabled: Boolean(sys?.razorpay_enabled && sys?.razorpay_key_id),
  };

  return (
    <AdminDashboardClient
      initialStats={sanitizeRsc(initialStats)}
      initialLogs={sanitizeRsc(safeLogs.slice(0, 25))}
      initialTransactions={sanitizeRsc(safeTransactions.slice(0, 25))}
    />
  );
}
