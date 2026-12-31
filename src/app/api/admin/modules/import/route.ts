import { NextResponse, type NextRequest } from 'next/server';
import {
  asRecord,
  requireAdminApi,
  writeAdminDoc,
  writeAuditEntry,
} from '@/lib/admin-firestore';

export const dynamic = 'force-dynamic';

function normalizeSlug(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });

  const items = Array.isArray(body)
    ? body
    : Array.isArray(asRecord(body).modules)
      ? (asRecord(body).modules as unknown[])
      : [body];

  const imported: string[] = [];
  const errors: string[] = [];

  for (let i = 0; i < items.length; i++) {
    const rec = asRecord(items[i]);
    const slug = normalizeSlug(String(rec.slug || rec.id || rec.name || ''));
    if (!slug) {
      errors.push(`Item #${i + 1}: missing slug/name`);
      continue;
    }
    const payload = {
      id: slug,
      slug,
      name: String(rec.name || slug).trim(),
      description: String(rec.description || '').trim(),
      category: String(rec.category || 'utility').trim().toLowerCase(),
      icon: String(rec.icon || 'Zap').trim(),
      color: String(rec.color || '#6366f1').trim(),
      version: String(rec.version || '1.0.0').trim(),
      status: String(rec.status || 'Active'),
      http_method: String(rec.http_method || 'POST').toUpperCase(),
      endpoint_template: rec.endpoint_template ? String(rec.endpoint_template) : null,
      headers_template: rec.headers_template ?? null,
      body_template: rec.body_template ? String(rec.body_template) : null,
      config_schema: Array.isArray(rec.config_schema) ? rec.config_schema : [],
      output_fields: Array.isArray(rec.output_fields) ? rec.output_fields : [],
      rate_limit_per_min: Number(rec.rate_limit_per_min ?? 60) || 60,
      docs_url: String(rec.docs_url || '').trim(),
      is_active: rec.is_active !== false,
      is_system: false,
      sort_order: Number(rec.sort_order ?? 100) || 100,
      created_by: auth.user.userId,
    };
    await writeAdminDoc('modules', slug, payload, { mergeExisting: true });
    imported.push(slug);
  }

  const actor = asRecord(auth.user.profile);
  await writeAuditEntry(String(actor.email || ''), auth.user.userId, 'modules.imported', 'modules', null, { imported, errors });
  return NextResponse.json({ ok: imported.length > 0, importedCount: imported.length, imported, errors });
}
