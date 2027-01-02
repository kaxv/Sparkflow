// Server only. Uses Firestore REST + WebCrypto because firebase-admin's gRPC client does not run on Workers.
import 'server-only';

interface ServiceAccount { project_id: string; client_email: string; private_key: string }
type Data = Record<string, unknown>;
type Value = Record<string, unknown>;

export function getServiceAccount(): ServiceAccount | null {
  try {
    const parsed = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON ?? '') as Partial<ServiceAccount> | null;
    return parsed?.project_id && parsed.client_email && parsed.private_key ? (parsed as ServiceAccount) : null;
  } catch {
    return null; // never log the raw value
  }
}

const base64Url = (bytes: Uint8Array): string =>
  btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const encodeJson = (value: unknown): string => base64Url(new TextEncoder().encode(JSON.stringify(value)));

let cached: { token: string; expiresAt: number } | undefined;

async function accessToken(account: ServiceAccount): Promise<string> {
  if (cached && cached.expiresAt > Date.now()) return cached.token;
  const iat = Math.floor(Date.now() / 1000);
  const unsigned = `${encodeJson({ alg: 'RS256', typ: 'JWT' })}.${encodeJson({
    iss: account.client_email, scope: 'https://www.googleapis.com/auth/datastore',
    aud: 'https://oauth2.googleapis.com/token', iat, exp: iat + 3600,
  })}`;
  const der = Uint8Array.from(atob(account.private_key.replace(/-----[^-]+-----|\s/g, '')), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned));
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${unsigned}.${base64Url(new Uint8Array(signature))}`,
    }),
  });
  if (!res.ok) throw new Error(`Service account auth failed (${res.status})`);
  const body = (await res.json()) as { access_token: string; expires_in: number };
  cached = { token: body.access_token, expiresAt: Date.now() + (body.expires_in - 60) * 1000 };
  return cached.token;
}

function toValue(v: unknown, inArray = false): Value {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isSafeInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) {
    // Firestore rejects arrays directly inside arrays, so wrap the inner one.
    if (inArray) return toValue({ items: v });
    return { arrayValue: { values: v.map((item) => toValue(item, true)) } };
  }
  return { mapValue: { fields: toFields(v as Data) } };
}
const toFields = (data: Data): Record<string, Value> =>
  Object.fromEntries(Object.entries(data).map(([k, v]) => [k, toValue(v)]));

function fromValue(v: Value): unknown {
  if ('integerValue' in v) return Number(v.integerValue);
  if ('mapValue' in v) return fromFields((v.mapValue as { fields?: Record<string, Value> }).fields);
  if ('arrayValue' in v) return ((v.arrayValue as { values?: Value[] }).values ?? []).map(fromValue);
  if ('nullValue' in v) return null;
  return Object.values(v)[0];
}
const fromFields = (fields: Record<string, Value> = {}): Data =>
  Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, fromValue(v)]));

async function request(path: string, init: RequestInit = {}): Promise<Response> {
  const account = getServiceAccount();
  if (!account) throw new Error('Server credentials are not configured');
  return fetch(`https://firestore.googleapis.com/v1/projects/${account.project_id}/databases/(default)/documents/${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${await accessToken(account)}`, 'Content-Type': 'application/json' },
  });
}

export async function adminGet<T>(path: string): Promise<T | null> {
  const res = await request(path);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Firestore read failed (${res.status})`);
  return fromFields(((await res.json()) as { fields?: Record<string, Value> }).fields) as T;
}

/** Updates only the given top-level fields of an existing document. */
export async function adminUpdate(path: string, data: Data): Promise<void> {
  const mask = Object.keys(data).map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join('&');
  const res = await request(`${path}?${mask}&currentDocument.exists=true`, {
    method: 'PATCH', body: JSON.stringify({ fields: toFields(data) }),
  });
  if (!res.ok) throw new Error(`Firestore write failed (${res.status})`);
}
