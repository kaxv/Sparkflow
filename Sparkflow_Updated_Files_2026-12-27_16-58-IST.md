# Sparkflow — Fix All Server Component Page Render Errors (2026-12-27_16-58-IST)

Overlay patch for **`Sparkflow`** (Firebase + Cloudflare Workers). Replace/add these **19 files** at their exact paths in your GitHub repo.

## What This Patch Fixes
1. **Automatic Firestore missing-index fallback** inside `src/lib/firebase/firestore-rest.ts` (`fsQuery` + `fsCount`) so pages/APIs stop crashing when composite indexes haven't been created yet.
2. **Exact error visibility** via `<PageErrorBanner />` in every Server Component page under `src/app/(app)/`, preventing Next.js 15 production builds from stripping the real error message to an opaque `Digest`.
3. **SSR-safe lazy Firebase imports** across `WorkflowBuilder.tsx`, `AppShell.tsx`, and `AuthSessionSync.tsx`.
4. **Request-scoped auth deduplication** via React `cache()` in `src/lib/auth.ts` to reduce Cloudflare Worker CPU time.
5. **Authenticated health check** at `/api/debug/health` to pinpoint any remaining Firestore error in one tap.

## Summary of Files

| # | Status | Exact File Path | Change Summary |
|---|--------|-----------------|----------------|
| 1 | **UPDATED** | `src/lib/firebase/firestore-rest.ts` | Added automatic missing-composite-index fallback inside `fsQuery` (retries with `where` only, single filter, or bounded scan + JS filter/sort/slice/project) and inside `fsCount` — fixes missing-index 500s across all pages and API routes |
| 2 | **UPDATED** | `src/lib/auth.ts` | Wrapped `getRequestUser` and `getSessionProfile` with React `cache()` so `layout.tsx` and `page.tsx` only verify the token and load `profiles/{uid}` once per request |
| 3 | **ADDED** | `src/components/PageErrorBanner.tsx` | Clean server-render error banner that shows the exact error message in JSX instead of Next.js 15 stripping it to a bare Digest |
| 4 | **UPDATED** | `src/components/WorkflowBuilder.tsx` | Lazy-imported `firebase/firestore` and `@/lib/firebase/client` inside `useEffect` (removes top-level Firebase SDK import on SSR) while preserving strict TypeScript `defaultSteps` typing |
| 5 | **UPDATED** | `src/app/(app)/layout.tsx` | Included from prior fix: safe `try/catch` around `getSessionProfile()` (`redirect` kept outside) |
| 6 | **UPDATED** | `src/components/AppShell.tsx` | Included from prior fix: lazy-imports `firebase/auth` inside `handleLogout` |
| 7 | **UPDATED** | `src/components/AuthSessionSync.tsx` | Included from prior fix: lazy-imports `firebase/auth` inside `useEffect` |
| 8 | **UPDATED** | `src/app/(app)/dashboard/page.tsx` | Moved `getSessionProfile()` inside `try/catch` (`redirect` outside) and switched to `<PageErrorBanner />` |
| 9 | **UPDATED** | `src/app/(app)/workflows/new/page.tsx` | Wrapped `ensureSeedData()` + `fsQuery` in `try/catch` with `<PageErrorBanner />` |
| 10 | **UPDATED** | `src/app/(app)/workflows/[id]/page.tsx` | Wrapped session + Firestore loads in `try/catch` (`redirect` & `notFound` outside) with `<PageErrorBanner />` |
| 11 | **UPDATED** | `src/app/(app)/logs/page.tsx` | Wrapped session + `fsQuery` in `try/catch` with `<PageErrorBanner />` and safe date formatting |
| 12 | **UPDATED** | `src/app/(app)/modules/page.tsx` | Wrapped `ensureSeedData()` + `fsQuery` in `try/catch` with `<PageErrorBanner />` |
| 13 | **UPDATED** | `src/app/(app)/settings/page.tsx` | Wrapped `getSessionProfile()` in `try/catch` (`redirect` outside) with `<PageErrorBanner />` |
| 14 | **UPDATED** | `src/app/(app)/admin/layout.tsx` | Wrapped `getSessionProfile()` in `try/catch` (`redirect` outside) with `<PageErrorBanner />` |
| 15 | **UPDATED** | `src/app/(app)/admin/page.tsx` | Wrapped `ensureSeedData()` + `fsCount` calls in `try/catch` with `<PageErrorBanner />` |
| 16 | **UPDATED** | `src/app/(app)/admin/modules/page.tsx` | Wrapped `ensureSeedData()` + `fsQuery` in `try/catch` with `<PageErrorBanner />` |
| 17 | **UPDATED** | `src/app/(app)/admin/users/page.tsx` | Wrapped `fsQuery` in `try/catch` with `<PageErrorBanner />` and safe date formatting |
| 18 | **UPDATED** | `src/app/(app)/admin/logs/page.tsx` | Wrapped `fsQuery` in `try/catch` with `<PageErrorBanner />` |
| 19 | **ADDED** | `src/app/api/debug/health/route.ts` | Authenticated (`401` if signed out) JSON diagnostic endpoint checking every Firestore query + boolean env flags (zero secret values leaked) |

---

## Full Code of Every Added / Updated File

### 1. `src/lib/firebase/firestore-rest.ts` (UPDATED)
*Added automatic missing-composite-index fallback inside `fsQuery` (retries with `where` only, single filter, or bounded scan + JS filter/sort/slice/project) and inside `fsCount` — fixes missing-index 500s across all pages and API routes*

```ts
import { FIREBASE_PROJECT_ID } from './config';
import { getFirestoreAccessToken } from './server-auth';

type FsPrimitive = string | number | boolean | null | undefined | Date;
type FsValueInput = FsPrimitive | FsValueInput[] | { [key: string]: FsValueInput };

interface FirestoreRawValue {
  nullValue?: null;
  booleanValue?: boolean;
  integerValue?: string;
  doubleValue?: number;
  timestampValue?: string;
  stringValue?: string;
  referenceValue?: string;
  arrayValue?: { values?: FirestoreRawValue[] };
  mapValue?: { fields?: Record<string, FirestoreRawValue> };
}

interface FirestoreDocument {
  name: string;
  fields?: Record<string, FirestoreRawValue>;
  createTime?: string;
  updateTime?: string;
}

const DB_ROOT = `projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents`;
const BASE_URL = `https://firestore.googleapis.com/v1/${DB_ROOT}`;

function encodeDocPath(path: string): string {
  return path
    .split('/')
    .filter(Boolean)
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

function encodeValue(val: FsValueInput): FirestoreRawValue {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return { nullValue: null };
    if (Number.isInteger(val) && Number.isSafeInteger(val)) {
      return { integerValue: String(val) };
    }
    return { doubleValue: val };
  }
  if (val instanceof Date) return { timestampValue: val.toISOString() };
  if (typeof val === 'string') return { stringValue: val };
  if (Array.isArray(val)) {
    return val.length === 0
      ? { arrayValue: {} }
      : { arrayValue: { values: val.map((item) => encodeValue(item)) } };
  }
  if (typeof val === 'object') {
    const fields = encodeFields(val as Record<string, unknown>);
    return Object.keys(fields).length === 0
      ? { mapValue: {} }
      : { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function encodeFields(obj: Record<string, unknown>): Record<string, FirestoreRawValue> {
  const fields: Record<string, FirestoreRawValue> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined) continue;
    fields[k] = encodeValue(v as FsValueInput);
  }
  return fields;
}

function decodeValue(val: FirestoreRawValue): unknown {
  if ('nullValue' in val) return null;
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('timestampValue' in val) return String(val.timestampValue);
  if ('stringValue' in val) return String(val.stringValue);
  if ('referenceValue' in val) return String(val.referenceValue);
  if ('arrayValue' in val) {
    return (val.arrayValue?.values ?? []).map((item) => decodeValue(item));
  }
  if ('mapValue' in val) {
    return decodeFields(val.mapValue?.fields ?? {});
  }
  return null;
}

function decodeFields(fields: Record<string, FirestoreRawValue>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields)) {
    out[k] = decodeValue(v);
  }
  return out;
}

