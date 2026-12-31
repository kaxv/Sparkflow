import { NextResponse, type NextRequest } from 'next/server';
import {
  asRecord,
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

  const [profilesRaw, workflowsRaw, logsRaw] = await Promise.all([
    safeQueryCollection('profiles', { limit: 500 }),
    safeQueryCollection('workflows', { limit: 500 }),
    safeQueryCollection('execution_logs', { orderByField: 'created_at', limit: 300 }),
  ]);

  const profiles = sortByDateDesc(profilesRaw.filter(isRealDoc));
  const workflows = workflowsRaw.filter(isRealDoc);
  const logs = logsRaw.filter(isRealDoc);

  const enriched = profiles.map((p) => {
    const uid = String(p.id || '');
    const userWfs = workflows.filter((w) => String(w.user_id || '') === uid);
    const userFails = logs.filter((l) => String(l.user_id || '') === uid && String(l.status || '') === 'failed').slice(0, 5);
    return {
      ...p,
      plan: String(p.plan || p.plan_slug || 'free'),
      account_status: String(p.account_status || (p.is_blocked ? 'suspended' : 'active')),
      active_scenarios: userWfs.filter((w) => Boolean(w.is_active)).length,
      total_scenarios: userWfs.length,
      recent_failures: userFails.map((f) => ({
        id: String(f.id || ''),
        scenario: String(f.workflow_name || ''),
        error: String(f.error_message || ''),
        time: String(f.created_at || ''),
      })),
    };
  });

  return NextResponse.json({ users: enriched, items: enriched });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const body = asRecord(await req.json().catch(() => ({})));
  const id = String(body.id || '').trim();
  if (!id) return NextResponse.json({ error: 'User ID required' }, { status: 400 });

  const existing = await fsGetDoc<Record<string, unknown>>(`profiles/${id}`).catch(() => null);
  if (!existing) return NextResponse.json({ error: 'User not found' }, { status: 404 });

  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (typeof body.role === 'string' && ['user', 'admin'].includes(body.role)) patch.role = body.role;
  if (typeof body.plan === 'string' && body.plan.trim()) {
    patch.plan = body.plan.trim().toLowerCase();
    patch.plan_slug = body.plan.trim().toLowerCase();
  }
  if (typeof body.account_status === 'string') patch.account_status = body.account_status;
  if (typeof body.is_blocked === 'boolean') patch.is_blocked = body.is_blocked;
  if (typeof body.email_verified === 'boolean') patch.email_verified = body.email_verified;
  if (body.max_workflows !== undefined) {
    patch.max_workflows = body.max_workflows === null || body.max_workflows === '' ? null : Math.max(0, Number(body.max_workflows) || 0);
  }
  if (body.bonus_ops !== undefined) {
    patch.bonus_ops = Math.max(0, Number(body.bonus_ops) || 0);
  }
  if (typeof body.admin_notes === 'string') patch.admin_notes = body.admin_notes;
  if (body.force_logout === true) patch.force_logout_at = new Date().toISOString();

  const updated = { ...existing, ...patch };
  await fsSetDoc(`profiles/${id}`, updated);
  const actor = asRecord(auth.user.profile);
  await writeAuditEntry(String(actor.email || ''), auth.user.userId, 'user.updated', `profiles/${id}`, existing, patch);
  return NextResponse.json({ ok: true, user: updated });
}
