import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { fsQuery, fsSetDoc } from '@/lib/firebase/firestore-rest';
import type { ModuleDefinition } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile?.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const modules = await fsQuery<ModuleDefinition>('modules', { limit: 500 }).catch(() => [] as ModuleDefinition[]);
  return NextResponse.json({ modules: Array.isArray(modules) ? modules : [] });
}

export async function PATCH(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile?.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const slug = typeof body.slug === 'string' ? body.slug.trim() : '';
  if (!slug) return NextResponse.json({ error: 'Module slug required' }, { status: 400 });

  await fsSetDoc(`modules/${slug}`, {
    ...body,
    slug,
    updated_at: new Date().toISOString(),
  });
  return NextResponse.json({ ok: true });
}
