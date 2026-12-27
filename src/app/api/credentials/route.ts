import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { fsCreateDoc, fsDeleteDoc, fsGetDoc, fsQuery } from '@/lib/firebase/firestore-rest';
import { encrypt } from '@/lib/crypto';

export const dynamic = 'force-dynamic';

interface CredDoc {
  id: string;
  user_id: string;
  name: string;
  provider: string;
  masked_hint: string;
  created_at: string;
}

export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const data = await fsQuery<CredDoc>('credentials', {
    where: [{ field: 'user_id', op: 'EQUAL', value: user.userId }],
    orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
    select: ['name', 'provider', 'masked_hint', 'created_at'],
    limit: 100,
  });
  return NextResponse.json(data);
}

export async function POST(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { name, provider, secret } = (await req.json()) as {
    name?: string; provider?: string; secret?: string;
  };
  if (!name?.trim() || !provider?.trim() || !secret?.trim()) {
    return NextResponse.json({ error: 'Name, provider, and secret are required.' }, { status: 400 });
  }
  const maskedHint = secret.length > 8 ? `${secret.slice(0, 4)}••••${secret.slice(-4)}` : '••••';
  const encryptedValue = await encrypt(secret.trim());
  const now = new Date().toISOString();

  const created = await fsCreateDoc<CredDoc>('credentials', {
    user_id: user.userId,
    name: name.trim(),
    provider: provider.trim(),
    encrypted_value: encryptedValue,
    masked_hint: maskedHint,
    created_at: now,
  });

  return NextResponse.json(
    {
      id: created.id,
      name: created.name,
      provider: created.provider,
      masked_hint: created.masked_hint,
      created_at: created.created_at,
    },
    { status: 201 }
  );
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const existing = await fsGetDoc<CredDoc>(`credentials/${id}`);
  if (!existing || existing.user_id !== user.userId) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  await fsDeleteDoc(`credentials/${id}`);
  return NextResponse.json({ ok: true });
}
