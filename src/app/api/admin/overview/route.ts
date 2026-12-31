import { NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { getSystemSettings } from '@/lib/firebase/bootstrap';
import { fsQuery } from '@/lib/firebase/firestore-rest';
import type { BillingTransaction, ExecutionLog, Profile, Workflow } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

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

  const paidRevenueInr = transactions
    .filter((t) => t.status === 'paid')
    .reduce((sum, t) => sum + Number(t.amount_inr || 0), 0);

  const failedRuns = logs.filter((l) => l.status === 'failed').length;
  const successRuns = logs.filter((l) => l.status === 'success').length;
  const activeWorkflows = workflows.filter((w) => w.is_active).length;
  const blockedUsers = profiles.filter((p) => p.is_blocked || p.account_status === 'banned' || p.account_status === 'suspended').length;

  return NextResponse.json({
    stats: {
      totalUsers: profiles.length,
      blockedUsers,
      totalWorkflows: workflows.length,
      activeWorkflows,
      totalLogs: logs.length,
      successRuns,
      failedRuns,
      paidRevenueInr,
      globalCronPaused: Boolean(sys?.global_cron_paused),
      maintenanceMode: Boolean(sys?.maintenance_mode),
      razorpayEnabled: Boolean(sys?.razorpay_enabled && sys?.razorpay_key_id),
    },
    recentLogs: logs.slice(0, 25),
    recentTransactions: transactions.slice(0, 25),
  });
}
