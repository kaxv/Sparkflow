import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { getSystemSettings } from '@/lib/firebase/bootstrap';
import { fsSetDoc } from '@/lib/firebase/firestore-rest';
import type { SystemSettings } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile?.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const settings = await getSystemSettings().catch(() => null);
  return NextResponse.json({ settings: settings ?? {} });
}

export async function PATCH(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile?.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = (await req.json().catch(() => ({}))) as Partial<SystemSettings>;
  const existing = (await getSystemSettings().catch(() => ({}))) as Partial<SystemSettings>;
  const updated = {
    ...existing,
    ...body,
    updated_at: new Date().toISOString(),
  };

  await fsSetDoc('system_settings/global', updated);
  return NextResponse.json({ ok: true, settings: updated });
}
