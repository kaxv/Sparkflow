import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { encrypt } from '@/lib/crypto';

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data } = await supabase
    .from('credentials')
    .select('id, name, provider, masked_hint, created_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });
  return NextResponse.json(data ?? []);
}

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { name, provider, secret } = (await req.json()) as {
    name?: string; provider?: string; secret?: string;
  };
  if (!name?.trim() || !provider?.trim() || !secret?.trim()) {
    return NextResponse.json({ error: 'Name, provider, and secret are required.' }, { status: 400 });
  }
  const maskedHint = secret.length > 8 ? `${secret.slice(0, 4)}••••${secret.slice(-4)}` : '••••';
  const encryptedValue = await encrypt(secret.trim());
  const { data, error } = await supabase
    .from('credentials')
    .insert({
      user_id: user.id,
      name: name.trim(),
      provider: provider.trim(),
      encrypted_value: encryptedValue,
      masked_hint: maskedHint,
    })
    .select('id, name, provider, masked_hint, created_at')
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  await supabase.from('credentials').delete().eq('id', id).eq('user_id', user.id);
  return NextResponse.json({ ok: true });
}
