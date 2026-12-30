import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { fsCreateDoc, fsDeleteDoc, fsGetDoc, fsQuery, fsUpdateDoc } from '@/lib/firebase/firestore-rest';

export const dynamic = 'force-dynamic';

export interface DataStoreRow {
  id: string;
  user_id: string;
  name: string;
  description: string;
  columns: string[];
  rows: Record<string, string>[];
  storage_used_bytes: number;
  created_at: string;
  updated_at: string;
}

function calcBytes(rows: Record<string, string>[]): number {
  return new TextEncoder().encode(JSON.stringify(rows || [])).length;
}

export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const stores = await fsQuery<DataStoreRow>('data_stores', {
    where: [{ field: 'user_id', op: 'EQUAL', value: user.userId }],
    orderBy: [{ field: 'updated_at', direction: 'DESCENDING' }],
    limit: 100,
  }).catch(() => [] as DataStoreRow[]);

  return NextResponse.json(stores);
}

export async function POST(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as {
    name?: string;
    description?: string;
    columns?: string[];
  };

  const name = String(body.name || '').trim();
  if (!name) {
    return NextResponse.json({ error: 'Data store name is required.' }, { status: 400 });
  }

  const columns = Array.isArray(body.columns)
    ? Array.from(
        new Set(
          body.columns
            .map((c) => String(c).trim().replace(/[^a-zA-Z0-9_]/g, '_'))
            .filter(Boolean)
        )
      )
    : ['key', 'value'];

  if (columns.length === 0) {
    return NextResponse.json({ error: 'At least one column is required.' }, { status: 400 });
  }

  const now = new Date().toISOString();
  const created = await fsCreateDoc<DataStoreRow>('data_stores', {
    user_id: user.userId,
    name: name.slice(0, 100),
    description: String(body.description || '').trim().slice(0, 300),
    columns,
    rows: [],
    storage_used_bytes: 2,
    created_at: now,
    updated_at: now,
  });

  return NextResponse.json(created, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as {
    id?: string;
    name?: string;
    description?: string;
    columns?: string[];
    rows?: Record<string, string>[];
  };

  if (!body.id) {
    return NextResponse.json({ error: 'Data store id is required.' }, { status: 400 });
  }

  const existing = await fsGetDoc<DataStoreRow>(`data_stores/${body.id}`);
  if (!existing || existing.user_id !== user.userId) {
    return NextResponse.json({ error: 'Data store not found.' }, { status: 404 });
  }

  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (typeof body.name === 'string' && body.name.trim()) {
    updates.name = body.name.trim().slice(0, 100);
  }
  if (typeof body.description === 'string') {
    updates.description = body.description.trim().slice(0, 300);
  }
  if (Array.isArray(body.columns)) {
    const cleanCols = Array.from(
      new Set(
        body.columns
          .map((c) => String(c).trim().replace(/[^a-zA-Z0-9_]/g, '_'))
          .filter(Boolean)
      )
    );
    if (cleanCols.length > 0) updates.columns = cleanCols;
  }
  if (Array.isArray(body.rows)) {
    updates.rows = body.rows;
    updates.storage_used_bytes = calcBytes(body.rows);
  }

  const updated = await fsUpdateDoc<DataStoreRow>(`data_stores/${body.id}`, updates);
  return NextResponse.json(updated);
}

export async function DELETE(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });

  const existing = await fsGetDoc<DataStoreRow>(`data_stores/${id}`);
  if (!existing || existing.user_id !== user.userId) {
    return NextResponse.json({ error: 'Data store not found.' }, { status: 404 });
  }

  await fsDeleteDoc(`data_stores/${id}`);
  return NextResponse.json({ ok: true });
}
