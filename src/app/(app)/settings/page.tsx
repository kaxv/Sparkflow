import { redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';
import { PageErrorBanner } from '@/components/PageErrorBanner';
import { SettingsClient } from '@/components/SettingsClient';
import type { Profile } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  let session: { userId: string; profile: Profile } | null = null;
  let loadError: string | null = null;

  try {
    session = await getSessionProfile();
  } catch (err) {
    loadError = err instanceof Error ? err.message : String(err);
  }

  if (loadError) return <PageErrorBanner title="Settings Load Error" message={loadError} />;
  if (!session) redirect('/login');

  return <SettingsClient initialProfile={session.profile} />;
}
