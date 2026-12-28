import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { fsDeleteDoc, fsGetDoc, fsUpdateDoc } from '@/lib/firebase/firestore-rest';
import type { ModuleDefinition } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden: Admin only' }, { status: 403 });
  }

  const { id } = await context.params;
  const existing = await fsGetDoc(`module_definitions/${id}`);
  if (!existing) return NextResponse.json({ error: 'Module not found' }, { status: 404 });

  const body = await req.json();
  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  const fields = [
    'name',
    'description',
    'category',
    'icon',
    'color',
    'endpoint_template',
    'http_method',
    'headers_template',
    'body_template',
    'config_schema',
    'output_fields',
    'is_active',
    'sort_order',
  ];
  for (const key of fields) {
    if (key in body) updates[key] = body[key];
  }

  const updated = await fsUpdateDoc<ModuleDefinition>(`module_definitions/${id}`, updates);
  return NextResponse.json(updated);
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden: Admin only' }, { status: 403 });
  }

  const { id } = await context.params;
  await fsDeleteDoc(`module_definitions/${id}`);
  return NextResponse.json({ ok: true });
}
