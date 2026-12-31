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

function pickCollection(kind?: string): string {
  return kind === 'template' ? 'admin_notif_templates' : 'admin_broadcasts';
}

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const [bRes, tRes] = await Promise.all([
    listRealDocs('admin_broadcasts', { limit: 200, autoInit: true }),
    listRealDocs('admin_notif_templates', { limit: 200, autoInit: true }),
  ]);
  return NextResponse.json({
    broadcasts: sortByDateDesc(bRes.docs),
    templates: sortByDateDesc(tRes.docs),
    collectionStatus: [bRes.collectionStatus, tRes.collectionStatus],
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const body = asRecord(await req.json().catch(() => ({})));
  const kind = String(body.kind || 'broadcast');
  const col = pickCollection(kind);
  const rest: Record<string, unknown> = { ...body };
  delete rest.kind;
  const id = typeof rest.id === 'string' && rest.id.trim() ? rest.id.trim() : makeId(kind === 'template' ? 'ntpl' : 'brd');
  const created = await writeAdminDoc(col, id, rest, { mergeExisting: false });
  const actor = asRecord(auth.user.profile);
  await writeAuditEntry(String(actor.email || ''), auth.user.userId, `${kind}.created`, `${col}/${id}`, null, created);
  return NextResponse.json({ ok: true, item: created, kind });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const body = asRecord(await req.json().catch(() => ({})));
  const kind = String(body.kind || 'broadcast');
  const col = pickCollection(kind);
  const id = String(body.id || '').trim();
  if (!id) return NextResponse.json({ error: 'id is required' }, { status: 400 });
  const rest: Record<string, unknown> = { ...body };
  delete rest.kind;
  const updated = await writeAdminDoc(col, id, rest, { mergeExisting: true });
  const actor = asRecord(auth.user.profile);
  await writeAuditEntry(String(actor.email || ''), auth.user.userId, `${kind}.updated`, `${col}/${id}`, null, updated);
  return NextResponse.json({ ok: true, item: updated, kind });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const url = new URL(req.url);
  const body = asRecord(await req.json().catch(() => ({})));
  const kind = url.searchParams.get('kind') || String(body.kind || 'broadcast');
  const col = pickCollection(kind);
  const id = (url.searchParams.get('id') || String(body.id || '')).trim();
  if (!id) return NextResponse.json({ error: 'id is required' }, { status: 400 });

  await deleteAdminDoc(col, id);
  const actor = asRecord(auth.user.profile);
  await writeAuditEntry(String(actor.email || ''), auth.user.userId, `${kind}.deleted`, `${col}/${id}`, { id }, null);
  return NextResponse.json({ ok: true, id, kind });
}
