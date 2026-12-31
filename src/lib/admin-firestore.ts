import { NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import * as fsRest from '@/lib/firebase/firestore-rest';
import { SEED_ADMIN_CMS, SEED_ADMIN_SECURITY } from '@/lib/admin-seed';
import type { AdminCollectionStatus } from '@/lib/admin-types';

export interface CollectionSpec {
  name: string;
  section: string;
  mode: 'core' | 'admin' | 'config';
  defaultDocId?: string;
}

/**
 * Complete registry of all Firestore collections used by Sparkflow Super Admin.
 * - mode: 'admin'  -> Writes a real `_meta` marker doc if collection is missing/empty so Firebase Console creates the collection automatically. Filtered out from UI lists (ZERO dummy rows).
 * - mode: 'config' -> Writes the single operational config document if missing (e.g., system_settings/global, admin_cms/config, admin_security/config).
 * - mode: 'core'   -> Registers in `admin_collections_registry` without injecting fake `_meta` docs inside user-facing collections (profiles, workflows, execution_logs, modules, webhooks, transactions).
 */
export const ADMIN_COLLECTIONS: CollectionSpec[] = [
  { name: 'profiles', section: 'Users & Access', mode: 'core' },
  { name: 'workflows', section: 'All Workflows', mode: 'core' },
  { name: 'execution_logs', section: 'Global Execution Logs', mode: 'core' },
  { name: 'modules', section: 'Apps & Module Registry', mode: 'core' },
  { name: 'webhooks', section: 'System Health & Webhooks', mode: 'core' },
  { name: 'transactions', section: 'Transactions & Invoices', mode: 'core' },
  { name: 'workspaces', section: 'Workspaces & Teams', mode: 'admin' },
  { name: 'admin_quotas', section: 'Quotas & Auto-Pause Rules', mode: 'admin' },
  { name: 'admin_oauth_providers', section: 'Global OAuth & Credentials', mode: 'admin' },
  { name: 'admin_templates', section: 'Templates Library CMS', mode: 'admin' },
  { name: 'admin_app_requests', section: 'App Requests', mode: 'admin' },
  { name: 'plans', section: 'Plans & Pricing', mode: 'admin' },
  { name: 'admin_coupons', section: 'Coupons & Promo Codes', mode: 'admin' },
  { name: 'admin_broadcasts', section: 'Notifications & Broadcasts', mode: 'admin' },
  { name: 'admin_notif_templates', section: 'Notification Templates', mode: 'admin' },
  { name: 'admin_tickets', section: 'Support Tickets', mode: 'admin' },
  { name: 'admin_staff', section: 'Staff & RBAC', mode: 'admin' },
  { name: 'admin_feature_flags', section: 'Feature Flags', mode: 'admin' },
  { name: 'audit_logs', section: 'Audit Trail', mode: 'admin' },
  { name: 'system_settings', section: 'General Settings & Branding', mode: 'config', defaultDocId: 'global' },
  { name: 'admin_cms', section: 'CMS & SEO Settings', mode: 'config', defaultDocId: 'config' },
  { name: 'admin_security', section: 'Security & Rate Limits', mode: 'config', defaultDocId: 'config' },
];

export const DEFAULT_SYSTEM_SETTINGS: Record<string, unknown> = {
  id: 'global',
  site_name: 'Sparkflow',
  site_tagline: 'Visual Workflow Automation Platform',
  logo_url: '',
  favicon_url: '',
  support_email: '',
  allow_public_signups: true,
  max_file_size_mb: 100,
  default_workflow_limit: 20,
  maintenance_mode: false,
  maintenance_message: 'Sparkflow is currently undergoing scheduled maintenance. Please check back shortly.',
  global_cron_paused: false,
  active_incident: false,
  active_incident_note: '',
  email_provider: 'none',
  email_from: '',
  email_api_key: '',
  razorpay_enabled: false,
  razorpay_key_id: '',
  razorpay_key_secret: '',
  razorpay_webhook_secret: '',
  registration_cap: 0,
};

export function asRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

export function isRealDoc(doc: unknown): boolean {
  if (!doc || typeof doc !== 'object') return false;
  const r = doc as Record<string, unknown>;
  if (r.id === '_meta' || r._is_meta === true) return false;
  if (r._deleted === true) return false;
  return true;
}

export function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function sanitizeForFirestore<T>(value: T, depth = 0): T {
  if (depth > 8 || value === null || value === undefined) return null as T;
  if (typeof value === 'string' || typeof value === 'boolean') return value;
  if (typeof value === 'number') return (Number.isFinite(value) ? value : 0) as T;
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeForFirestore(item, depth + 1)) as T;
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined || typeof v === 'function' || typeof v === 'symbol') continue;
      out[k] = sanitizeForFirestore(v, depth + 1);
    }
    return out as T;
  }
  return String(value) as T;
}

