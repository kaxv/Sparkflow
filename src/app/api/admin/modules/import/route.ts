import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { fsBatchCommit, fsQuery, type FsBatchWrite } from '@/lib/firebase/firestore-rest';
import type { FieldType, ModuleCategory, ModuleDefinition, ModuleFieldSchema } from '@/lib/types';

export const dynamic = 'force-dynamic';

const VALID_CATEGORIES = new Set<ModuleCategory>([
  'trigger',
  'http',
  'flow',
  'telegram',
  'social',
  'video',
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

function sanitizeSlug(raw: unknown, fallback: string): string {
  return String(raw || fallback || '')
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function normalizeSchema(rawSchema: unknown): ModuleFieldSchema[] {
  if (!Array.isArray(rawSchema)) return [];
  const out: ModuleFieldSchema[] = [];
  for (const item of rawSchema) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const key = sanitizeSlug(obj.key, String(obj.label || ''));
    if (!key) continue;
    const t = String(obj.type || 'text') as FieldType;
    out.push({
      key,
      label: String(obj.label || key),
      type: VALID_FIELD_TYPES.has(t) ? t : 'text',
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
  if (user.profile.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = (await req.json().catch(() => ({}))) as { json?: unknown; overwrite?: boolean };
  let parsedInput = body.json;
  if (typeof parsedInput === 'string') {
    try {
      parsedInput = JSON.parse(parsedInput);
    } catch {
      return NextResponse.json({ error: 'Invalid JSON syntax.' }, { status: 400 });
    }
  }
  const list = Array.isArray(parsedInput)
    ? parsedInput
    : parsedInput && typeof parsedInput === 'object'
      ? [parsedInput]
      : [];
  if (list.length === 0) {
    return NextResponse.json({ error: 'Provide a module JSON object or array.' }, { status: 400 });
  }

  const existingDocs = await fsQuery<ModuleDefinition>('module_definitions', { limit: 500 });
  const existingMap = new Map(existingDocs.map((d) => [d.id, d]));

  const created = new Set<string>();
  const updated = new Set<string>();
  const errors: string[] = [];
  const writeByPath = new Map<string, FsBatchWrite>();
  const now = new Date().toISOString();

  for (let i = 0; i < list.length; i++) {
    const obj = list[i] as Record<string, unknown>;
    if (!obj || typeof obj !== 'object') {
      errors.push(`Item ${i + 1}: invalid object`);
      continue;
    }
    const name = String(obj.name || '').trim();
    const slug = sanitizeSlug(obj.slug, name);
    if (!name || !slug) {
      errors.push(`Item ${i + 1}: missing name/slug`);
      continue;
    }
    const existing = existingMap.get(slug);
    if (existing && !body.overwrite) {
      errors.push(`"${slug}" already exists`);
      continue;
    }

    const rawCat = String(obj.category || 'utility').toLowerCase() as ModuleCategory;
    const rawMethod = String(obj.http_method || 'POST').toUpperCase();
    const appName = String(obj.app_name || obj.app || name.split(' ')[0] || 'Custom').trim();
    const appKey = sanitizeSlug(obj.app_key || appName, 'custom');
    const docPath = `module_definitions/${slug}`;

    writeByPath.set(docPath, {
      type: 'set',
      path: docPath,
      data: {
        slug,
        name,
        app_key: appKey,
        app_name: appName,
        app_color: String(obj.app_color || obj.color || '#6366f1'),
        app_icon: String(obj.app_icon || obj.icon || 'Blocks'),
        description: String(obj.description || '').trim(),
        category: VALID_CATEGORIES.has(rawCat) ? rawCat : 'utility',
        icon: String(obj.icon || 'Blocks'),
        color: String(obj.color || '#6366f1'),
        endpoint_template: obj.endpoint_template ? String(obj.endpoint_template).trim() : null,
        http_method: (VALID_METHODS.has(rawMethod) ? rawMethod : 'POST') as ModuleDefinition['http_method'],
        headers_template:
          obj.headers_template && typeof obj.headers_template === 'object' ? obj.headers_template : null,
        body_template: obj.body_template ? String(obj.body_template) : null,
        config_schema: normalizeSchema(obj.config_schema ?? obj.fields),
        output_fields: Array.isArray(obj.output_fields) ? obj.output_fields : [],
        is_active: obj.is_active !== false,
        is_system: existing?.is_system ?? false,
        sort_order: Number(obj.sort_order ?? 100),
        created_by: user.userId,
        created_at: existing?.created_at || now,
        updated_at: now,
      },
    });
    if (existing) {
      updated.add(slug);
    } else {
      created.add(slug);
    }
  }

  await fsBatchCommit(Array.from(writeByPath.values()));

  return NextResponse.json({
    ok: created.size > 0 || updated.size > 0,
    created: Array.from(created),
    updated: Array.from(updated),
    errors,
  });
}
