import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { fsGetDoc, fsQuery, fsSetDoc } from '@/lib/firebase/firestore-rest';
import type { Profile } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile?.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const users = await fsQuery<Profile>('profiles', { limit: 500 }).catch(() => [] as Profile[]);
  return NextResponse.json({ users: Array.isArray(users) ? users : [] });
}

export async function PATCH(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile?.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = (await req.json().catch(() => ({}))) as {
    id?: string;
    role?: string;
    plan?: string;
    account_status?: string;
    is_blocked?: boolean;
  };
  if (!body.id) return NextResponse.json({ error: 'User ID required' }, { status: 400 });

  const existing = await fsGetDoc<Profile>(`profiles/${body.id}`).catch(() => null);
  if (!existing) return NextResponse.json({ error: 'User not found' }, { status: 404 });

  const updated = {
    ...existing,
    ...(body.role ? { role: body.role } : {}),
    ...(body.plan ? { plan: body.plan } : {}),
    ...(body.account_status ? { account_status: body.account_status } : {}),
    ...(typeof body.is_blocked === 'boolean' ? { is_blocked: body.is_blocked } : {}),
    updated_at: new Date().toISOString(),
  };

  await fsSetDoc(`profiles/${body.id}`, updated);
  return NextResponse.json({ ok: true, user: updated });
}
