import { NextResponse } from 'next/server';
import {
  ADMIN_COLLECTIONS,
  asRecord,
  ensureAllCollections,
  ensureCollection,
  isRealDoc,
  requireAdminApi,
  safeQueryCollection,
  writeAuditEntry,
} from '@/lib/admin-firestore';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const now = new Date().toISOString();
  const statuses = await Promise.all(
    ADMIN_COLLECTIONS.map(async (spec) => {
      const rows = await safeQueryCollection(spec.name, { limit: 500 });
      const realDocCount = rows.filter(isRealDoc).length;
      return {
        name: spec.name,
        section: spec.section,
        mode: spec.mode,
        exists: rows.length > 0,
        autoCreated: false,
        realDocCount,
        lastCheckedAt: now,
      };
    })
  );

  return NextResponse.json({
    ok: true,
    checkedAt: now,
    total: statuses.length,
    existingCount: statuses.filter((s) => s.exists).length,
    missingCount: statuses.filter((s) => !s.exists).length,
    collections: statuses,
  });
}

export async function POST() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const statuses = await ensureAllCollections();
  const created = statuses.filter((s) => s.autoCreated).map((s) => s.name);
  const actor = asRecord(auth.user.profile);
  await writeAuditEntry(
    String(actor.email || ''),
    auth.user.userId,
    'firestore.init_collections',
    'admin_collections_registry',
    null,
    { created, total: statuses.length }
  );

  return NextResponse.json({
    ok: true,
    checkedAt: new Date().toISOString(),
    created,
    collections: statuses,
  });
}

export async function PATCH(req: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const body = asRecord(await req.json().catch(() => ({})));
  const name = String(body.name || '').trim();
  if (!name) return NextResponse.json({ error: 'Collection name is required' }, { status: 400 });
  const status = await ensureCollection(name);
  return NextResponse.json({ ok: true, status });
}