function decodeDocument<T>(doc: FirestoreDocument): T & { id: string } {
  const parts = doc.name.split('/');
  const id = parts[parts.length - 1];
  const data = decodeFields(doc.fields ?? {});
  return { ...data, id } as T & { id: string };
}

async function fsFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const token = await getFirestoreAccessToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(url, {
    ...init,
    headers,
    signal: init.signal ?? AbortSignal.timeout(15_000),
  });
}

async function parseErrorMessage(res: Response): Promise<string> {
  const text = await res.text().catch(() => '');
  try {
    const j = JSON.parse(text) as { error?: { message?: string } };
    if (j.error?.message) return j.error.message;
  } catch {
    // ignore
  }
  return `Firestore HTTP ${res.status}: ${text.slice(0, 200)}`;
}

export function isMissingIndexError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  return (
    lower.includes('requires an index') ||
    lower.includes('index_not_found') ||
    msg.includes('FAILED_PRECONDITION')
  );
}

export async function fsGetDoc<T = Record<string, unknown>>(
  docPath: string
): Promise<(T & { id: string }) | null> {
  const res = await fsFetch(`${BASE_URL}/${encodeDocPath(docPath)}`, { method: 'GET' });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(await parseErrorMessage(res));
  const doc = (await res.json()) as FirestoreDocument;
  return decodeDocument<T>(doc);
}

export async function fsSetDoc<T = Record<string, unknown>>(
  docPath: string,
  data: Record<string, unknown>
): Promise<T & { id: string }> {
  const res = await fsFetch(`${BASE_URL}/${encodeDocPath(docPath)}`, {
    method: 'PATCH',
    body: JSON.stringify({ fields: encodeFields(data) }),
  });
  if (!res.ok) throw new Error(await parseErrorMessage(res));
  const doc = (await res.json()) as FirestoreDocument;
  return decodeDocument<T>(doc);
}

export async function fsCreateDoc<T = Record<string, unknown>>(
  collection: string,
  data: Record<string, unknown>,
  docId?: string
): Promise<T & { id: string }> {
  const url = docId
    ? `${BASE_URL}/${encodeURIComponent(collection)}?documentId=${encodeURIComponent(docId)}`
    : `${BASE_URL}/${encodeURIComponent(collection)}`;
  const res = await fsFetch(url, {
    method: 'POST',
    body: JSON.stringify({ fields: encodeFields(data) }),
  });
  if (!res.ok) throw new Error(await parseErrorMessage(res));
  const doc = (await res.json()) as FirestoreDocument;
  return decodeDocument<T>(doc);
}

export async function fsUpdateDoc<T = Record<string, unknown>>(
  docPath: string,
  patch: Record<string, unknown>
): Promise<T & { id: string }> {
  const keys = Object.keys(patch).filter((k) => patch[k] !== undefined);
  if (keys.length === 0) {
    const existing = await fsGetDoc<T>(docPath);
    if (!existing) throw new Error(`Document not found: ${docPath}`);
    return existing;
  }
  const params = new URLSearchParams();
  for (const k of keys) {
    params.append('updateMask.fieldPaths', k);
  }
  const res = await fsFetch(`${BASE_URL}/${encodeDocPath(docPath)}?${params.toString()}`, {
    method: 'PATCH',
    body: JSON.stringify({ fields: encodeFields(patch) }),
  });
  if (!res.ok) throw new Error(await parseErrorMessage(res));
  const doc = (await res.json()) as FirestoreDocument;
  return decodeDocument<T>(doc);
}

export async function fsDeleteDoc(docPath: string): Promise<void> {
  const res = await fsFetch(`${BASE_URL}/${encodeDocPath(docPath)}`, { method: 'DELETE' });
  if (res.status === 404) return;
  if (!res.ok) throw new Error(await parseErrorMessage(res));
}

export interface FsWhereFilter {
  field: string;
  op:
    | 'EQUAL'
    | 'NOT_EQUAL'
    | 'LESS_THAN'
    | 'LESS_THAN_OR_EQUAL'
    | 'GREATER_THAN'
    | 'GREATER_THAN_OR_EQUAL';
  value: FsValueInput;
}

export interface FsOrderBy {
  field: string;
  direction?: 'ASCENDING' | 'DESCENDING';
}

export interface FsQueryOptions {
  where?: FsWhereFilter[];
  orderBy?: FsOrderBy[];
  select?: string[];
  limit?: number;
  offset?: number;
}

function buildWhereClause(filters?: FsWhereFilter[]) {
  if (!filters || filters.length === 0) return undefined;
  const fieldFilters = filters.map((f) => ({
    fieldFilter: {
      field: { fieldPath: f.field },
      op: f.op,
      value: encodeValue(f.value),
    },
  }));
  return fieldFilters.length === 1
    ? fieldFilters[0]
    : { compositeFilter: { op: 'AND', filters: fieldFilters } };
}

function normalizeComparable(val: unknown): string | number | boolean | null {
  if (val === undefined || val === null) return null;
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'number' || typeof val === 'string' || typeof val === 'boolean') {
    return val;
  }
  return String(val);
}

function compareValues(a: unknown, b: unknown): number {
  const va = normalizeComparable(a);
  const vb = normalizeComparable(b);
  if (va === vb) return 0;
  if (va === null) return -1;
  if (vb === null) return 1;
  if (typeof va === 'number' && typeof vb === 'number') return va - vb;
  if (typeof va === 'boolean' && typeof vb === 'boolean') return Number(va) - Number(vb);
  return String(va).localeCompare(String(vb));
}

function matchesFilter(doc: Record<string, unknown>, f: FsWhereFilter): boolean {
  const actual = doc[f.field];
  const expected = f.value instanceof Date ? f.value.toISOString() : f.value;
  switch (f.op) {
    case 'EQUAL':
      return actual === expected;
    case 'NOT_EQUAL':
      return actual !== expected;
    case 'LESS_THAN':
      return compareValues(actual, expected) < 0;
    case 'LESS_THAN_OR_EQUAL':
      return compareValues(actual, expected) <= 0;
    case 'GREATER_THAN':
      return compareValues(actual, expected) > 0;
    case 'GREATER_THAN_OR_EQUAL':
      return compareValues(actual, expected) >= 0;
    default:
      return false;
  }
}

function applyClientPostProcess<T>(
  rows: (T & { id: string })[],
  options: FsQueryOptions,
  skipFilters = 0
): (T & { id: string })[] {
  let result = rows;

  if (options.where && options.where.length > skipFilters) {
    const remainingFilters = options.where.slice(skipFilters);
    result = result.filter((row) =>
      remainingFilters.every((f) => matchesFilter(row as Record<string, unknown>, f))
    );
  }

  if (options.orderBy?.length) {
    result = [...result].sort((a, b) => {
      for (const ord of options.orderBy!) {
        const cmp = compareValues(
          (a as Record<string, unknown>)[ord.field],
          (b as Record<string, unknown>)[ord.field]
        );
        if (cmp !== 0) {
          return ord.direction === 'DESCENDING' ? -cmp : cmp;
        }
      }
      return 0;
    });
  }

  const start = typeof options.offset === 'number' && options.offset > 0 ? options.offset : 0;
  const end =
    typeof options.limit === 'number' && options.limit > 0 ? start + options.limit : undefined;
  result = result.slice(start, end);

  if (options.select?.length) {
    const allow = new Set(options.select);
    result = result.map((row) => {
      const projected: Record<string, unknown> = { id: row.id };
      for (const key of allow) {
        if (key in (row as Record<string, unknown>)) {
          projected[key] = (row as Record<string, unknown>)[key];
        }
      }
      return projected as T & { id: string };
    });
  }

  return result;
}

