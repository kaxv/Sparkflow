import { redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';
import { fsQuery } from '@/lib/firebase/firestore-rest';
import { DevicesClient, type DeviceItem } from '@/components/DevicesClient';

export const dynamic = 'force-dynamic';

export default async function DevicesPage() {
  const session = await getSessionProfile().catch(() => null);
  if (!session) redirect('/login');

  const initialDevices = await fsQuery<DeviceItem>('devices', {
    where: [{ field: 'user_id', op: 'EQUAL', value: session.userId }],
    orderBy: [{ field: 'updated_at', direction: 'DESCENDING' }],
    limit: 100,
  }).catch(() => [] as DeviceItem[]);

  return <DevicesClient userId={session.userId} initialDevices={initialDevices} />;
}
