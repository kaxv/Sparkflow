import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { fsCreateDoc, fsDeleteDoc, fsGetDoc, fsUpdateDoc } from '@/lib/firebase/firestore-rest';
import type { Profile } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function PATCH(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = await req.json();
  const {
    userId, role, max_workflows, is_blocked,
    account_status, email_verified, force_logout, bonus_ops, admin_notes,
  } = body as {
    userId?: string;
    role?: string;
    max_workflows?: string | number | null;
    is_blocked?: boolean;
    account_status?: 'active' | 'suspended' | 'banned' | 'pending';
    email_verified?: boolean;
    force_logout?: boolean;
    bonus_ops?: number;
    admin_notes?: string;
  };

  if (!userId) return NextResponse.json({ error: 'userId required' }, { status: 400 });

  const existing = await fsGetDoc<Profile>(`profiles/${userId}`);
  if (!existing) return NextResponse.json({ error: 'User not found' }, { status: 404 });

  const patch: Record<string, unknown> = {};
  if (role === 'admin' || role === 'user') patch.role = role;
  if (max_workflows !== undefined) {
    patch.max_workflows = max_workflows === '' || max_workflows === null ? null : Math.max(1, Number(max_workflows));
  }
  if (typeof is_blocked === 'boolean') {
    if (userId === user.userId && is_blocked) {
      return NextResponse.json({ error: 'Cannot block your own admin account.' }, { status: 400 });
    }
    patch.is_blocked = is_blocked;
    patch.account_status = is_blocked ? 'suspended' : 'active';
  }
  if (account_status && ['active', 'suspended', 'banned', 'pending'].includes(account_status)) {
    if (userId === user.userId && (account_status === 'suspended' || account_status === 'banned')) {
      return NextResponse.json({ error: 'Cannot suspend or ban your own admin account.' }, { status: 400 });
    }
    patch.account_status = account_status;
    patch.is_blocked = account_status === 'suspended' || account_status === 'banned';
  }
  if (typeof email_verified === 'boolean') patch.email_verified = email_verified;
  if (force_logout) patch.force_logout_at = new Date().toISOString();
  if (typeof bonus_ops === 'number' && Number.isFinite(bonus_ops) && bonus_ops !== 0) {
    patch.bonus_operations = Math.max(0, Number(existing.bonus_operations || 0) + Math.round(bonus_ops));
  }
  if (typeof admin_notes === 'string') patch.admin_notes = admin_notes.slice(0, 2000);

  const updated = await fsUpdateDoc<Profile>(`profiles/${userId}`, patch);

  await fsCreateDoc('admin_audit_logs', {
    timestamp: new Date().toISOString(),
    admin_user: user.email,
    admin_role: 'super_admin',
    action_type: force_logout ? 'user.force_logout' : bonus_ops ? 'user.bonus_ops' : 'user.updated',
    target_resource: `user:${existing.email}`,
    before: { role: existing.role, is_blocked: existing.is_blocked, max_workflows: existing.max_workflows, account_status: existing.account_status || 'active' },
    after: patch,
    ip_address: req.headers.get('cf-connecting-ip') || 'server',
  }).catch(() => {});

  return NextResponse.json(updated);
}

export async function DELETE(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const userId = req.nextUrl.searchParams.get('id');
  if (!userId) return NextResponse.json({ error: 'Missing id' }, { status: 400 });
  if (userId === user.userId) return NextResponse.json({ error: 'Cannot delete your own admin account.' }, { status: 400 });

  await fsDeleteDoc(`profiles/${userId}`);
  await fsCreateDoc('admin_audit_logs', {
    timestamp: new Date().toISOString(),
    admin_user: user.email,
    admin_role: 'super_admin',
    action_type: 'user.deleted',
    target_resource: `uid:${userId}`,
    before: null,
    after: { deleted: true },
    ip_address: req.headers.get('cf-connecting-ip') || 'server',
  }).catch(() => {});

  return NextResponse.json({ ok: true });
}
