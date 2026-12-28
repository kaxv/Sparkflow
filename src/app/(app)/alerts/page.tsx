import { redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';
import { AlertsClient } from '@/components/AlertsClient';

export const dynamic = 'force-dynamic';

export default async function AlertsPage() {
  const session = await getSessionProfile().catch(() => null);
  if (!session) redirect('/login');
  return <AlertsClient userEmail={session.profile.email} />;
}
