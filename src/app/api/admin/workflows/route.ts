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
import { fsGetDoc, fsSetDoc } from '@/lib/firebase/firestore-rest';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const [wfRaw, profilesRaw] = await Promise.all([
    safeQueryCollection('workflows', { limit: 500 }),
    safeQueryCollection('profiles', { limit: 500 }),
  ]);
  const emailMap = new Map<string, string>();
  for (const p of profilesRaw.filter(isRealDoc)) {
    emailMap.set(String(p.id || ''), String(p.email || ''));
  }

  const workflows = sortByDateDesc(wfRaw.filter(isRealDoc)).map((w) => ({
    ...w,
    owner_email: emailMap.get(String(w.user_id || '')) || String(w.user_id || ''),
    steps_count: Array.isArray(w.steps) ? w.steps.length : 0,
  }));

  return NextResponse.json({ items: workflows, workflows });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const body = asRecord(await req.json().catch(() => ({})));
  const id = String(body.id || '').trim();
  if (!id) return NextResponse.json({ error: 'Workflow ID required' }, { status: 400 });

  const existing = await fsGetDoc<Record<string, unknown>>(`workflows/${id}`).catch(() => null);
  if (!existing) return NextResponse.json({ error: 'Workflow not found' }, { status: 404 });

  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (typeof body.is_active === 'boolean') patch.is_active = body.is_active;
  if (body.clear_pause_reason === true || body.is_active === true) patch.paused_reason = null;
  if (typeof body.paused_reason === 'string') patch.paused_reason = body.paused_reason;

  const updated = { ...existing, ...patch };
  await fsSetDoc(`workflows/${id}`, updated);
  const actor = asRecord(auth.user.profile);
  await writeAuditEntry(String(actor.email || ''), auth.user.userId, 'workflow.updated', `workflows/${id}`, null, patch);
  return NextResponse.json({ ok: true, item: updated });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const url = new URL(req.url);
  const body = asRecord(await req.json().catch(() => ({})));
  const id = (url.searchParams.get('id') || String(body.id || '')).trim();
  if (!id) return NextResponse.json({ error: 'Workflow ID required' }, { status: 400 });

  const mode = await deleteAdminDoc('workflows', id);
  const actor = asRecord(auth.user.profile);
  await writeAuditEntry(String(actor.email || ''), auth.user.userId, 'workflow.deleted', `workflows/${id}`, { id }, null);
  return NextResponse.json({ ok: true, mode, id });
}
