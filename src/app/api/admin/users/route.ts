import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { fsDeleteDoc, fsGetDoc, fsUpdateDoc } from '@/lib/firebase/firestore-rest';
import type { Profile } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function PATCH(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { userId, role, max_workflows, is_blocked } = await req.json();
  if (!userId) return NextResponse.json({ error: 'userId required' }, { status: 400 });
  const existing = await fsGetDoc<Profile>(`profiles/${userId}`);
  if (!existing) return NextResponse.json({ error: 'User not found' }, { status: 404 });

  const patch: Record<string, unknown> = {};
  if (role === 'admin' || role === 'user') patch.role = role;
  if (max_workflows !== undefined) {
    patch.max_workflows = max_workflows === '' || max_workflows === null ? null : Math.max(1, Number(max_workflows));
  }
  if (typeof is_blocked === 'boolean') {
    if (userId === user.userId && is_blocked) return NextResponse.json({ error: 'Cannot block your own admin account.' }, { status: 400 });
    patch.is_blocked = is_blocked;
  }

  const updated = await fsUpdateDoc<Profile>(`profiles/${userId}`, patch);
  return NextResponse.json(updated);
}

export async function DELETE(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const userId = req.nextUrl.searchParams.get('id');
  if (!userId) return NextResponse.json({ error: 'Missing id' }, { status: 400 });
  if (userId === user.userId) return NextResponse.json({ error: 'Cannot delete your own admin account.' }, { status: 400 });
  await fsDeleteDoc(`profiles/${userId}`);
  return NextResponse.json({ ok: true });
}
