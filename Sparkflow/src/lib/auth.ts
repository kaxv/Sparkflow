import { redirect } from 'next/navigation';
import { createClient } from './supabase/server';
import type { Profile } from './types';

export async function getSessionProfile(): Promise<{ userId: string; profile: Profile } | null> {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return null;

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, email, full_name, role, max_workflows, created_at')
    .eq('id', user.id)
    .single();

  if (!profile) return null;
  return { userId: user.id, profile: profile as Profile };
}

export async function requireUser() {
  const session = await getSessionProfile();
  if (!session) redirect('/login');
  return session;
}

export async function requireAdmin() {
  const session = await requireUser();
  if (session.profile.role !== 'admin') redirect('/dashboard');
  return session;
}
