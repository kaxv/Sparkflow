import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { ensureSeedData } from '@/lib/firebase/bootstrap';
import { fsGetDoc, fsQuery, fsSetDoc } from '@/lib/firebase/firestore-rest';
import type { ModuleDefinition } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden: Admin only' }, { status: 403 });
  }

  await ensureSeedData();
  const data = await fsQuery<ModuleDefinition>('module_definitions', {
    orderBy: [{ field: 'sort_order', direction: 'ASCENDING' }],
  });
  return NextResponse.json(data);
}

export async function POST(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden: Admin only' }, { status: 403 });
  }

  const body = await req.json();
  const slug = String(body.slug || '')
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_|_$/g, '');

  if (!slug || !body.name?.trim()) {
    return NextResponse.json({ error: 'Module name and valid slug are required.' }, { status: 400 });
  }

  const existing = await fsGetDoc(`module_definitions/${slug}`);
  if (existing) {
    return NextResponse.json({ error: `Module slug "${slug}" already exists.` }, { status: 409 });
  }

  const now = new Date().toISOString();
  const created = await fsSetDoc<ModuleDefinition>(`module_definitions/${slug}`, {
    slug,
    name: body.name.trim(),
    description: String(body.description || '').trim(),
    category: body.category || 'utility',
    icon: body.icon || 'Blocks',
    color: body.color || '#6366f1',
    endpoint_template: body.endpoint_template?.trim() || null,
    http_method: body.http_method || 'POST',
    headers_template: body.headers_template ?? null,
    body_template: body.body_template ?? null,
    config_schema: Array.isArray(body.config_schema) ? body.config_schema : [],
    output_fields: Array.isArray(body.output_fields) ? body.output_fields : [],
    is_active: body.is_active ?? true,
    is_system: false,
    sort_order: Number(body.sort_order ?? 100),
    created_by: user.userId,
    created_at: now,
    updated_at: now,
  });

  return NextResponse.json(created, { status: 201 });
}
