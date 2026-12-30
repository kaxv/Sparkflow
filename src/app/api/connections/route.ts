import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { fsCreateDoc, fsDeleteDoc, fsGetDoc, fsQuery, fsUpdateDoc } from '@/lib/firebase/firestore-rest';

export const dynamic = 'force-dynamic';

export interface RealtimeConnection {
  id: string;
  user_id: string;
  name: string;
  app_key: string;
  app_name: string;
  auth_method: 'OAuth2' | 'API Key' | 'Basic' | 'Bearer Token';
  secret: string; // Stored unencrypted as requested
  status: 'Verified' | 'Expiring Soon' | 'Expired' | 'Error';
  shared_with_team: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const rows = await fsQuery<RealtimeConnection>('connections', {
    where: [{ field: 'user_id', op: 'EQUAL', value: user.userId }],
    orderBy: [{ field: 'updated_at', direction: 'DESCENDING' }],
    limit: 200,
  }).catch(() => [] as RealtimeConnection[]);

  return NextResponse.json(rows);
}

export async function POST(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as Partial<RealtimeConnection>;
  const name = String(body.name || '').trim();
  const appName = String(body.app_name || 'Custom API').trim();
  const secret = String(body.secret || '').trim();

  if (!name || !secret) {
    return NextResponse.json({ error: 'Connection name and API key/token are required.' }, { status: 400 });
  }

  const now = new Date().toISOString();
  const created = await fsCreateDoc<RealtimeConnection>('connections', {
    user_id: user.userId,
    name: name.slice(0, 120),
    app_key: appName.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
    app_name: appName.slice(0, 80),
    auth_method: body.auth_method || 'API Key',
    secret, // Plain-text (not encrypted)
    status: 'Verified',
    shared_with_team: Boolean(body.shared_with_team),
    created_by: user.email,
    created_at: now,
    updated_at: now,
  });

  return NextResponse.json(created, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as Partial<RealtimeConnection> & { id?: string };
  if (!body.id) return NextResponse.json({ error: 'Connection id is required.' }, { status: 400 });

  const existing = await fsGetDoc<RealtimeConnection>(`connections/${body.id}`);
  if (!existing || existing.user_id !== user.userId) {
    return NextResponse.json({ error: 'Connection not found.' }, { status: 404 });
  }

  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (typeof body.name === 'string' && body.name.trim()) updates.name = body.name.trim().slice(0, 120);
  if (typeof body.app_name === 'string' && body.app_name.trim()) {
    updates.app_name = body.app_name.trim().slice(0, 80);
    updates.app_key = body.app_name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_');
  }
  if (body.auth_method) updates.auth_method = body.auth_method;
  if (typeof body.secret === 'string' && body.secret.trim()) updates.secret = body.secret.trim();
  if (body.status) updates.status = body.status;
  if (typeof body.shared_with_team === 'boolean') updates.shared_with_team = body.shared_with_team;

  const updated = await fsUpdateDoc<RealtimeConnection>(`connections/${body.id}`, updates);
  return NextResponse.json(updated);
}

export async function DELETE(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });

  const existing = await fsGetDoc<RealtimeConnection>(`connections/${id}`);
  if (!existing || existing.user_id !== user.userId) {
    return NextResponse.json({ error: 'Connection not found.' }, { status: 404 });
  }

  await fsDeleteDoc(`connections/${id}`);
  return NextResponse.json({ ok: true });
}
