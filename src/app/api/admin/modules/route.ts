import { NextResponse, type NextRequest } from 'next/server';
import {
  asRecord,
  deleteAdminDoc,
  isRealDoc,
  requireAdminApi,
  safeQueryCollection,
  writeAdminDoc,
  writeAuditEntry,
} from '@/lib/admin-firestore';

export const dynamic = 'force-dynamic';

function normalizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function buildModulePayload(body: Record<string, unknown>, existing?: Record<string, unknown>) {
  const slug = normalizeSlug(String(body.slug || body.id || existing?.slug || body.name || ''));
  const configSchema = Array.isArray(body.config_schema)
    ? body.config_schema
    : Array.isArray(existing?.config_schema)
      ? existing?.config_schema
      : [];
  const outputFields = Array.isArray(body.output_fields)
    ? body.output_fields
    : Array.isArray(existing?.output_fields)
      ? existing?.output_fields
      : [];

  return {
    id: slug,
    slug,
    name: String(body.name ?? existing?.name ?? slug).trim(),
    description: String(body.description ?? existing?.description ?? '').trim(),
    category: String(body.category ?? existing?.category ?? 'utility').trim().toLowerCase(),
    icon: String(body.icon ?? existing?.icon ?? 'Zap').trim(),
    color: String(body.color ?? existing?.color ?? '#6366f1').trim(),
    version: String(body.version ?? existing?.version ?? '1.0.0').trim(),
    status: String(body.status ?? existing?.status ?? (body.is_active === false ? 'Disabled' : 'Active')),
    http_method: String(body.http_method ?? existing?.http_method ?? 'POST').toUpperCase(),
    endpoint_template: body.endpoint_template !== undefined ? (body.endpoint_template ? String(body.endpoint_template) : null) : (existing?.endpoint_template ?? null),
    headers_template: body.headers_template ?? existing?.headers_template ?? null,
    body_template: body.body_template !== undefined ? (body.body_template ? String(body.body_template) : null) : (existing?.body_template ?? null),
    config_schema: configSchema,
    output_fields: outputFields,
    rate_limit_per_min: Number(body.rate_limit_per_min ?? existing?.rate_limit_per_min ?? 60) || 60,
    docs_url: String(body.docs_url ?? existing?.docs_url ?? '').trim(),
    common_error_hint: String(body.common_error_hint ?? existing?.common_error_hint ?? '').trim(),
    is_active: body.is_active !== undefined ? Boolean(body.is_active) : String(body.status ?? existing?.status ?? 'Active') !== 'Disabled',
    is_system: Boolean(body.is_system ?? existing?.is_system ?? false),
    sort_order: Number(body.sort_order ?? existing?.sort_order ?? 100) || 100,
  };
}

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const raw = await safeQueryCollection('modules', { limit: 500 });
  const modules = raw
    .filter(isRealDoc)
    .sort((a, b) => (Number(a.sort_order ?? 100) || 100) - (Number(b.sort_order ?? 100) || 100));
  return NextResponse.json({ modules, items: modules });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const body = asRecord(await req.json().catch(() => ({})));
  const payload = buildModulePayload(body);
  if (!payload.slug) return NextResponse.json({ error: 'Module slug or name is required' }, { status: 400 });

  const created = await writeAdminDoc('modules', payload.slug, {
    ...payload,
    created_by: auth.user.userId,
  }, { mergeExisting: false });
  const actor = asRecord(auth.user.profile);
  await writeAuditEntry(String(actor.email || ''), auth.user.userId, 'module.created', `modules/${payload.slug}`, null, created);
  return NextResponse.json({ ok: true, module: created });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const body = asRecord(await req.json().catch(() => ({})));
  const slug = normalizeSlug(String(body.slug || body.id || ''));
  if (!slug) return NextResponse.json({ error: 'Module slug required' }, { status: 400 });

  const raw = await safeQueryCollection('modules', { limit: 500 });
  const existing = raw.find((m) => String(m.slug || m.id || '') === slug);
  const payload = buildModulePayload(body, existing);
  const updated = await writeAdminDoc('modules', slug, payload, { mergeExisting: true });
  const actor = asRecord(auth.user.profile);
  await writeAuditEntry(String(actor.email || ''), auth.user.userId, 'module.updated', `modules/${slug}`, null, payload);
  return NextResponse.json({ ok: true, module: updated });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const url = new URL(req.url);
  const body = asRecord(await req.json().catch(() => ({})));
  const slug = normalizeSlug(url.searchParams.get('slug') || url.searchParams.get('id') || String(body.slug || body.id || ''));
  if (!slug) return NextResponse.json({ error: 'Module slug required' }, { status: 400 });

  const mode = await deleteAdminDoc('modules', slug);
  const actor = asRecord(auth.user.profile);
  await writeAuditEntry(String(actor.email || ''), auth.user.userId, 'module.deleted', `modules/${slug}`, { slug }, null);
  return NextResponse.json({ ok: true, mode, slug });
}
