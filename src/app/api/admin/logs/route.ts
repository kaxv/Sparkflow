import { NextResponse, type NextRequest } from 'next/server';
import {
  asRecord,
  deleteAdminDoc,
  isRealDoc,
  requireAdminApi,
  safeQueryCollection,
  sortByDateDesc,
  writeAuditEntry,
} from '@/lib/admin-firestore';
import { maskSensitiveData } from '@/lib/admin-mask';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const url = new URL(req.url);
  const statusFilter = (url.searchParams.get('status') || '').toLowerCase();
  const limit = Math.min(Math.max(Number(url.searchParams.get('limit') || 200), 10), 500);

  const raw = await safeQueryCollection('execution_logs', { orderByField: 'created_at', limit });
  let logs = sortByDateDesc(raw.filter(isRealDoc));

  if (statusFilter && statusFilter !== 'all') {
    logs = logs.filter((l) => String(l.status || '').toLowerCase() === statusFilter);
  }

  const maskedLogs = logs.map((l) => maskSensitiveData(l));
  return NextResponse.json({ items: maskedLogs, logs: maskedLogs });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const url = new URL(req.url);
  const body = asRecord(await req.json().catch(() => ({})));
  const id = (url.searchParams.get('id') || String(body.id || '')).trim();
  if (!id) return NextResponse.json({ error: 'Log ID is required' }, { status: 400 });

  const mode = await deleteAdminDoc('execution_logs', id);
  const actor = asRecord(auth.user.profile);
  await writeAuditEntry(String(actor.email || ''), auth.user.userId, 'execution_log.deleted', `execution_logs/${id}`, { id }, null);
  return NextResponse.json({ ok: true, mode, id });
}
