import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { maskSecretString, maskSensitiveData } from '@/lib/admin-mask';
import { fsBatchCommit, fsQuery } from '@/lib/firebase/firestore-rest';
import type { ExecutionLog } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const status = req.nextUrl.searchParams.get('status') || 'all';
  const rows = await fsQuery<ExecutionLog>('execution_logs', {
    ...(status !== 'all' ? { where: [{ field: 'status', op: 'EQUAL', value: status }] } : {}),
    orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
    limit: 250,
  });

  const masked = rows.map((row) => ({
    ...row,
    error_message: row.error_message ? maskSecretString(row.error_message) : null,
    metadata: row.metadata ? maskSensitiveData(row.metadata) : undefined,
  }));

  return NextResponse.json(masked);
}

export async function DELETE(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const days = Number(req.nextUrl.searchParams.get('days') ?? '30');
  const cutoffMs = days > 0 ? Date.now() - days * 86400 * 1000 : Date.now() + 86400 * 1000;
  const rows = await fsQuery<ExecutionLog>('execution_logs', { limit: 400 });
  const toDelete = rows.filter((r) => {
    const ts = r.created_at ? new Date(r.created_at).getTime() : 0;
    return days === 0 || (ts > 0 && ts < cutoffMs);
  });

  await fsBatchCommit(toDelete.map((r) => ({ type: 'delete' as const, path: `execution_logs/${r.id}` })));
  return NextResponse.json({ ok: true, deleted: toDelete.length });
}
