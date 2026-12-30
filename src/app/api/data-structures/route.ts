import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { fsCreateDoc, fsDeleteDoc, fsGetDoc, fsQuery, fsUpdateDoc } from '@/lib/firebase/firestore-rest';

export const dynamic = 'force-dynamic';

export interface DataStructureField {
  key: string;
  type: 'text' | 'number' | 'boolean' | 'date' | 'url' | 'array' | 'object';
  required: boolean;
  description?: string;
}

export interface DataStructureRow {
  id: string;
  user_id: string;
  name: string;
  format: 'JSON' | 'XML' | 'CSV';
  fields: DataStructureField[];
  linked_scenarios: number;
  linked_stores: number;
  created_at: string;
  updated_at: string;
}

export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const rows = await fsQuery<DataStructureRow>('data_structures', {
    where: [{ field: 'user_id', op: 'EQUAL', value: user.userId }],
    orderBy: [{ field: 'updated_at', direction: 'DESCENDING' }],
    limit: 100,
  }).catch(() => [] as DataStructureRow[]);

  return NextResponse.json(rows);
}

export async function POST(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as Partial<DataStructureRow>;
  const name = String(body.name || '').trim();
  const format = body.format === 'XML' || body.format === 'CSV' ? body.format : 'JSON';
  const fields = Array.isArray(body.fields) ? body.fields : [];

  if (!name) {
    return NextResponse.json({ error: 'Data structure name is required.' }, { status: 400 });
  }
  if (fields.length === 0) {
    return NextResponse.json({ error: 'At least one field is required.' }, { status: 400 });
  }

  const now = new Date().toISOString();
  const created = await fsCreateDoc<DataStructureRow>('data_structures', {
    user_id: user.userId,
    name: name.slice(0, 100),
    format,
    fields: fields.map((f) => ({
      key: String(f.key || '').trim(),
      type: f.type || 'text',
      required: Boolean(f.required),
      ...(f.description ? { description: String(f.description).trim() } : {}),
    })).filter((f) => Boolean(f.key)),
    linked_scenarios: 0,
    linked_stores: 0,
    created_at: now,
    updated_at: now,
  });

  return NextResponse.json(created, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as Partial<DataStructureRow> & { id?: string };
  if (!body.id) {
    return NextResponse.json({ error: 'Data structure id is required.' }, { status: 400 });
  }

  const existing = await fsGetDoc<DataStructureRow>(`data_structures/${body.id}`);
  if (!existing || existing.user_id !== user.userId) {
    return NextResponse.json({ error: 'Data structure not found.' }, { status: 404 });
  }

  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (typeof body.name === 'string' && body.name.trim()) {
    updates.name = body.name.trim().slice(0, 100);
  }
  if (body.format === 'JSON' || body.format === 'XML' || body.format === 'CSV') {
    updates.format = body.format;
  }
  if (Array.isArray(body.fields)) {
    updates.fields = body.fields.map((f) => ({
      key: String(f.key || '').trim(),
      type: f.type || 'text',
      required: Boolean(f.required),
      ...(f.description ? { description: String(f.description).trim() } : {}),
    })).filter((f) => Boolean(f.key));
  }

  const updated = await fsUpdateDoc<DataStructureRow>(`data_structures/${body.id}`, updates);
  return NextResponse.json(updated);
}

export async function DELETE(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });

  const existing = await fsGetDoc<DataStructureRow>(`data_structures/${id}`);
  if (!existing || existing.user_id !== user.userId) {
    return NextResponse.json({ error: 'Data structure not found.' }, { status: 404 });
  }

  await fsDeleteDoc(`data_structures/${id}`);
  return NextResponse.json({ ok: true });
}
