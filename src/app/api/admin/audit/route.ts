import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { fsQuery, fsSetDoc } from '@/lib/firebase/firestore-rest';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile?.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const logs = await fsQuery<Record<string, unknown>>('audit_logs', {
    orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
    limit: 200,
  }).catch(() => []);
  return NextResponse.json({ logs: Array.isArray(logs) ? logs : [] });
}

export async function POST(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile?.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const id = `aud_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const entry = {
    id,
    actor_id: user.userId,
    actor_email: user.profile?.email || '',
    action: String(body.action || 'admin.action'),
    target: String(body.target || ''),
    before: body.before ?? null,
    after: body.after ?? null,
    created_at: new Date().toISOString(),
  };
  await fsSetDoc(`audit_logs/${id}`, entry);
  return NextResponse.json({ ok: true, entry });
}