async function runStructuredQuery<T>(
  collection: string,
  options: FsQueryOptions
): Promise<(T & { id: string })[]> {
  const structuredQuery: Record<string, unknown> = {
    from: [{ collectionId: collection }],
  };
  const where = buildWhereClause(options.where);
  if (where) structuredQuery.where = where;
  if (options.orderBy?.length) {
    structuredQuery.orderBy = options.orderBy.map((o) => ({
      field: { fieldPath: o.field },
      direction: o.direction ?? 'ASCENDING',
    }));
  }
  if (options.select?.length) {
    structuredQuery.select = {
      fields: options.select.map((f) => ({ fieldPath: f })),
    };
  }
  if (typeof options.offset === 'number' && options.offset > 0) {
    structuredQuery.offset = options.offset;
  }
  if (typeof options.limit === 'number' && options.limit > 0) {
    structuredQuery.limit = options.limit;
  }

  const res = await fsFetch(`${BASE_URL}:runQuery`, {
    method: 'POST',
    body: JSON.stringify({ structuredQuery }),
  });
  if (!res.ok) throw new Error(await parseErrorMessage(res));

  const rows = (await res.json()) as { document?: FirestoreDocument }[];
  return rows.filter((r) => Boolean(r.document)).map((r) => decodeDocument<T>(r.document!));
}

export async function fsQuery<T = Record<string, unknown>>(
  collection: string,
  options: FsQueryOptions = {}
): Promise<(T & { id: string })[]> {
  try {
    return await runStructuredQuery<T>(collection, options);
  } catch (err) {
    if (!isMissingIndexError(err)) throw err;

    const fallbackLimit = Math.min(
      500,
      Math.max(200, ((options.offset ?? 0) + (options.limit ?? 50)) * 2)
    );

    // Attempt 1: keep all where filters, drop orderBy/select/offset and sort in JS
    if (options.where?.length) {
      try {
        const raw = await runStructuredQuery<T>(collection, {
          where: options.where,
          limit: fallbackLimit,
        });
        return applyClientPostProcess(raw, options, options.where.length);
      } catch (retryErr) {
        if (!isMissingIndexError(retryErr)) throw retryErr;
      }

      // Attempt 2: keep only the first where filter (single-field auto-indexed in Firestore)
      if (options.where.length > 1) {
        const raw = await runStructuredQuery<T>(collection, {
          where: [options.where[0]],
          limit: fallbackLimit,
        });
        return applyClientPostProcess(raw, options, 1);
      }
    }

    // Attempt 3: plain bounded collection scan
    const raw = await runStructuredQuery<T>(collection, { limit: fallbackLimit });
    return applyClientPostProcess(raw, options, 0);
  }
}

export async function fsCount(collection: string, whereFilters?: FsWhereFilter[]): Promise<number> {
  const structuredQuery: Record<string, unknown> = {
    from: [{ collectionId: collection }],
  };
  const where = buildWhereClause(whereFilters);
  if (where) structuredQuery.where = where;

  try {
    const res = await fsFetch(`${BASE_URL}:runAggregationQuery`, {
      method: 'POST',
      body: JSON.stringify({
        structuredAggregationQuery: {
          structuredQuery,
          aggregations: [{ alias: 'count', count: {} }],
        },
      }),
    });
    if (!res.ok) throw new Error(await parseErrorMessage(res));

    const rows = (await res.json()) as {
      result?: { aggregateFields?: { count?: { integerValue?: string } } };
    }[];
    return Number(rows[0]?.result?.aggregateFields?.count?.integerValue ?? 0);
  } catch (err) {
    if (!isMissingIndexError(err)) throw err;
    const rows = await fsQuery(collection, {
      where: whereFilters,
      limit: 500,
    });
    return rows.length;
  }
}

export async function fsIncrementWorkflowStats(
  workflowId: string,
  isSuccess: boolean,
  bytes: number
): Promise<void> {
  const safeBytes = isSuccess ? Math.max(0, Math.round(bytes || 0)) : 0;
  const res = await fsFetch(`${BASE_URL}:commit`, {
    method: 'POST',
    body: JSON.stringify({
      writes: [
        {
          update: {
            name: `${DB_ROOT}/workflows/${encodeURIComponent(workflowId)}`,
            fields: {
              updated_at: { stringValue: new Date().toISOString() },
            },
          },
          updateMask: { fieldPaths: ['updated_at'] },
          updateTransforms: [
            { fieldPath: 'total_runs', increment: { integerValue: '1' } },
            { fieldPath: 'success_runs', increment: { integerValue: isSuccess ? '1' : '0' } },
            { fieldPath: 'failed_runs', increment: { integerValue: isSuccess ? '0' : '1' } },
            { fieldPath: 'total_bytes_transferred', increment: { integerValue: String(safeBytes) } },
          ],
        },
      ],
    }),
  });
  if (!res.ok) throw new Error(await parseErrorMessage(res));
}
```

### 2. `src/lib/auth.ts` (UPDATED)
*Wrapped `getRequestUser` and `getSessionProfile` with React `cache()` so `layout.tsx` and `page.tsx` only verify the token and load `profiles/{uid}` once per request*

```ts
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SESSION_COOKIE_NAME } from './firebase/config';
import { fsGetDoc } from './firebase/firestore-rest';
import { verifyFirebaseIdToken } from './firebase/server-auth';
import type { Profile } from './types';

export const getRequestUser = cache(
  async (): Promise<{ userId: string; email: string; profile: Profile } | null> => {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;

    const decoded = await verifyFirebaseIdToken(token);
    if (!decoded) return null;

    const profile = await fsGetDoc<Profile>(`profiles/${decoded.uid}`);
    if (!profile) return null;

    return { userId: decoded.uid, email: decoded.email, profile };
  }
);

export const getSessionProfile = cache(
  async (): Promise<{ userId: string; profile: Profile } | null> => {
    const user = await getRequestUser();
    if (!user) return null;
    return { userId: user.userId, profile: user.profile };
  }
);

export async function requireUser() {
  const session = await getSessionProfile();
  if (!session) redirect('/login');
  return session;
}

export async function requireAdmin() {
  const session = await requireUser();
  if (session.profile.role !== 'admin') redirect('/dashboard');
  return session;
}
```

### 3. `src/components/PageErrorBanner.tsx` (ADDED)
*Clean server-render error banner that shows the exact error message in JSX instead of Next.js 15 stripping it to a bare Digest*

```tsx
export function PageErrorBanner({
  title = 'Data Load Error',
  message,
  hint,
}: {
  title?: string;
  message: string;
  hint?: string;
}) {
  return (
    <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-rose-700 dark:text-rose-200 space-y-1.5">
      <p className="text-sm font-semibold">{title}</p>
      <p className="font-mono text-xs break-all">{message.slice(0, 500)}</p>
      {hint && <p className="text-xs opacity-80">{hint}</p>}
    </div>
  );
}
```

### 4. `src/components/WorkflowBuilder.tsx` (UPDATED)
*Lazy-imported `firebase/firestore` and `@/lib/firebase/client` inside `useEffect` (removes top-level Firebase SDK import on SSR) while preserving strict TypeScript `defaultSteps` typing*

```tsx
'use client';
import { useEffect, useMemo, useState, type ComponentType } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowDown,
  Copy,
  Check,
  Radio,
  Save,
  Plus,
  Trash2,
  ArrowUp,
  Eye,
  EyeOff,
  Webhook,
  Download,
  Video,
  Blocks,
} from 'lucide-react';
import { flattenPayloadKeys } from '@/lib/template';
import type { ModuleDefinition, Workflow, WorkflowStep } from '@/lib/types';

const ICONS: Record<string, ComponentType<{ className?: string }>> = {
  Webhook,
  Download,
  Video,
  Blocks,
};

function makeStepId() {
  return `step_${Math.random().toString(36).slice(2, 10)}`;
}

