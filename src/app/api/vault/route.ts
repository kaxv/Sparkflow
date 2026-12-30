import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { fsCreateDoc, fsDeleteDoc, fsGetDoc, fsQuery, fsUpdateDoc } from '@/lib/firebase/firestore-rest';

export const dynamic = 'force-dynamic';

export interface VaultKeyRow {
  id: string;
  user_id: string;
  name: string;
  type: 'API Key' | 'Client Secret' | 'SSH/SSL Cert' | 'Env Variable';
  value: string; // Stored directly in Firestore (not encrypted)
  usage_count: number;
  expiry_date: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const rows = await fsQuery<VaultKeyRow>('vault_keys', {
    where: [{ field: 'user_id', op: 'EQUAL', value: user.userId }],
    orderBy: [{ field: 'updated_at', direction: 'DESCENDING' }],
    limit: 200,
  }).catch(() => [] as VaultKeyRow[]);

  return NextResponse.json(rows);
}

export async function POST(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as Partial<VaultKeyRow>;
  const rawName = String(body.name || '').trim();
  const value = String(body.value || '').trim();

  if (!rawName || !value) {
    return NextResponse.json({ error: 'Key name and secret value are required.' }, { status: 400 });
  }

  const now = new Date().toISOString();
  const created = await fsCreateDoc<VaultKeyRow>('vault_keys', {
    user_id: user.userId,
    name: rawName.toUpperCase().replace(/\s+/g, '_').slice(0, 100),
    type: body.type || 'API Key',
    value,
    usage_count: 0,
    expiry_date: body.expiry_date?.trim() || 'Never',
    created_by: user.email,
    created_at: now,
    updated_at: now,
  });

  return NextResponse.json(created, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as Partial<VaultKeyRow> & { id?: string };
  if (!body.id) return NextResponse.json({ error: 'Key id is required.' }, { status: 400 });

  const existing = await fsGetDoc<VaultKeyRow>(`vault_keys/${body.id}`);
  if (!existing || existing.user_id !== user.userId) {
    return NextResponse.json({ error: 'Key not found.' }, { status: 404 });
  }

  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (typeof body.name === 'string' && body.name.trim()) {
    updates.name = body.name.trim().toUpperCase().replace(/\s+/g, '_').slice(0, 100);
  }
  if (body.type) updates.type = body.type;
  if (typeof body.value === 'string' && body.value.trim()) updates.value = body.value.trim();
  if (typeof body.expiry_date === 'string') updates.expiry_date = body.expiry_date.trim() || 'Never';

  const updated = await fsUpdateDoc<VaultKeyRow>(`vault_keys/${body.id}`, updates);
  return NextResponse.json(updated);
}

export async function DELETE(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });

  const existing = await fsGetDoc<VaultKeyRow>(`vault_keys/${id}`);
  if (!existing || existing.user_id !== user.userId) {
    return NextResponse.json({ error: 'Key not found.' }, { status: 404 });
  }

  await fsDeleteDoc(`vault_keys/${id}`);
  return NextResponse.json({ ok: true });
}
