import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { fsGetDoc, fsUpdateDoc } from '@/lib/firebase/firestore-rest';
import type { Profile } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function PATCH(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { userId, role, max_workflows } = await req.json();
  if (!userId) return NextResponse.json({ error: 'userId required' }, { status: 400 });

  const existing = await fsGetDoc<Profile>(`profiles/${userId}`);
  if (!existing) return NextResponse.json({ error: 'User profile not found' }, { status: 404 });

  const patch: Record<string, unknown> = {
    max_workflows: max_workflows === '' || max_workflows === null ? null : Math.max(1, Number(max_workflows)),
  };
  if (role === 'admin' || role === 'user') patch.role = role;

  const updated = await fsUpdateDoc<Profile>(`profiles/${userId}`, patch);
  return NextResponse.json(updated);
}
