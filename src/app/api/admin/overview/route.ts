import { NextResponse } from 'next/server';
import {
  DEFAULT_SYSTEM_SETTINGS,
  asRecord,
  isRealDoc,
  readConfigDoc,
  requireAdminApi,
  safeQueryCollection,
  sortByDateDesc,
} from '@/lib/admin-firestore';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const [
    profilesRaw,
    workflowsRaw,
    logsRaw,
    txRaw,
    modulesRaw,
    ticketsRaw,
    requestsRaw,
    broadcastsRaw,
    flagsRaw,
    sys,
  ] = await Promise.all([
    safeQueryCollection('profiles', { limit: 500 }),
    safeQueryCollection('workflows', { limit: 500 }),
    safeQueryCollection('execution_logs', { orderByField: 'created_at', limit: 200 }),
    safeQueryCollection('transactions', { orderByField: 'created_at', limit: 200 }),
    safeQueryCollection('modules', { limit: 500 }),
    safeQueryCollection('admin_tickets', { limit: 200 }),
    safeQueryCollection('admin_app_requests', { limit: 200 }),
    safeQueryCollection('admin_broadcasts', { limit: 100 }),
    safeQueryCollection('admin_feature_flags', { limit: 100 }),
    readConfigDoc('system_settings', 'global', DEFAULT_SYSTEM_SETTINGS),
  ]);

  const profiles = profilesRaw.filter(isRealDoc);
  const workflows = workflowsRaw.filter(isRealDoc);
  const logs = sortByDateDesc(logsRaw.filter(isRealDoc));
  const transactions = sortByDateDesc(txRaw.filter(isRealDoc));
  const modules = modulesRaw.filter(isRealDoc);
  const tickets = ticketsRaw.filter(isRealDoc);
  const appRequests = requestsRaw.filter(isRealDoc);
  const broadcasts = broadcastsRaw.filter(isRealDoc);
  const flags = flagsRaw.filter(isRealDoc);

  const paidRevenueInr = transactions
    .filter((t) => String(t.status || '').toLowerCase() === 'paid')
    .reduce((sum, t) => {
      const n = Number(t.amount_inr ?? t.amountInr ?? 0);
      return sum + (Number.isFinite(n) ? n : 0);
    }, 0);

  const blockedUsers = profiles.filter((p) => {
    const st = String(p.account_status || p.status || '').toLowerCase();
    return Boolean(p.is_blocked) || st === 'banned' || st === 'suspended';
  }).length;

  const autoPausedWorkflows = workflows.filter(
    (w) => !Boolean(w.is_active) && Boolean(w.paused_reason)
  ).length;

  const sysRec = asRecord(sys);

  return NextResponse.json({
    stats: {
      totalUsers: profiles.length,
      blockedUsers,
      totalWorkflows: workflows.length,
      activeWorkflows: workflows.filter((w) => Boolean(w.is_active)).length,
      autoPausedWorkflows,
      totalModules: modules.length,
      totalLogs: logs.length,
      successRuns: logs.filter((l) => String(l.status || '').toLowerCase() === 'success').length,
      failedRuns: logs.filter((l) => String(l.status || '').toLowerCase() === 'failed').length,
      paidRevenueInr,
      openTickets: tickets.filter((t) => String(t.status || 'Open').toLowerCase() !== 'resolved').length,
      pendingRequests: appRequests.filter((r) => String(r.status || '').toLowerCase() === 'under review').length,
      activeBroadcasts: broadcasts.filter((b) => Boolean(b.isActive ?? b.is_active)).length,
      activeFlags: flags.filter((f) => String(f.environment || 'off') === 'production').length,
      globalCronPaused: Boolean(sysRec.global_cron_paused),
      maintenanceMode: Boolean(sysRec.maintenance_mode),
      razorpayEnabled: Boolean(sysRec.razorpay_enabled && sysRec.razorpay_key_id),
      siteName: String(sysRec.site_name || 'Sparkflow'),
    },
    recentLogs: logs.slice(0, 25),
    recentTransactions: transactions.slice(0, 25),
  });
}
