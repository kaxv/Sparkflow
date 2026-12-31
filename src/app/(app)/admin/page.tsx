import { redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';
import { getSystemSettings } from '@/lib/firebase/bootstrap';
import { fsQuery } from '@/lib/firebase/firestore-rest';
import { AdminDashboardClient, type AdminOverviewStats } from '@/components/admin/AdminDashboardClient';
import type { BillingTransaction, ExecutionLog, Profile, Workflow } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function AdminDashboardPage() {
  const session = await getSessionProfile().catch(() => null);
  if (!session) redirect('/login');
  if (session.profile.role !== 'admin') redirect('/dashboard');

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

  const initialStats: AdminOverviewStats = {
    totalUsers: profiles.length,
    blockedUsers: profiles.filter(
      (p) => p.is_blocked || p.account_status === 'banned' || p.account_status === 'suspended'
    ).length,
    totalWorkflows: workflows.length,
    activeWorkflows: workflows.filter((w) => w.is_active).length,
    totalLogs: logs.length,
    successRuns: logs.filter((l) => l.status === 'success').length,
    failedRuns: logs.filter((l) => l.status === 'failed').length,
    paidRevenueInr,
    globalCronPaused: Boolean(sys?.global_cron_paused),
    maintenanceMode: Boolean(sys?.maintenance_mode),
    razorpayEnabled: Boolean(sys?.razorpay_enabled && sys?.razorpay_key_id),
  };

  return (
    <AdminDashboardClient
      initialStats={initialStats}
      initialLogs={logs.slice(0, 25)}
      initialTransactions={transactions.slice(0, 25)}
    />
  );
}
