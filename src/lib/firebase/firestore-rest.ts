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
    return Object.keys(fields).length === 0 ? { mapValue: {} } : { mapValue: { fields } };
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
  if (typeof val === 'number' || typeof val === 'string' || typeof val === 'boolean') return val;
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
        if (cmp !== 0) return ord.direction === 'DESCENDING' ? -cmp : cmp;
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
      if (options.where.length > 1) {
        const raw = await runStructuredQuery<T>(collection, {
          where: [options.where[0]],
          limit: fallbackLimit,
        });
        return applyClientPostProcess(raw, options, 1);
      }
    }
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
    const rows = await fsQuery(collection, { where: whereFilters, limit: 500 });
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
export type FsBatchWrite =
  | {
      type: 'set';
      path: string;
      data: Record<string, unknown>;
    }
  | {
      type: 'update';
      path: string;
      data: Record<string, unknown>;
      mask?: string[];
    }
  | {
      type: 'delete';
      path: string;
    };

const MAX_BATCH_WRITES = 450;

export async function fsBatchCommit(writes: FsBatchWrite[]): Promise<void> {
  if (writes.length === 0) return;

  for (let i = 0; i < writes.length; i += MAX_BATCH_WRITES) {
    const chunk = writes.slice(i, i + MAX_BATCH_WRITES);
    const payloadWrites = chunk
      .map((w) => {
        const name = `${DB_ROOT}/${encodeDocPath(w.path)}`;
        if (w.type === 'delete') {
          return { delete: name };
        }
        if (w.type === 'update') {
          const fieldPaths = (w.mask ?? Object.keys(w.data)).filter(
            (k) => w.data[k] !== undefined
          );
          if (fieldPaths.length === 0) return null;
          const filteredData: Record<string, unknown> = {};
          for (const k of fieldPaths) {
            filteredData[k] = w.data[k];
          }
          return {
            update: { name, fields: encodeFields(filteredData) },
            updateMask: { fieldPaths },
          };
        }
        return {
          update: { name, fields: encodeFields(w.data) },
        };
      })
      .filter((item) => item !== null);

    if (payloadWrites.length === 0) continue;

    const res = await fsFetch(`${BASE_URL}:commit`, {
      method: 'POST',
      body: JSON.stringify({ writes: payloadWrites }),
    });
    if (!res.ok) throw new Error(await parseErrorMessage(res));
  }
}
