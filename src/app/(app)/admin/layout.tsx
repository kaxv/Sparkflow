import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';
import { PageErrorBanner } from '@/components/PageErrorBanner';
import type { Profile } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: ReactNode }) {
  let session: { userId: string; profile: Profile } | null = null;
  let loadError: string | null = null;

  try {
    session = await getSessionProfile();
  } catch (err) {
    loadError = err instanceof Error ? err.message : String(err);
  }

  if (loadError) return <PageErrorBanner title="Admin Auth Load Error" message={loadError} />;
  if (!session) redirect('/login');
  if (session.profile.role !== 'admin') redirect('/dashboard');

  return <>{children}</>;
}
