import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { fsDeleteDoc, fsGetDoc, fsQuery, fsUpdateDoc } from '@/lib/firebase/firestore-rest';
import type { Profile, Workflow } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const [wfs, profiles] = await Promise.all([
    fsQuery<Workflow>('workflows', { orderBy: [{ field: 'created_at', direction: 'DESCENDING' }], limit: 200 }),
    fsQuery<Profile>('profiles', { select: ['email', 'full_name'], limit: 200 }),
  ]);
  const emailMap = new Map(profiles.map((p) => [p.id, p.email]));
  return NextResponse.json(
    wfs.map((w) => ({
      id: w.id, name: w.name, user_id: w.user_id, owner_email: emailMap.get(w.user_id) || w.user_id.slice(0, 8),
      is_active: w.is_active, paused_reason: w.paused_reason ?? null,
      steps_count: w.steps?.length || 0, success_runs: w.success_runs || 0, failed_runs: w.failed_runs || 0,
      last_run_at: w.last_run_at ?? null, created_at: w.created_at,
    }))
  );
}

export async function PATCH(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const { id, is_active } = (await req.json()) as { id?: string; is_active?: boolean };
  if (!id || typeof is_active !== 'boolean') return NextResponse.json({ error: 'id and is_active required' }, { status: 400 });
  const ex = await fsGetDoc(`workflows/${id}`);
  if (!ex) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  await fsUpdateDoc(`workflows/${id}`, { is_active, paused_reason: is_active ? null : 'Paused by Admin', updated_at: new Date().toISOString() });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });
  await Promise.all([fsDeleteDoc(`workflows/${id}`), fsDeleteDoc(`workflow_test_listeners/${id}`)]);
  return NextResponse.json({ ok: true });
}
