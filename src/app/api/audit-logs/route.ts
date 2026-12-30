import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { fsBatchCommit, fsCreateDoc, fsQuery } from '@/lib/firebase/firestore-rest';

export const dynamic = 'force-dynamic';

export interface AuditLogRow {
  id: string;
  user_id: string;
  actor: string;
  action: string;
  target: string;
  details: string;
  created_at: string;
}

export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const rows = await fsQuery<AuditLogRow>('user_audit_logs', {
    where: [{ field: 'user_id', op: 'EQUAL', value: user.userId }],
    orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
    limit: 200,
  }).catch(() => [] as AuditLogRow[]);

  return NextResponse.json(rows);
}

export async function POST(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as Partial<AuditLogRow>;
  const action = String(body.action || '').trim();
  const target = String(body.target || '').trim();

  if (!action || !target) {
    return NextResponse.json({ error: 'action and target are required.' }, { status: 400 });
  }

  const created = await fsCreateDoc<AuditLogRow>('user_audit_logs', {
    user_id: user.userId,
    actor: String(body.actor || user.profile.full_name || user.email).slice(0, 100),
    action: action.slice(0, 80),
    target: target.slice(0, 140),
    details: String(body.details || '').slice(0, 500),
    created_at: new Date().toISOString(),
  });

  return NextResponse.json(created, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const daysParam = req.nextUrl.searchParams.get('days');
  const days = daysParam !== null ? Number(daysParam) : 30;
  const cutoffMs = days > 0 ? Date.now() - days * 86400 * 1000 : Date.now() + 86400 * 1000;

  const rows = await fsQuery<AuditLogRow>('user_audit_logs', {
    where: [{ field: 'user_id', op: 'EQUAL', value: user.userId }],
    limit: 400,
  }).catch(() => [] as AuditLogRow[]);

  const toDelete = rows.filter((r) => {
    const ts = r.created_at ? new Date(r.created_at).getTime() : 0;
    return days === 0 || (ts > 0 && ts < cutoffMs);
  });

  if (toDelete.length > 0) {
    await fsBatchCommit(
      toDelete.map((r) => ({ type: 'delete' as const, path: `user_audit_logs/${r.id}` }))
    );
  }

  return NextResponse.json({ ok: true, deleted: toDelete.length });
}
