import { NextResponse, type NextRequest } from 'next/server';
import {
  asRecord,
  listRealDocs,
  requireAdminApi,
  sortByDateDesc,
  writeAuditEntry,
} from '@/lib/admin-firestore';
import { maskSensitiveData } from '@/lib/admin-mask';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { docs, collectionStatus } = await listRealDocs('audit_logs', {
    orderByField: 'created_at',
    limit: 300,
    autoInit: true,
  });
  const logs = sortByDateDesc(docs).map((l) => maskSensitiveData(l));
  return NextResponse.json({ logs, items: logs, collectionStatus });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const body = asRecord(await req.json().catch(() => ({})));
  const actor = asRecord(auth.user.profile);
  const action = String(body.action_type || body.action || 'admin.action');
  const target = String(body.target_resource || body.target || '');
  const role = String(body.admin_role || 'super_admin');

  await writeAuditEntry(
    String(actor.email || ''),
    auth.user.userId,
    action,
    target,
    body.before ? maskSensitiveData(body.before) : null,
    body.after ? maskSensitiveData(body.after) : null,
    role
  );
  return NextResponse.json({ ok: true });
}
