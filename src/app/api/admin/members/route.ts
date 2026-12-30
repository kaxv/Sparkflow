import { NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { fsQuery } from '@/lib/firebase/firestore-rest';
import type { Profile } from '@/lib/types';

export const dynamic = 'force-dynamic';

/**
 * Returns 100% real registered members from Firestore `profiles`.
 * Zero dummy members.
 */
export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const profiles = await fsQuery<Profile>('profiles', {
    orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
    limit: 500,
  }).catch(() => [] as Profile[]);

  return NextResponse.json(
    profiles.map((p) => ({
      id: p.id,
      name: p.full_name || p.email.split('@')[0],
      email: p.email,
      role: p.role,
      status: p.is_blocked ? 'Blocked' : 'Active',
      maxWorkflows: p.max_workflows ?? 'Unlimited',
      createdAt: p.created_at,
    }))
  );
}
