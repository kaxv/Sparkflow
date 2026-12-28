import { redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  let session = null;
  try {
    session = await getSessionProfile();
  } catch {
    session = null;
  }
  redirect(session ? '/dashboard' : '/login');
}
