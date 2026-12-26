import { requireUser } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { DashboardClient } from '@/components/DashboardClient';
import type { ExecutionLog, Workflow } from '@/lib/types';

export default async function DashboardPage() {
  const { userId } = await requireUser();
  const supabase = await createClient();

  const [{ data: workflows, count: totalWorkflows }, { data: allStats }, { data: logs }] =
    await Promise.all([
      supabase
        .from('workflows')
        .select('*', { count: 'exact' })
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(6),
      supabase
        .from('workflows')
        .select('success_runs, failed_runs, total_bytes_transferred')
        .eq('user_id', userId),
      supabase
        .from('execution_logs')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(25),
    ]);

  const successCount = (allStats ?? []).reduce((s, r) => s + Number(r.success_runs || 0), 0);
  const failedCount = (allStats ?? []).reduce((s, r) => s + Number(r.failed_runs || 0), 0);
  const totalBytes = (allStats ?? []).reduce((s, r) => s + Number(r.total_bytes_transferred || 0), 0);

  return (
    <DashboardClient
      userId={userId}
      initialWorkflows={(workflows ?? []) as Workflow[]}
      initialLogs={(logs ?? []) as ExecutionLog[]}
      totalWorkflowCount={totalWorkflows ?? 0}
      initialSuccessCount={successCount}
      initialFailedCount={failedCount}
      initialBytesTotal={totalBytes}
    />
  );
}
