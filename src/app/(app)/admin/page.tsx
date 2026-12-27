import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { ensureSeedData } from '@/lib/firebase/bootstrap';
import { fsCount } from '@/lib/firebase/firestore-rest';

export default async function AdminOverviewPage() {
  await requireAdmin();
  await ensureSeedData();
  const [users, workflows, modules, logs] = await Promise.all([
    fsCount('profiles'),
    fsCount('workflows'),
    fsCount('module_definitions'),
    fsCount('execution_logs'),
  ]);

  const cards = [
    { label: 'Total Users', value: users, href: '/admin/users' },
    { label: 'Total Workflows', value: workflows, href: '/admin/logs' },
    { label: 'Registered Modules', value: modules, href: '/admin/modules' },
    { label: 'Total Executions', value: logs, href: '/admin/logs' },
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
