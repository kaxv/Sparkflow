import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { blockIpAddress, listBlockedIps } from '@/lib/ip-security';
import { fsDeleteDoc } from '@/lib/firebase/firestore-rest';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const list = await listBlockedIps();
  return NextResponse.json(list);
}

export async function POST(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = (await req.json().catch(() => ({}))) as { ip?: string; reason?: string; permanent?: boolean };
  const ip = String(body.ip || '').trim();
  if (!ip) return NextResponse.json({ error: 'IP address required' }, { status: 400 });

  await blockIpAddress({
    ip,
    reason: body.reason?.trim() || `Manually blocked by ${user.email}`,
    permanent: Boolean(body.permanent),
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const ip = req.nextUrl.searchParams.get('ip');
  if (!ip) return NextResponse.json({ error: 'Missing ip' }, { status: 400 });

  const key = ip.replace(/[^a-zA-Z0-9._-]/g, '_');
  await fsDeleteDoc(`blocked_ips/${key}`);
  return NextResponse.json({ ok: true });
}
