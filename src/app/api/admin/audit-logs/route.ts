import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { maskSensitiveData } from '@/lib/admin-mask';
import { fsCreateDoc, fsQuery } from '@/lib/firebase/firestore-rest';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const rows = await fsQuery<Record<string, unknown>>('admin_audit_logs', {
    orderBy: [{ field: 'timestamp', direction: 'DESCENDING' }],
    limit: 200,
  }).catch(() => [] as Record<string, unknown>[]);

  return NextResponse.json(rows.map((r) => maskSensitiveData(r)));
}

export async function POST(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = (await req.json().catch(() => ({}))) as {
    action_type?: string;
    target_resource?: string;
    admin_role?: string;
    before?: Record<string, unknown> | null;
    after?: Record<string, unknown> | null;
  };

  if (!body.action_type || !body.target_resource) {
    return NextResponse.json({ error: 'action_type and target_resource required' }, { status: 400 });
  }

  const created = await fsCreateDoc('admin_audit_logs', {
    timestamp: new Date().toISOString(),
    admin_user: user.email,
    admin_role: body.admin_role || 'super_admin',
    action_type: String(body.action_type).slice(0, 80),
    target_resource: String(body.target_resource).slice(0, 140),
    before: body.before ? maskSensitiveData(body.before) : null,
    after: body.after ? maskSensitiveData(body.after) : null,
    ip_address: req.headers.get('cf-connecting-ip') || 'server',
  });

  return NextResponse.json(created, { status: 201 });
}
