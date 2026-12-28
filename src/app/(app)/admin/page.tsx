import Link from 'next/link';
import { ensureSeedData, getSystemSettings } from '@/lib/firebase/bootstrap';
import { fsCount } from '@/lib/firebase/firestore-rest';
import { PageErrorBanner } from '@/components/PageErrorBanner';

export const dynamic = 'force-dynamic';

export default async function AdminOverviewPage() {
  let users = 0; let workflows = 0; let modules = 0; let logs = 0; let maxUsers: number | null = null; let loadError: string | null = null;
  try {
    await ensureSeedData();
    const [u, w, m, l, sys] = await Promise.all([
      fsCount('profiles'), fsCount('workflows'), fsCount('module_definitions'), fsCount('execution_logs'), getSystemSettings(),
    ]);
    users = u; workflows = w; modules = m; logs = l; maxUsers = sys.max_registered_users ?? null;
  } catch (err) { loadError = err instanceof Error ? err.message : String(err); }

  const cards = [
    { label: 'Registered Users', value: `${users} / ${maxUsers ?? '∞'}`, href: '/admin/users' },
    { label: 'All Workflows', value: workflows, href: '/admin/workflows' },
    { label: 'Modules (JSON Ready)', value: modules, href: '/admin/modules' },
    { label: 'Execution Logs', value: logs, href: '/admin/logs' },
  ];

  const quick = [
    { title: 'General Settings & Favicon', desc: 'Site name, Favicon URL + live preview, Logo & Maintenance mode.', href: '/admin/general' },
    { title: 'Users & Registration Limits', desc: 'Max user cap, block/unblock, promote admin & workflow limits.', href: '/admin/users' },
    { title: 'System & Security', desc: 'Invite code, allowed email domains, max MB & global email.', href: '/admin/settings' },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold">Admin System Control</h1>
      {loadError && <PageErrorBanner title="Could not load admin metrics" message={loadError} />}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <Link key={c.label} href={c.href} className="rounded-2xl border bg-white p-4 hover:border-amber-500 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs text-slate-500">{c.label}</p>
            <p className="mt-1.5 text-2xl font-bold">{c.value}</p>
          </Link>
        ))}
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        {quick.map((q) => (
          <Link key={q.href} href={q.href} className="rounded-2xl border bg-white p-4 hover:border-indigo-500 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-bold">{q.title}</h2>
            <p className="mt-1 text-xs text-slate-500">{q.desc}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
