import { redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';
import { AdminDashboardClient } from '@/components/admin/AdminDashboardClient';

export const dynamic = 'force-dynamic';

export default async function Page() {
  const session = await getSessionProfile().catch(() => null);
  if (!session || !session.profile) redirect('/login');
  if ((session.profile as unknown as Record<string, unknown>).role !== 'admin') redirect('/dashboard');
  return <AdminDashboardClient />;
}