export function WorkflowBuilder({
  modules,
  initialWorkflow,
}: {
  modules: ModuleDefinition[];
  initialWorkflow?: Workflow | null;
}) {
  const router = useRouter();
  const moduleMap = useMemo(() => new Map(modules.map((m) => [m.slug, m])), [modules]);

  const defaultSteps = useMemo<WorkflowStep[]>(() => {
    if (initialWorkflow?.steps?.length) return initialWorkflow.steps;
    const starter = ['webhook_trigger', 'http_downloader', 'facebook_video_uploader'];
    return starter
      .filter((s) => moduleMap.has(s))
      .map((slug): WorkflowStep => {
        const config: Record<string, string> =
          slug === 'http_downloader' ? { url_field: 'video_url' } : {};
        return {
          id: makeStepId(),
          module_slug: slug,
          label: moduleMap.get(slug)!.name,
          config,
        };
      });
  }, [initialWorkflow, moduleMap]);

  const [origin, setOrigin] = useState('');
  const [workflowId, setWorkflowId] = useState<string | null>(initialWorkflow?.id ?? null);
  const [webhookId, setWebhookId] = useState<string | null>(initialWorkflow?.webhook_id ?? null);
  const [name, setName] = useState(initialWorkflow?.name ?? 'Video Webhook to Facebook Page');
  const [isActive, setIsActive] = useState(initialWorkflow?.is_active ?? true);
  const [steps, setSteps] = useState<WorkflowStep[]>(defaultSteps);
  const [listening, setListening] = useState(initialWorkflow?.is_listening_test ?? false);
  const [testPayload, setTestPayload] = useState<Record<string, unknown> | null>(
    initialWorkflow?.last_test_payload ?? null
  );
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [revealMap, setRevealMap] = useState<Record<string, boolean>>({});
  const [addSlug, setAddSlug] = useState('');

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  // Lazy-load Firestore client SDK strictly in browser for secret-free test payload listener
  useEffect(() => {
    if (!workflowId || !listening) return;
    let active = true;
    let unsub: (() => void) | undefined;

    void (async () => {
      try {
        const [{ doc, onSnapshot }, { getFirebaseDb }] = await Promise.all([
          import('firebase/firestore'),
          import('@/lib/firebase/client'),
        ]);
        if (!active) return;

        const db = getFirebaseDb();
        unsub = onSnapshot(
          doc(db, 'workflow_test_listeners', workflowId),
          (snap) => {
            if (!active || !snap.exists()) return;
            const data = snap.data() as {
              last_test_payload?: Record<string, unknown> | null;
              is_listening_test?: boolean;
            };
            if (data.last_test_payload && data.is_listening_test === false) {
              setTestPayload(data.last_test_payload);
              setListening(false);
              setNotice('Test JSON payload received!');
            }
          },
          () => {
            if (active) {
              setNotice('Could not attach live test listener — check Firestore Rules.');
            }
          }
        );
      } catch {
        if (active) {
          setNotice('Could not initialize live test listener in browser.');
        }
      }
    })();

    return () => {
      active = false;
      unsub?.();
    };
  }, [workflowId, listening]);

  const webhookUrl =
    webhookId && origin
      ? `${origin}/api/webhook/${webhookId}`
      : webhookId
        ? `/api/webhook/${webhookId}`
        : '';

  const payloadFields = useMemo(() => flattenPayloadKeys(testPayload), [testPayload]);

  function updateField(stepId: string, key: string, value: string) {
    setSteps((prev) =>
      prev.map((s) => (s.id === stepId ? { ...s, config: { ...s.config, [key]: value } } : s))
    );
  }

  function addModuleStep() {
    if (!addSlug || !moduleMap.has(addSlug)) return;
    const def = moduleMap.get(addSlug)!;
    setSteps((prev) => [
      ...prev,
      { id: makeStepId(), module_slug: addSlug, label: def.name, config: {} },
    ]);
    setAddSlug('');
  }

  function moveStep(index: number, dir: -1 | 1) {
    const nextIdx = index + dir;
    if (nextIdx < 1 || nextIdx >= steps.length) return;
    setSteps((prev) => {
      const copy = [...prev];
      [copy[index], copy[nextIdx]] = [copy[nextIdx], copy[index]];
      return copy;
    });
  }

  async function saveWorkflow(enableListening?: boolean): Promise<Workflow | null> {
    setSaving(true);
    setNotice(null);
    const payloadBody = {
      name,
      is_active: isActive,
      steps,
      ...(typeof enableListening === 'boolean' ? { is_listening_test: enableListening } : {}),
    };

    const res = workflowId
      ? await fetch(`/api/workflows/${workflowId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payloadBody),
        })
      : await fetch('/api/workflows', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payloadBody),
        });

    const data = await res.json();
    setSaving(false);
    if (!res.ok) {
      setNotice(data.error || 'Failed to save workflow.');
      return null;
    }
    setWorkflowId(data.id);
    setWebhookId(data.webhook_id);
    setSteps(data.steps ?? steps);
    setNotice(
      enableListening
        ? 'Listening for POST test data on your Webhook URL…'
        : 'Workflow saved & secrets encrypted!'
    );
    return data as Workflow;
  }

  async function handleListenTest() {
    setListening(true);
    const saved = await saveWorkflow(true);
    if (!saved) setListening(false);
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex-1 min-w-[200px]">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Automation Name"
            className="w-full bg-transparent text-lg font-bold outline-none"
          />
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsActive((v) => !v)}
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium ${
              isActive
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                : 'bg-slate-500/15 text-slate-500'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${isActive ? 'bg-emerald-500' : 'bg-slate-400'}`}
            />
            {isActive ? 'Active' : 'Paused'}
          </button>
          <button
            onClick={async () => {
              const saved = await saveWorkflow();
              if (saved && !initialWorkflow) router.replace(`/workflows/${saved.id}`);
            }}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving…' : 'Save Workflow'}
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-4 py-2.5 text-sm text-indigo-700 dark:text-indigo-300">
          {notice}
        </div>
      )}

      <div className="flex flex-col items-center">
        {steps.map((step, idx) => {
          const def = moduleMap.get(step.module_slug);
          const Icon = ICONS[def?.icon || 'Blocks'] || Blocks;
          const isTrigger = step.module_slug === 'webhook_trigger';

          return (
            <div key={step.id} className="w-full flex flex-col items-center">
              {idx > 0 && (
                <div className="flex flex-col items-center py-2 text-slate-400">
                  <div className="h-5 w-0.5 bg-slate-300 dark:bg-slate-700" />
                  <ArrowDown className="h-4 w-4 -mt-1" />
                </div>
              )}

              <div className="w-full rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-lg text-white"
                      style={{ backgroundColor: def?.color || '#6366f1' }}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                        Module {idx + 1} · {def?.category || 'step'}
                      </p>
                      <h3 className="font-semibold">{def?.name || step.label}</h3>
                    </div>
                  </div>
                  {!isTrigger && (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => moveStep(idx, -1)}
                        className="rounded p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => moveStep(idx, 1)}
                        className="rounded p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => setSteps((prev) => prev.filter((s) => s.id !== step.id))}
                        className="rounded p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="space-y-4">
                  {(def?.config_schema ?? []).map((field) => {
                    const val = step.config?.[field.key] ?? '';
                    const revealKey = `${step.id}-${field.key}`;
                    const revealed = Boolean(revealMap[revealKey]);

                    return (
                      <div key={field.key}>
                        <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                          {field.label}{' '}
                          {field.required && <span className="text-rose-500">*</span>}
                        </label>
                        {field.type === 'textarea' ? (
                          <textarea
                            rows={3}
                            value={val}
                            onChange={(e) => updateField(step.id, field.key, e.target.value)}
                            placeholder={field.placeholder}
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                          />
                        ) : field.type === 'select' ? (
                          <select
                            value={val}
                            onChange={(e) => updateField(step.id, field.key, e.target.value)}
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                          >
                            <option value="">Select option…</option>
                            {(field.options ?? []).map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        ) : field.type === 'password_encrypted' ? (
                          <div className="relative">
                            <input
                              type={revealed ? 'text' : 'password'}
                              value={val}
                              onChange={(e) => updateField(step.id, field.key, e.target.value)}
                              placeholder={field.placeholder}
                              className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-3 pr-10 py-2 text-sm font-mono dark:border-slate-700 dark:bg-slate-950"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setRevealMap((r) => ({ ...r, [revealKey]: !r[revealKey] }))
                              }
                              className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                            >
                              {revealed ? (
                                <EyeOff className="h-4 w-4" />
                              ) : (
                                <Eye className="h-4 w-4" />
                              )}
                            </button>
                          </div>
                        ) : (
                          <input
                            type="text"
                            value={val}
                            onChange={(e) => updateField(step.id, field.key, e.target.value)}
                            placeholder={field.placeholder}
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                          />
                        )}

                        {payloadFields.length > 0 &&
                          (field.type === 'variable_mapper' || field.type === 'textarea') && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {payloadFields.map((pf) => (
                                <button
                                  key={pf.path}
                                  type="button"
                                  onClick={() =>
                                    updateField(
                                      step.id,
                                      field.key,
                                      field.type === 'textarea' ? `${val}{{${pf.path}}}` : pf.path
                                    )
                                  }
                                  className="rounded bg-indigo-500/10 px-2 py-0.5 text-[11px] font-mono text-indigo-600 hover:bg-indigo-500/20 dark:text-indigo-300"
                                >
                                  {`{{${pf.path}}}`}
                                </button>
                              ))}
                            </div>
                          )}
                      </div>
                    );
                  })}

                  {isTrigger && (
                    <div className="space-y-3 rounded-lg border border-dashed border-indigo-400/50 bg-indigo-50/50 p-4 dark:bg-indigo-950/20">
                      <label className="block text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                        Unique Webhook Endpoint URL
                      </label>
                      {webhookUrl ? (
                        <div className="flex gap-2">
                          <input
                            readOnly
                            value={webhookUrl}
                            className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-950"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(webhookUrl);
                              setCopied(true);
                              setTimeout(() => setCopied(false), 1500);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white dark:bg-slate-100 dark:text-slate-900"
                          >
                            {copied ? (
                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            {copied ? 'Copied' : 'Copy URL'}
                          </button>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500">
                          Click <b>Listen for Test Data</b> or <b>Save Workflow</b> to generate your
                          unique endpoint URL.
                        </p>
                      )}

                      <button
                        type="button"
                        onClick={handleListenTest}
                        disabled={saving}
                        className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                          listening
                            ? 'bg-amber-500 text-white animate-pulse'
                            : 'bg-indigo-600 text-white hover:bg-indigo-700'
                        }`}
                      >
                        <Radio className="h-3.5 w-3.5" />
                        {listening ? 'Listening for POST Test Data…' : 'Listen for Test Data'}
                      </button>

                      {testPayload && (
                        <div className="mt-2">
                          <p className="mb-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                            Latest Captured JSON Payload:
                          </p>
                          <pre className="max-h-40 overflow-auto rounded-lg bg-slate-950 p-3 text-xs text-emerald-300">
                            {JSON.stringify(testPayload, null, 2)}
                          </pre>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        <div className="mt-6 flex w-full items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white/60 p-4 dark:border-slate-700 dark:bg-slate-900/50">
          <select
            value={addSlug}
            onChange={(e) => setAddSlug(e.target.value)}
            className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="">+ Add another module (managed by Admin)…</option>
            {modules
              .filter((m) => m.category !== 'trigger')
              .map((m) => (
                <option key={m.slug} value={m.slug}>
                  {m.name} ({m.category})
                </option>
              ))}
          </select>
          <button
            type="button"
            onClick={addModuleStep}
            disabled={!addSlug}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-40 dark:bg-indigo-600"
          >
            <Plus className="h-4 w-4" />
            Add
          </button>
        </div>
      </div>
    </div>
  );
}
```

### 5. `src/app/(app)/layout.tsx` (UPDATED)
*Included from prior fix: safe `try/catch` around `getSessionProfile()` (`redirect` kept outside)*

```tsx
import { redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';
import { AppShell } from '@/components/AppShell';
import type { Profile } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  let session: { userId: string; profile: Profile } | null = null;
  let authError: string | null = null;

  try {
    session = await getSessionProfile();
  } catch (err) {
    console.error('[app/layout] getSessionProfile failed:', err);
    authError = err instanceof Error ? err.message : String(err);
  }

  if (authError) {
    const flags = [
      `SA_JSON=${Boolean(process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim())}`,
      `EMAIL=${Boolean(process.env.FIREBASE_CLIENT_EMAIL?.trim())}`,
      `KEY=${Boolean(process.env.FIREBASE_PRIVATE_KEY?.trim())}`,
      `ENC=${Boolean(process.env.ENCRYPTION_KEY?.trim())}`,
    ].join(', ');

    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50 dark:bg-slate-950">
        <div className="max-w-xl w-full rounded-xl border border-rose-500/40 bg-rose-500/10 p-6 text-rose-700 dark:text-rose-200 space-y-3">
          <h1 className="text-lg font-bold">Session / Firestore Load Error</h1>
          <p className="font-mono text-xs break-all">{authError.slice(0, 500)}</p>
          <p className="font-mono text-[11px] opacity-80">[{flags}]</p>
          <a
            href="/login"
            className="inline-block rounded-lg bg-rose-600 px-4 py-2 text-xs font-medium text-white hover:bg-rose-700"
          >
            Back to Login
          </a>
        </div>
      </div>
    );
  }

  if (!session) {
    redirect('/login');
  }

  return <AppShell profile={session.profile}>{children}</AppShell>;
}
```

### 6. `src/components/AppShell.tsx` (UPDATED)
*Included from prior fix: lazy-imports `firebase/auth` inside `handleLogout`*

```tsx
'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  LayoutDashboard,
  Workflow,
  PlusCircle,
  ScrollText,
  KeyRound,
  Blocks,
  Settings,
  ShieldCheck,
  Users,
  SlidersHorizontal,
  Activity,
  LogOut,
  Menu,
  X,
  Sun,
  Moon,
  Zap,
} from 'lucide-react';
import { AuthSessionSync } from './AuthSessionSync';
import { useTheme } from './ThemeProvider';
import type { Profile } from '@/lib/types';

const USER_MENUS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/workflows', label: 'My Automations', icon: Workflow },
  { href: '/workflows/new', label: 'Create Automation', icon: PlusCircle },
  { href: '/logs', label: 'Execution Logs', icon: ScrollText },
  { href: '/credentials', label: 'Credentials Vault', icon: KeyRound },
  { href: '/modules', label: 'Module Catalog', icon: Blocks },
  { href: '/settings', label: 'Settings', icon: Settings },
];

const ADMIN_MENUS = [
  { href: '/admin', label: 'Admin Overview', icon: ShieldCheck },
  { href: '/admin/modules', label: 'Module Manager', icon: Blocks },
  { href: '/admin/users', label: 'Users & Limits', icon: Users },
  { href: '/admin/logs', label: 'Global Logs', icon: Activity },
  { href: '/admin/settings', label: 'System Settings', icon: SlidersHorizontal },
];

export function AppShell({ profile, children }: { profile: Profile; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { dark, toggle } = useTheme();
  const [open, setOpen] = useState(false);

  async function handleLogout() {
    try {
      const [{ signOut }, { getFirebaseAuth }] = await Promise.all([
        import('firebase/auth'),
        import('@/lib/firebase/client'),
      ]);
      await signOut(getFirebaseAuth()).catch(() => {});
    } catch {
      // continue clearing cookie even if client SDK fails to load
    }
    await fetch('/api/auth/session', { method: 'DELETE' }).catch(() => {});
    router.push('/login');
    router.refresh();
  }

  const navLinkClass = (href: string) => {
    const active =
      pathname === href ||
      (href !== '/admin' && href !== '/dashboard' && pathname.startsWith(`${href}/`));
    return `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
      active
        ? 'bg-indigo-600 text-white shadow-sm'
        : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'
    }`;
  };

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950">
      <AuthSessionSync />
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 transition-transform lg:static lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5 dark:border-slate-800">
          <Link href="/dashboard" className="flex items-center gap-2 font-bold text-base">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <Zap className="h-4 w-4" />
            </span>
            <span className="truncate">Sparkflow</span>
          </Link>
          <button className="lg:hidden" onClick={() => setOpen(false)}>
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto p-4">
          <div className="space-y-1">
            <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Workspace
            </p>
            {USER_MENUS.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                className={navLinkClass(href)}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            ))}
          </div>

          {profile.role === 'admin' && (
            <div className="space-y-1 border-t border-slate-200 pt-4 dark:border-slate-800">
              <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-amber-500">
                Admin Control
              </p>
              {ADMIN_MENUS.map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setOpen(false)}
                  className={navLinkClass(href)}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </Link>
              ))}
            </div>
          )}
        </nav>

        <div className="border-t border-slate-200 p-4 dark:border-slate-800">
          <div className="mb-3 rounded-lg bg-slate-100 p-3 dark:bg-slate-800/70">
            <p className="truncate text-sm font-medium">{profile.full_name || profile.email}</p>
            <div className="mt-1 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="truncate">{profile.email}</span>
              <span
                className={`ml-2 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                  profile.role === 'admin'
                    ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                    : 'bg-indigo-500/20 text-indigo-600 dark:text-indigo-400'
                }`}
              >
                {profile.role}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={toggle}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              {dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              {dark ? 'Light' : 'Dark'}
            </button>
            <button
              onClick={handleLogout}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-950/40"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </div>
        </div>
      </aside>

      <div className="flex flex-1 flex-col min-w-0">
        <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 dark:border-slate-800 dark:bg-slate-900 lg:hidden">
          <button
            onClick={() => setOpen(true)}
            className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-bold text-sm">Sparkflow</span>
          <button
            onClick={toggle}
            className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </header>
        <main className="flex-1 p-4 md:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
```

### 7. `src/components/AuthSessionSync.tsx` (UPDATED)
*Included from prior fix: lazy-imports `firebase/auth` inside `useEffect`*

```tsx
'use client';
import { useEffect, useRef } from 'react';

export function AuthSessionSync() {
  const lastSyncRef = useRef<{ token: string; at: number } | null>(null);

  useEffect(() => {
    let active = true;
    let unsub: (() => void) | undefined;

    void (async () => {
      try {
        const [{ onIdTokenChanged }, { getFirebaseAuth }] = await Promise.all([
          import('firebase/auth'),
          import('@/lib/firebase/client'),
        ]);
        if (!active) return;

        const auth = getFirebaseAuth();
        unsub = onIdTokenChanged(auth, async (user) => {
          if (!user || !active) return;
          try {
            const token = await user.getIdToken();
            const prev = lastSyncRef.current;
            if (prev && prev.token === token && Date.now() - prev.at < 40 * 60 * 1000) {
              return;
            }
            const res = await fetch('/api/auth/session', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ idToken: token }),
            });
            if (res.ok) {
              lastSyncRef.current = { token, at: Date.now() };
            }
          } catch {
            // ignore transient network errors
          }
        });
      } catch {
        // ignore client SDK lazy-load errors
      }
    })();

    return () => {
      active = false;
      unsub?.();
    };
  }, []);

  return null;
}
```

### 8. `src/app/(app)/dashboard/page.tsx` (UPDATED)
*Moved `getSessionProfile()` inside `try/catch` (`redirect` outside) and switched to `<PageErrorBanner />`*

```tsx
import { redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';
import { fsCount, fsQuery } from '@/lib/firebase/firestore-rest';
import { DashboardClient } from '@/components/DashboardClient';
import { PageErrorBanner } from '@/components/PageErrorBanner';
import type { ExecutionLog, Profile, Workflow } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  let session: { userId: string; profile: Profile } | null = null;
  let loadError: string | null = null;

  try {
    session = await getSessionProfile();
  } catch (err) {
    loadError = err instanceof Error ? err.message : String(err);
  }

  if (loadError) {
    return (
      <div className="space-y-4">
        <PageErrorBanner title="Dashboard Session Error" message={loadError} />
      </div>
    );
  }

  if (!session) {
    redirect('/login');
  }

  const userId = session.userId;
  let workflows: Workflow[] = [];
  let totalWorkflows = 0;
  let allStats: Pick<Workflow, 'success_runs' | 'failed_runs' | 'total_bytes_transferred'>[] = [];
  let logs: ExecutionLog[] = [];

  try {
    const [wfResult, countResult, statsResult, logsResult] = await Promise.all([
      fsQuery<Workflow>('workflows', {
        where: [{ field: 'user_id', op: 'EQUAL', value: userId }],
        orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
        limit: 6,
      }),
      fsCount('workflows', [{ field: 'user_id', op: 'EQUAL', value: userId }]).catch(() => -1),
      fsQuery<Pick<Workflow, 'success_runs' | 'failed_runs' | 'total_bytes_transferred'>>(
        'workflows',
        {
          where: [{ field: 'user_id', op: 'EQUAL', value: userId }],
          select: ['success_runs', 'failed_runs', 'total_bytes_transferred'],
        }
      ),
      fsQuery<ExecutionLog>('execution_logs', {
        where: [{ field: 'user_id', op: 'EQUAL', value: userId }],
        orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
        limit: 25,
      }),
    ]);

    workflows = wfResult;
    allStats = statsResult;
    totalWorkflows = countResult >= 0 ? countResult : statsResult.length;
    logs = logsResult;
  } catch (err) {
    console.error('[dashboard] Firestore load error:', err);
    loadError = err instanceof Error ? err.message : String(err);
  }

  const successCount = allStats.reduce((s, r) => s + Number(r.success_runs || 0), 0);
  const failedCount = allStats.reduce((s, r) => s + Number(r.failed_runs || 0), 0);
  const totalBytes = allStats.reduce((s, r) => s + Number(r.total_bytes_transferred || 0), 0);

  return (
    <div className="space-y-4">
      {loadError && (
        <PageErrorBanner
          title="Dashboard data load error"
          message={loadError}
          hint="Open /api/debug/health while signed in for a full per-collection diagnostic."
        />
      )}
      <DashboardClient
        userId={userId}
        initialWorkflows={workflows}
        initialLogs={logs}
        totalWorkflowCount={totalWorkflows}
        initialSuccessCount={successCount}
        initialFailedCount={failedCount}
        initialBytesTotal={totalBytes}
      />
    </div>
  );
}
```

### 9. `src/app/(app)/workflows/new/page.tsx` (UPDATED)
*Wrapped `ensureSeedData()` + `fsQuery` in `try/catch` with `<PageErrorBanner />`*

```tsx
import { ensureSeedData } from '@/lib/firebase/bootstrap';
import { fsQuery } from '@/lib/firebase/firestore-rest';
import { WorkflowBuilder } from '@/components/WorkflowBuilder';
import { PageErrorBanner } from '@/components/PageErrorBanner';
import type { ModuleDefinition } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function NewWorkflowPage() {
  let modules: ModuleDefinition[] = [];
  let loadError: string | null = null;

  try {
    await ensureSeedData();
    modules = await fsQuery<ModuleDefinition>('module_definitions', {
      where: [{ field: 'is_active', op: 'EQUAL', value: true }],
      orderBy: [{ field: 'sort_order', direction: 'ASCENDING' }],
    });
  } catch (err) {
    console.error('[workflows/new] load error:', err);
    loadError = err instanceof Error ? err.message : String(err);
  }

  return (
    <div className="space-y-4">
      {loadError && (
        <PageErrorBanner
          title="Could not load workflow modules"
          message={loadError}
          hint="Check Firebase Console -> Firestore Database or open /api/debug/health."
        />
      )}
      <WorkflowBuilder modules={modules} />
    </div>
  );
}
```

### 10. `src/app/(app)/workflows/[id]/page.tsx` (UPDATED)
*Wrapped session + Firestore loads in `try/catch` (`redirect` & `notFound` outside) with `<PageErrorBanner />`*

```tsx
import { notFound, redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';
import { ensureSeedData } from '@/lib/firebase/bootstrap';
import { fsGetDoc, fsQuery } from '@/lib/firebase/firestore-rest';
import { maskWorkflowSteps } from '@/lib/workflow-secrets';
import { WorkflowBuilder } from '@/components/WorkflowBuilder';
import { PageErrorBanner } from '@/components/PageErrorBanner';
import type { ModuleDefinition, Profile, Workflow, WorkflowStep } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function EditWorkflowPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let session: { userId: string; profile: Profile } | null = null;
  let wf: Workflow | null = null;
  let modules: ModuleDefinition[] = [];
  let loadError: string | null = null;

  try {
    session = await getSessionProfile();
  } catch (err) {
    loadError = err instanceof Error ? err.message : String(err);
  }

  if (loadError) {
    return <PageErrorBanner title="Workflow Session Error" message={loadError} />;
  }
  if (!session) redirect('/login');

  try {
    await ensureSeedData();
    const [wfRes, modRes] = await Promise.all([
      fsGetDoc<Workflow>(`workflows/${id}`),
      fsQuery<ModuleDefinition>('module_definitions', {
        orderBy: [{ field: 'sort_order', direction: 'ASCENDING' }],
      }),
    ]);
    wf = wfRes;
    modules = modRes;
  } catch (err) {
    console.error('[workflows/[id]] load error:', err);
    loadError = err instanceof Error ? err.message : String(err);
  }

  if (loadError) {
    return <PageErrorBanner title="Could not load workflow" message={loadError} />;
  }

  if (!wf || wf.user_id !== session.userId) notFound();

  const maskedWf: Workflow = {
    ...wf,
    steps: maskWorkflowSteps((wf.steps ?? []) as WorkflowStep[], modules),
  };

  return (
    <WorkflowBuilder
      modules={modules.filter((m) => m.is_active)}
      initialWorkflow={maskedWf}
    />
  );
}
```

### 11. `src/app/(app)/logs/page.tsx` (UPDATED)
*Wrapped session + `fsQuery` in `try/catch` with `<PageErrorBanner />` and safe date formatting*

```tsx
import { redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';
import { fsQuery } from '@/lib/firebase/firestore-rest';
import { PageErrorBanner } from '@/components/PageErrorBanner';
import type { ExecutionLog, Profile } from '@/lib/types';

export const dynamic = 'force-dynamic';

function formatTime(value?: string): string {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleString();
}

export default async function LogsPage() {
  let session: { userId: string; profile: Profile } | null = null;
  let loadError: string | null = null;

  try {
    session = await getSessionProfile();
  } catch (err) {
    loadError = err instanceof Error ? err.message : String(err);
  }

  if (loadError) {
    return <PageErrorBanner title="Execution Logs Session Error" message={loadError} />;
  }
  if (!session) redirect('/login');

  let logs: ExecutionLog[] = [];
  try {
    logs = await fsQuery<ExecutionLog>('execution_logs', {
      where: [{ field: 'user_id', op: 'EQUAL', value: session.userId }],
      orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
      limit: 100,
    });
  } catch (err) {
    console.error('[logs] load error:', err);
    loadError = err instanceof Error ? err.message : String(err);
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Execution Logs</h1>
      {loadError && <PageErrorBanner title="Could not load execution logs" message={loadError} />}
      <div className="overflow-x-auto rounded-xl border bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/50">
            <tr>
              <th className="px-4 py-3">Workflow</th>
              <th className="px-4 py-3">Time</th>
              <th className="px-4 py-3">Size (MB)</th>
              <th className="px-4 py-3">Duration</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y dark:divide-slate-800">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-3 font-medium">{l.workflow_name}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{formatTime(l.created_at)}</td>
                <td className="px-4 py-3">{((l.file_size_bytes || 0) / 1048576).toFixed(2)}</td>
                <td className="px-4 py-3 text-xs">{l.duration_ms ? `${l.duration_ms}ms` : '—'}</td>
                <td className="px-4 py-3 capitalize">{l.status}</td>
                <td className="px-4 py-3 text-xs text-rose-500 max-w-xs truncate">
                  {l.error_message || l.fb_video_id || '—'}
                </td>
              </tr>
            ))}
            {logs.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  No execution logs yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
```

### 12. `src/app/(app)/modules/page.tsx` (UPDATED)
*Wrapped `ensureSeedData()` + `fsQuery` in `try/catch` with `<PageErrorBanner />`*

```tsx
import { ensureSeedData } from '@/lib/firebase/bootstrap';
import { fsQuery } from '@/lib/firebase/firestore-rest';
import { PageErrorBanner } from '@/components/PageErrorBanner';
import type { ModuleDefinition } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function ModuleCatalogPage() {
  let modules: ModuleDefinition[] = [];
  let loadError: string | null = null;

  try {
    await ensureSeedData();
    modules = await fsQuery<ModuleDefinition>('module_definitions', {
      where: [{ field: 'is_active', op: 'EQUAL', value: true }],
      orderBy: [{ field: 'sort_order', direction: 'ASCENDING' }],
    });
  } catch (err) {
    console.error('[modules] load error:', err);
    loadError = err instanceof Error ? err.message : String(err);
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Available Modules</h1>
      {loadError && <PageErrorBanner title="Could not load modules" message={loadError} />}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {modules.map((m) => (
          <div key={m.id} className="rounded-xl border bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full" style={{ backgroundColor: m.color }} />
              <h3 className="font-semibold">{m.name}</h3>
            </div>
            <p className="mt-2 text-xs text-slate-500">{m.description}</p>
            <p className="mt-3 text-[11px] font-mono text-indigo-500 capitalize">
              {m.category} · {m.config_schema?.length ?? 0} fields
            </p>
          </div>
        ))}
        {modules.length === 0 && !loadError && (
          <p className="text-sm text-slate-500">No active modules found.</p>
        )}
      </div>
    </div>
  );
}
```

### 13. `src/app/(app)/settings/page.tsx` (UPDATED)
*Wrapped `getSessionProfile()` in `try/catch` (`redirect` outside) with `<PageErrorBanner />`*

```tsx
import { redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';
import { PageErrorBanner } from '@/components/PageErrorBanner';
import type { Profile } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  let session: { userId: string; profile: Profile } | null = null;
  let loadError: string | null = null;

  try {
    session = await getSessionProfile();
  } catch (err) {
    loadError = err instanceof Error ? err.message : String(err);
  }

  if (loadError) {
    return <PageErrorBanner title="Settings Load Error" message={loadError} />;
  }
  if (!session) redirect('/login');

  const { profile } = session;
  return (
    <div className="max-w-xl space-y-4">
      <h1 className="text-2xl font-bold">Account Settings</h1>
      <div className="rounded-xl border bg-white p-5 space-y-2 text-sm dark:border-slate-800 dark:bg-slate-900">
        <p><span className="text-slate-500">Name:</span> {profile.full_name || '—'}</p>
        <p><span className="text-slate-500">Email:</span> {profile.email}</p>
        <p><span className="text-slate-500">Role:</span> <span className="uppercase font-semibold">{profile.role}</span></p>
        <p><span className="text-slate-500">Workflow Limit:</span> {profile.max_workflows ?? 'Unlimited'}</p>
      </div>
    </div>
  );
}
```

### 14. `src/app/(app)/admin/layout.tsx` (UPDATED)
*Wrapped `getSessionProfile()` in `try/catch` (`redirect` outside) with `<PageErrorBanner />`*

```tsx
import { redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';
import { PageErrorBanner } from '@/components/PageErrorBanner';
import type { Profile } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  let session: { userId: string; profile: Profile } | null = null;
  let loadError: string | null = null;

  try {
    session = await getSessionProfile();
  } catch (err) {
    loadError = err instanceof Error ? err.message : String(err);
  }

  if (loadError) {
    return <PageErrorBanner title="Admin Auth Load Error" message={loadError} />;
  }
  if (!session) redirect('/login');
  if (session.profile.role !== 'admin') redirect('/dashboard');

  return <>{children}</>;
}
```

### 15. `src/app/(app)/admin/page.tsx` (UPDATED)
*Wrapped `ensureSeedData()` + `fsCount` calls in `try/catch` with `<PageErrorBanner />`*

```tsx
import Link from 'next/link';
import { ensureSeedData } from '@/lib/firebase/bootstrap';
import { fsCount } from '@/lib/firebase/firestore-rest';
import { PageErrorBanner } from '@/components/PageErrorBanner';

export const dynamic = 'force-dynamic';

export default async function AdminOverviewPage() {
  let users = 0;
  let workflows = 0;
  let modules = 0;
  let logs = 0;
  let loadError: string | null = null;

  try {
    await ensureSeedData();
    [users, workflows, modules, logs] = await Promise.all([
      fsCount('profiles'),
      fsCount('workflows'),
      fsCount('module_definitions'),
      fsCount('execution_logs'),
    ]);
  } catch (err) {
    console.error('[admin] load error:', err);
    loadError = err instanceof Error ? err.message : String(err);
  }

  const cards = [
    { label: 'Total Users', value: users, href: '/admin/users' },
    { label: 'Total Workflows', value: workflows, href: '/admin/logs' },
    { label: 'Registered Modules', value: modules, href: '/admin/modules' },
    { label: 'Total Executions', value: logs, href: '/admin/logs' },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Admin System Control</h1>
      {loadError && <PageErrorBanner title="Could not load admin metrics" message={loadError} />}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <Link
            key={c.label}
            href={c.href}
            className="rounded-xl border bg-white p-5 hover:border-amber-500 dark:border-slate-800 dark:bg-slate-900"
          >
            <p className="text-sm text-slate-500">{c.label}</p>
            <p className="mt-2 text-3xl font-bold">{c.value}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
```

### 16. `src/app/(app)/admin/modules/page.tsx` (UPDATED)
*Wrapped `ensureSeedData()` + `fsQuery` in `try/catch` with `<PageErrorBanner />`*

```tsx
import { ensureSeedData } from '@/lib/firebase/bootstrap';
import { fsQuery } from '@/lib/firebase/firestore-rest';
import { AdminModulesClient } from '@/components/AdminModulesClient';
import { PageErrorBanner } from '@/components/PageErrorBanner';
import type { ModuleDefinition } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function AdminModulesPage() {
  let modules: ModuleDefinition[] = [];
  let loadError: string | null = null;

  try {
    await ensureSeedData();
    modules = await fsQuery<ModuleDefinition>('module_definitions', {
      orderBy: [{ field: 'sort_order', direction: 'ASCENDING' }],
    });
  } catch (err) {
    console.error('[admin/modules] load error:', err);
    loadError = err instanceof Error ? err.message : String(err);
  }

  return (
    <div className="space-y-4">
      {loadError && <PageErrorBanner title="Could not load modules" message={loadError} />}
      <AdminModulesClient initialModules={modules} />
    </div>
  );
}
```

### 17. `src/app/(app)/admin/users/page.tsx` (UPDATED)
*Wrapped `fsQuery` in `try/catch` with `<PageErrorBanner />` and safe date formatting*

```tsx
import { fsQuery } from '@/lib/firebase/firestore-rest';
import { PageErrorBanner } from '@/components/PageErrorBanner';
import type { Profile } from '@/lib/types';

export const dynamic = 'force-dynamic';

function formatDate(value?: string): string {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString();
}

export default async function AdminUsersPage() {
  let users: Profile[] = [];
  let loadError: string | null = null;

  try {
    users = await fsQuery<Profile>('profiles', {
      orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
      limit: 200,
    });
  } catch (err) {
    console.error('[admin/users] load error:', err);
    loadError = err instanceof Error ? err.message : String(err);
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Users &amp; Workflow Limits</h1>
      {loadError && <PageErrorBanner title="Could not load users" message={loadError} />}
      <div className="overflow-x-auto rounded-xl border bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/50">
            <tr>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Max Workflows</th>
              <th className="px-4 py-3">Joined</th>
            </tr>
          </thead>
          <tbody className="divide-y dark:divide-slate-800">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3">{u.email}</td>
                <td className="px-4 py-3 uppercase text-xs font-semibold">{u.role}</td>
                <td className="px-4 py-3">{u.max_workflows ?? 'Unlimited'}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{formatDate(u.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-slate-500">
        Tip: Use <code>PATCH /api/admin/users</code> to update <code>role</code> (<code>admin</code>/<code>user</code>) and <code>max_workflows</code> (<code>null</code> = unlimited).
      </p>
    </div>
  );
}
```

### 18. `src/app/(app)/admin/logs/page.tsx` (UPDATED)
*Wrapped `fsQuery` in `try/catch` with `<PageErrorBanner />`*

```tsx
import { fsQuery } from '@/lib/firebase/firestore-rest';
import { PageErrorBanner } from '@/components/PageErrorBanner';
import type { ExecutionLog } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function AdminGlobalLogsPage() {
  let logs: ExecutionLog[] = [];
  let loadError: string | null = null;

  try {
    logs = await fsQuery<ExecutionLog>('execution_logs', {
      orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
      limit: 100,
    });
  } catch (err) {
    console.error('[admin/logs] load error:', err);
    loadError = err instanceof Error ? err.message : String(err);
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Global System Execution Logs</h1>
      {loadError && <PageErrorBanner title="Could not load global logs" message={loadError} />}
      <div className="overflow-x-auto rounded-xl border bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/50">
            <tr>
              <th className="px-4 py-3">Workflow</th>
              <th className="px-4 py-3">User ID</th>
              <th className="px-4 py-3">Size (MB)</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Error</th>
            </tr>
          </thead>
          <tbody className="divide-y dark:divide-slate-800">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-3 font-medium">{l.workflow_name}</td>
                <td className="px-4 py-3 font-mono text-xs text-slate-400">
                  {String(l.user_id).slice(0, 8)}…
                </td>
                <td className="px-4 py-3">{((l.file_size_bytes || 0) / 1048576).toFixed(2)}</td>
                <td className="px-4 py-3 capitalize">{l.status}</td>
                <td className="px-4 py-3 text-xs text-rose-500 max-w-xs truncate">
                  {l.error_message || '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
```

### 19. `src/app/api/debug/health/route.ts` (ADDED)
*Authenticated (`401` if signed out) JSON diagnostic endpoint checking every Firestore query + boolean env flags (zero secret values leaked)*

```ts
import { NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { ensureSeedData } from '@/lib/firebase/bootstrap';
import { fsCount, fsGetDoc, fsQuery } from '@/lib/firebase/firestore-rest';

export const dynamic = 'force-dynamic';

async function check(fn: () => Promise<unknown>) {
  const start = Date.now();
  try {
    const val = await fn();
    return { ok: true, ms: Date.now() - start, summary: val };
  } catch (err) {
    return {
      ok: false,
      ms: Date.now() - start,
      error: err instanceof Error ? err.message.slice(0, 400) : String(err).slice(0, 400),
    };
  }
}

export async function GET() {
  const user = await getRequestUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: 'Sign in first, then open /api/debug/health.' }, { status: 401 });
  }

  const envFlags = {
    SA_JSON: Boolean(process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim()),
    EMAIL: Boolean(process.env.FIREBASE_CLIENT_EMAIL?.trim()),
    KEY: Boolean(process.env.FIREBASE_PRIVATE_KEY?.trim()),
    ENC: Boolean(process.env.ENCRYPTION_KEY?.trim()),
  };

  const results = {
    seed: await check(async () => {
      await ensureSeedData();
      return 'seeded';
    }),
    system_settings: await check(async () => {
      const doc = await fsGetDoc('system_settings/global');
      return Boolean(doc);
    }),
    modules_query: await check(async () => {
      const rows = await fsQuery('module_definitions', {
        where: [{ field: 'is_active', op: 'EQUAL', value: true }],
        orderBy: [{ field: 'sort_order', direction: 'ASCENDING' }],
      });
      return rows.length;
    }),
    workflows_query: await check(async () => {
      const rows = await fsQuery('workflows', {
        where: [{ field: 'user_id', op: 'EQUAL', value: user.userId }],
        orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
        limit: 6,
      });
      return rows.length;
    }),
    workflows_count: await check(async () =>
      fsCount('workflows', [{ field: 'user_id', op: 'EQUAL', value: user.userId }])
    ),
    logs_query: await check(async () => {
      const rows = await fsQuery('execution_logs', {
        where: [{ field: 'user_id', op: 'EQUAL', value: user.userId }],
        orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
        limit: 25,
      });
      return rows.length;
    }),
  };

  return NextResponse.json({
    ok: Object.values(results).every((r) => r.ok),
    role: user.profile.role,
    envFlags,
    results,
  });
}
```
