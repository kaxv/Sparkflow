import { NextResponse, type NextRequest } from 'next/server';
import {
  asRecord,
  readConfigDoc,
  requireAdminApi,
  sanitizeForFirestore,
  writeAuditEntry,
} from '@/lib/admin-firestore';
import { SEED_ADMIN_SECURITY } from '@/lib/admin-seed';
import { fsSetDoc } from '@/lib/firebase/firestore-rest';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const config = await readConfigDoc('admin_security', 'config', SEED_ADMIN_SECURITY as unknown as Record<string, unknown>);
  return NextResponse.json({ config });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const body = asRecord(await req.json().catch(() => ({})));
  const existing = await readConfigDoc('admin_security', 'config', SEED_ADMIN_SECURITY as unknown as Record<string, unknown>);
  const updated = sanitizeForFirestore({
    ...existing,
    ...body,
    id: 'config',
    updated_at: new Date().toISOString(),
  }) as Record<string, unknown>;

  await fsSetDoc('admin_security/config', updated);
  const actor = asRecord(auth.user.profile);
  await writeAuditEntry(String(actor.email || ''), auth.user.userId, 'security.updated', 'admin_security/config', null, updated);
  return NextResponse.json({ ok: true, config: updated });
}