export async function requireAdminApi() {
  const user = await getRequestUser();
  if (!user) {
    return { ok: false as const, response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  }
  if (String(asRecord(user.profile).role || '') !== 'admin') {
    return { ok: false as const, response: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) };
  }
  return { ok: true as const, user };
}

export async function safeQueryCollection(
  collectionName: string,
  options?: { limit?: number; orderByField?: string; direction?: 'ASCENDING' | 'DESCENDING' }
): Promise<Record<string, unknown>[]> {
  const limit = options?.limit ?? 500;
  let rows: Record<string, unknown>[] | null = null;
  if (options?.orderByField) {
    rows = await fsRest
      .fsQuery<Record<string, unknown>>(collectionName, {
        orderBy: [{ field: options.orderByField, direction: options.direction ?? 'DESCENDING' }],
        limit,
      })
      .catch(() => null);
  }
  if (!rows) {
    rows = await fsRest
      .fsQuery<Record<string, unknown>>(collectionName, { limit })
      .catch(() => [] as Record<string, unknown>[]);
  }
  return Array.isArray(rows) ? rows : [];
}

/**
 * Ensures a Firestore collection exists (creates `_meta` marker doc for admin collections
 * or operational config doc for config collections if missing).
 * Registers tracking entry in `admin_collections_registry/{collectionName}`.
 */
export async function ensureCollection(collectionName: string, section?: string): Promise<AdminCollectionStatus> {
  const spec = ADMIN_COLLECTIONS.find((c) => c.name === collectionName) ?? {
    name: collectionName,
    section: section || collectionName,
    mode: 'admin' as const,
  };
  const now = new Date().toISOString();
  let autoCreated = false;
  let exists = false;
  let realDocCount = 0;

  try {
    if (spec.mode === 'config' && spec.defaultDocId) {
      const path = `${spec.name}/${spec.defaultDocId}`;
      const existing = await fsRest.fsGetDoc<Record<string, unknown>>(path).catch(() => null);
      if (!existing) {
        const defaultPayload =
          spec.name === 'system_settings'
            ? { ...DEFAULT_SYSTEM_SETTINGS, created_at: now, updated_at: now }
            : spec.name === 'admin_cms'
              ? { ...SEED_ADMIN_CMS, id: 'config', created_at: now, updated_at: now }
              : spec.name === 'admin_security'
                ? { ...SEED_ADMIN_SECURITY, id: 'config', created_at: now, updated_at: now }
                : { id: spec.defaultDocId, created_at: now, updated_at: now };
        await fsRest.fsSetDoc(path, defaultPayload);
        autoCreated = true;
        exists = true;
        realDocCount = 1;
      } else {
        exists = true;
        realDocCount = 1;
      }
    } else if (spec.mode === 'admin') {
      const rows = await safeQueryCollection(spec.name, { limit: 500 });
      const realRows = rows.filter(isRealDoc);
      realDocCount = realRows.length;
      if (rows.length === 0) {
        await fsRest.fsSetDoc(`${spec.name}/_meta`, {
          id: '_meta',
          _is_meta: true,
          collection: spec.name,
          section: spec.section,
          initialized: true,
          schema_version: 1,
          created_at: now,
          updated_at: now,
        });
        autoCreated = true;
        exists = true;
      } else {
        exists = true;
      }
    } else {
      // Core user-facing collection: never insert fake `_meta` docs inside it.
      const rows = await safeQueryCollection(spec.name, { limit: 500 });
      realDocCount = rows.filter(isRealDoc).length;
      exists = rows.length > 0;
    }

    // Record status inside admin_collections_registry (non-blocking)
    void fsRest
      .fsSetDoc(`admin_collections_registry/${spec.name}`, {
        id: spec.name,
        name: spec.name,
        section: spec.section,
        mode: spec.mode,
        exists,
        real_doc_count: realDocCount,
        last_auto_created: autoCreated,
        last_checked_at: now,
      })
      .catch(() => {});
  } catch {
    // Keep non-fatal return so UI handles offline/permission gracefully
  }

  return {
    name: spec.name,
    section: spec.section,
    mode: spec.mode,
    exists,
    autoCreated,
    realDocCount,
    lastCheckedAt: now,
  };
}

