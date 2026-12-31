import { NextResponse, type NextRequest } from 'next/server';
import {
  asRecord,
  deleteAdminDoc,
  listRealDocs,
  makeId,
  requireAdminApi,
  sortByDateDesc,
  writeAdminDoc,
  writeAuditEntry,
} from '@/lib/admin-firestore';

export const dynamic = 'force-dynamic';

const COLLECTION = 'admin_feature_flags';

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { docs, collectionStatus } = await listRealDocs(COLLECTION, { limit: 500, autoInit: true });
  const sorted = sortByDateDesc(docs);
  return NextResponse.json({
    items: sorted,
    collection: COLLECTION,
    section: 'Feature Flags',
    collectionStatus,
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const body = asRecord(await req.json().catch(() => ({})));
  if (!String(body.key ?? '').trim()) return NextResponse.json({ error: 'key is required' }, { status: 400 });
  const rawId = typeof body.id === 'string' && body.id.trim() ? body.id.trim().replace(/[^a-zA-Z0-9_-]/g, '_') : makeId('flg');
  const created = await writeAdminDoc(COLLECTION, rawId, body, { mergeExisting: false });
  const actor = asRecord(auth.user.profile);
  await writeAuditEntry(String(actor.email || ''), auth.user.userId, 'feature_flag.created', `${COLLECTION}/${rawId}`, null, created);
  return NextResponse.json({ ok: true, item: created, id: rawId });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const body = asRecord(await req.json().catch(() => ({})));
  const id = typeof body.id === 'string' ? body.id.trim() : '';
  if (!id) return NextResponse.json({ error: 'id is required' }, { status: 400 });

  const updated = await writeAdminDoc(COLLECTION, id, body, { mergeExisting: true });
  const actor = asRecord(auth.user.profile);
  await writeAuditEntry(String(actor.email || ''), auth.user.userId, 'feature_flag.updated', `${COLLECTION}/${id}`, null, updated);
  return NextResponse.json({ ok: true, item: updated });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const url = new URL(req.url);
  const body = asRecord(await req.json().catch(() => ({})));
  const id = (url.searchParams.get('id') || (typeof body.id === 'string' ? body.id : '')).trim();
  if (!id) return NextResponse.json({ error: 'id is required' }, { status: 400 });

  const mode = await deleteAdminDoc(COLLECTION, id);
  const actor = asRecord(auth.user.profile);
  await writeAuditEntry(String(actor.email || ''), auth.user.userId, 'feature_flag.deleted', `${COLLECTION}/${id}`, { id }, null);
  return NextResponse.json({ ok: true, mode, id });
}
