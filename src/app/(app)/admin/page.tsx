import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

export default async function AdminOverviewPage() {
  await requireAdmin();
  const supabase = await createClient();
  const [{ count: users }, { count: workflows }, { count: modules }, { count: logs }] = await Promise.all([
    supabase.from('profiles').select('id', { count: 'exact', head: true }),
    supabase.from('workflows').select('id', { count: 'exact', head: true }),
    supabase.from('module_definitions').select('id', { count: 'exact', head: true }),
    supabase.from('execution_logs').select('id', { count: 'exact', head: true }),
  ]);

  const cards = [
    { label: 'Total Users', value: users ?? 0, href: '/admin/users' },
    { label: 'Total Workflows', value: workflows ?? 0, href: '/admin/logs' },
    { label: 'Registered Modules', value: modules ?? 0, href: '/admin/modules' },
    { label: 'Total Executions', value: logs ?? 0, href: '/admin/logs' },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Admin System Control</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <Link key={c.label} href={c.href} className="rounded-xl border bg-white p-5 hover:border-amber-500 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-sm text-slate-500">{c.label}</p>
            <p className="mt-2 text-3xl font-bold">{c.value}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