export async function ensureAllCollections(): Promise<AdminCollectionStatus[]> {
  return Promise.all(ADMIN_COLLECTIONS.map((spec) => ensureCollection(spec.name, spec.section)));
}

export async function listRealDocs(
  collectionName: string,
  options?: { limit?: number; orderByField?: string; direction?: 'ASCENDING' | 'DESCENDING'; autoInit?: boolean }
): Promise<{ docs: Record<string, unknown>[]; collectionStatus: AdminCollectionStatus | null }> {
  const autoInit = options?.autoInit !== false;
  let collectionStatus: AdminCollectionStatus | null = null;
  if (autoInit) {
    collectionStatus = await ensureCollection(collectionName);
  }
  const raw = await safeQueryCollection(collectionName, options);
  const docs = raw.filter(isRealDoc);
  return { docs, collectionStatus };
}

export async function writeAdminDoc(
  collectionName: string,
  docId: string,
  data: Record<string, unknown>,
  options?: { mergeExisting?: boolean }
): Promise<Record<string, unknown>> {
  await ensureCollection(collectionName);
  const path = `${collectionName}/${docId}`;
  const now = new Date().toISOString();
  let existing: Record<string, unknown> = {};
  if (options?.mergeExisting !== false) {
    const found = await fsRest.fsGetDoc<Record<string, unknown>>(path).catch(() => null);
    if (found && typeof found === 'object') existing = found;
  }
  const merged = sanitizeForFirestore({
    ...existing,
    ...data,
    id: docId,
    _is_meta: false,
    _deleted: false,
    created_at: existing.created_at ?? data.created_at ?? now,
    updated_at: now,
  }) as Record<string, unknown>;
  await fsRest.fsSetDoc(path, merged);
  return merged;
}

export async function deleteAdminDoc(collectionName: string, docId: string): Promise<'deleted' | 'soft_deleted'> {
  const path = `${collectionName}/${docId}`;
  const maybeDelete = (fsRest as unknown as Record<string, unknown>).fsDeleteDoc;
  if (typeof maybeDelete === 'function') {
    await (maybeDelete as (p: string) => Promise<void>)(path);
    return 'deleted';
  }
  // Safe fallback if firestore-rest.ts does not export fsDeleteDoc
  await fsRest.fsSetDoc(path, {
    id: docId,
    _deleted: true,
    deleted_at: new Date().toISOString(),
  });
  return 'soft_deleted';
}

export async function writeAuditEntry(
  actorEmail: string,
  actorId: string,
  actionType: string,
  targetResource: string,
  before: unknown = null,
  after: unknown = null,
  adminRole = 'super_admin'
): Promise<void> {
  try {
    const id = makeId('aud');
    const now = new Date().toISOString();
    await fsRest.fsSetDoc(`audit_logs/${id}`, {
      id,
      _is_meta: false,
      _deleted: false,
      actor_id: actorId,
      actor_email: actorEmail,
      adminUser: actorEmail,
      adminRole,
      action: actionType,
      actionType,
      target: targetResource,
      targetResource,
      before: before ? sanitizeForFirestore(before) : null,
      after: after ? sanitizeForFirestore(after) : null,
      timestamp: now,
      created_at: now,
      ipAddress: 'worker-edge',
    });
  } catch {
    // non-fatal
  }
}

export async function readConfigDoc(
  collectionName: string,
  docId: string,
  defaults: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const path = `${collectionName}/${docId}`;
  const existing = await fsRest.fsGetDoc<Record<string, unknown>>(path).catch(() => null);
  if (!existing) {
    const now = new Date().toISOString();
    const created = { ...defaults, id: docId, created_at: now, updated_at: now };
    await fsRest.fsSetDoc(path, created).catch(() => {});
    return created;
  }
  return { ...defaults, ...existing };
}

export function sortByDateDesc(rows: Record<string, unknown>[], fields = ['created_at', 'updated_at', 'createdAt', 'updatedAt', 'timestamp']): Record<string, unknown>[] {
  return [...rows].sort((a, b) => {
    const ta = fields.map((f) => a[f]).find((v) => typeof v === 'string' && v) as string | undefined;
    const tb = fields.map((f) => b[f]).find((v) => typeof v === 'string' && v) as string | undefined;
    return (tb ? Date.parse(tb) || 0 : 0) - (ta ? Date.parse(ta) || 0 : 0);
  });
}

export function isPrivateEnvLoaded(key: string): boolean {
  try {
    const v = (process.env as unknown as Record<string, string | undefined>)[key];
    return typeof v === 'string' && v.trim().length > 0;
  } catch {
    return false;
  }
}
