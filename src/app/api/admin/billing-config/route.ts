import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { getSystemSettings } from '@/lib/firebase/bootstrap';
import { fsSetDoc } from '@/lib/firebase/firestore-rest';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const sys = await getSystemSettings();
  return NextResponse.json({
    razorpay_enabled: Boolean(sys.razorpay_enabled),
    razorpay_mode: sys.razorpay_mode === 'live' ? 'live' : 'test',
    razorpay_key_id: sys.razorpay_key_id || '',
    razorpay_key_secret: sys.razorpay_key_secret || '',
    razorpay_webhook_secret: sys.razorpay_webhook_secret || '',
    credit_pack_ops: Number(sys.credit_pack_ops ?? 10000),
    credit_pack_price_inr: Number(sys.credit_pack_price_inr ?? 399),
  });
}

export async function PATCH(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = (await req.json().catch(() => ({}))) as {
    razorpay_enabled?: boolean;
    razorpay_mode?: 'test' | 'live';
    razorpay_key_id?: string;
    razorpay_key_secret?: string;
    razorpay_webhook_secret?: string;
    credit_pack_ops?: number;
    credit_pack_price_inr?: number;
  };

  const existing = await getSystemSettings();
  const updated = {
    ...existing,
    razorpay_enabled: Boolean(body.razorpay_enabled),
    razorpay_mode: body.razorpay_mode === 'live' ? 'live' : 'test',
    razorpay_key_id: String(body.razorpay_key_id ?? existing.razorpay_key_id ?? '').trim(),
    razorpay_key_secret: String(body.razorpay_key_secret ?? existing.razorpay_key_secret ?? '').trim(),
    razorpay_webhook_secret: String(body.razorpay_webhook_secret ?? existing.razorpay_webhook_secret ?? '').trim(),
    credit_pack_ops: Math.max(100, Math.round(Number(body.credit_pack_ops ?? existing.credit_pack_ops ?? 10000))),
    credit_pack_price_inr: Math.max(1, Math.round(Number(body.credit_pack_price_inr ?? existing.credit_pack_price_inr ?? 399))),
    updated_at: new Date().toISOString(),
  };

  await fsSetDoc('system_settings/global', updated as Record<string, unknown>);
  return NextResponse.json({ ok: true });
}
