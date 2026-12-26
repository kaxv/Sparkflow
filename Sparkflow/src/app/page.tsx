import { redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const session = await getSessionProfile();
  redirect(session ? '/dashboard' : '/login');
}
