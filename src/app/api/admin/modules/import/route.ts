import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { fsGetDoc, fsSetDoc } from '@/lib/firebase/firestore-rest';
import type { FieldType, ModuleCategory, ModuleDefinition, ModuleFieldSchema } from '@/lib/types';

export const dynamic = 'force-dynamic';

const VALID_CATEGORIES = new Set<ModuleCategory>([
  'trigger',
  'http',
  'flow',
  'telegram',
  'social',
  'email',
  'ai',
  'utility',
]);

const VALID_FIELD_TYPES = new Set<FieldType>([
  'text',
  'textarea',
  'number',
  'password_encrypted',
  'url',
  'select',
  'multi_select',
  'toggle',
  'variable_mapper',
  'key_value',
  'json',
]);

const VALID_METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);

function sanitizeSlug(raw: unknown, fallbackName: string): string {
  const base = String(raw || fallbackName || '')
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return base;
}

function normalizeSchema(rawSchema: unknown): ModuleFieldSchema[] {
  if (!Array.isArray(rawSchema)) return [];
  const out: ModuleFieldSchema[] = [];
  for (const item of rawSchema) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const key = sanitizeSlug(obj.key, String(obj.label || ''));
    if (!key) continue;
    const rawType = String(obj.type || 'text') as FieldType;
    const type: FieldType = VALID_FIELD_TYPES.has(rawType) ? rawType : 'text';
    out.push({
      key,
      label: String(obj.label || key),
      type,
      required: Boolean(obj.required),
      placeholder: obj.placeholder ? String(obj.placeholder) : undefined,
      description: obj.description ? String(obj.description) : undefined,
      default_value:
        obj.default_value !== undefined
          ? String(obj.default_value)
          : obj.value !== undefined
            ? String(obj.value)
            : undefined,
      options: Array.isArray(obj.options) ? (obj.options as ModuleFieldSchema['options']) : undefined,
    });
  }
  return out;
}

export async function POST(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden: Admin only' }, { status: 403 });
  }

  let body: { json?: unknown; overwrite?: boolean } = {};
  try {
    body = (await req.json()) as { json?: unknown; overwrite?: boolean };
  } catch {
    return NextResponse.json({ error: 'Invalid request JSON.' }, { status: 400 });
  }

  let parsedInput: unknown = body.json;
  if (typeof parsedInput === 'string') {
    try {
      parsedInput = JSON.parse(parsedInput);
    } catch {
      return NextResponse.json({ error: 'Module JSON syntax is invalid.' }, { status: 400 });
    }
  }

  const list = Array.isArray(parsedInput)
    ? parsedInput
    : parsedInput && typeof parsedInput === 'object'
      ? [parsedInput]
      : [];

  if (list.length === 0) {
    return NextResponse.json({ error: 'Provide a module JSON object or non-empty array.' }, { status: 400 });
  }

  const created: string[] = [];
  const updated: string[] = [];
  const errors: string[] = [];
  const now = new Date().toISOString();

  for (let i = 0; i < list.length; i++) {
    const raw = list[i];
    if (!raw || typeof raw !== 'object') {
      errors.push(`Item ${i + 1}: must be an object.`);
      continue;
    }
    const obj = raw as Record<string, unknown>;
    const name = String(obj.name || '').trim();
    const slug = sanitizeSlug(obj.slug, name);
    if (!name || !slug) {
      errors.push(`Item ${i + 1}: missing valid "name" or "slug".`);
      continue;
    }

    const existing = await fsGetDoc<ModuleDefinition>(`module_definitions/${slug}`);
    if (existing && !body.overwrite) {
      errors.push(`"${slug}": already exists (enable Overwrite to update).`);
      continue;
    }

    const rawCat = String(obj.category || 'utility').toLowerCase() as ModuleCategory;
    const category: ModuleCategory = VALID_CATEGORIES.has(rawCat) ? rawCat : 'utility';
    const rawMethod = String(obj.http_method || 'POST').toUpperCase();
    const httpMethod = (VALID_METHODS.has(rawMethod) ? rawMethod : 'POST') as ModuleDefinition['http_method'];

    const docData: Omit<ModuleDefinition, 'id'> = {
      slug,
      name,
      description: String(obj.description || '').trim(),
      category,
      icon: String(obj.icon || 'Blocks'),
      color: String(obj.color || '#6366f1'),
      endpoint_template: obj.endpoint_template ? String(obj.endpoint_template).trim() : null,
      http_method: httpMethod,
      headers_template:
        obj.headers_template && typeof obj.headers_template === 'object'
          ? (obj.headers_template as Record<string, string>)
          : null,
      body_template: obj.body_template ? String(obj.body_template) : null,
      config_schema: normalizeSchema(obj.config_schema ?? obj.fields),
      output_fields: Array.isArray(obj.output_fields)
        ? (obj.output_fields as ModuleDefinition['output_fields'])
        : [],
      is_active: obj.is_active !== false,
      is_system: existing?.is_system ?? false,
      sort_order: Number(obj.sort_order ?? 100),
      created_by: user.userId,
      created_at: existing?.created_at || now,
      updated_at: now,
    };

    await fsSetDoc(`module_definitions/${slug}`, docData);
    if (existing) updated.push(slug);
    else created.push(slug);
  }

  return NextResponse.json({
    ok: created.length > 0 || updated.length > 0,
    created,
    updated,
    errors,
  });
}
