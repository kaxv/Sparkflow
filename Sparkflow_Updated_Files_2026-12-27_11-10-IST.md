# Sparkflow — Firebase Migration: Updated, Added & Deleted Files (2026-12-27_11-10-IST)

Migration from **Supabase + Cloudflare Workers** → **Firebase (Auth + Cloud Firestore) + Cloudflare Workers (`sparkflow-6df30`)**.

## Files to DELETE (Old Supabase Files)

| # | Exact File Path | Reason |
|---|-----------------|--------|
| 1 | `supabase/schema.sql` | Replaced by Cloud Firestore (`src/lib/firebase/bootstrap.ts` auto-seeding + `firebase/firestore.rules` + `firebase/firestore.indexes.json`) |
| 2 | `src/lib/supabase/client.ts` | Replaced by `src/lib/firebase/client.ts` |
| 3 | `src/lib/supabase/server.ts` | Replaced by `src/lib/firebase/firestore-rest.ts` + `src/lib/firebase/server-auth.ts` |
| 4 | `src/lib/supabase/admin.ts` | Replaced by `src/lib/firebase/firestore-rest.ts` (Service Account OAuth2 JWT REST API) |

## Summary of Added & Updated Files

| # | Status | Exact File Path | Change Summary |
|---|--------|-----------------|----------------|
| 1 | **ADDED** | `firebase.json` | Firebase CLI config pointing to Firestore rules & composite indexes |
| 2 | **ADDED** | `firebase/firestore.rules` | Strict Cloud Firestore Security Rules (zero client writes; secrets & workflows server-only; realtime logs/listeners owner-scoped) |
| 3 | **ADDED** | `firebase/firestore.indexes.json` | Firestore composite indexes for workflows, execution_logs, credentials, module_definitions |
| 4 | **ADDED** | `src/lib/firebase/config.ts` | Firebase Web config for `sparkflow-6df30` with `NEXT_PUBLIC_FIREBASE_*` env overrides |
| 5 | **ADDED** | `src/lib/firebase/client.ts` | Browser-only Firebase App, Auth (`browserLocalPersistence`), and Firestore initializer |
| 6 | **ADDED** | `src/lib/firebase/server-auth.ts` | Pure Web Crypto RS256 Firebase ID token verifier (JWKs) + Service Account OAuth2 token minter (zero `firebase-admin` / zero `node:*`) |
| 7 | **ADDED** | `src/lib/firebase/firestore-rest.ts` | Cloud Firestore REST API v1 client (`fsGetDoc`, `fsSetDoc`, `fsCreateDoc`, `fsUpdateDoc`, `fsDeleteDoc`, `fsQuery`, `fsCount`, `fsIncrementWorkflowStats`) |
| 8 | **ADDED** | `src/lib/firebase/bootstrap.ts` | Idempotent auto-seeding for `system_settings/global` and the 3 core `module_definitions` |
| 9 | **ADDED** | `src/components/AuthSessionSync.tsx` | Syncs Firebase Auth ID token refreshes silently into HttpOnly `sf_session` cookie |
| 10 | **ADDED** | `src/app/api/auth/config/route.ts` | Public endpoint returning `{ allow_public_signups }` |
| 11 | **ADDED** | `src/app/api/auth/session/route.ts` | Verifies Firebase ID token, creates `profiles/{uid}` (enforcing signup toggle), sets/clears HttpOnly `sf_session` cookie |
| 12 | **UPDATED** | `package.json` | Removed `@supabase/ssr` & `@supabase/supabase-js`; added `firebase` v11 (`2.0.0`) |
| 13 | **UPDATED** | `.env.example` | Replaced Supabase keys with Firebase Web config + `FIREBASE_CLIENT_EMAIL` & `FIREBASE_PRIVATE_KEY` |
| 14 | **UPDATED** | `.dev.vars.example` | Replaced Supabase vars with Firebase secrets for Wrangler local preview |
| 15 | **UPDATED** | `.gitignore` | Added Firebase debug/cache ignores + `*firebase-adminsdk*.json` / `service-account*.json` safety rules |
| 16 | **UPDATED** | `README.md` | Full Firebase + Cloudflare Workers setup, rules/indexes, secrets, and admin promotion guide |
| 17 | **UPDATED** | `src/lib/types.ts` | Added `SystemSettings` interface and optional metadata/audit fields |
| 18 | **UPDATED** | `src/lib/auth.ts` | Replaced Supabase auth with `sf_session` cookie + Web Crypto Firebase token check + Firestore profile load |
| 19 | **UPDATED** | `src/middleware.ts` | Protected routes via Web Crypto RS256 verification of `sf_session` cookie; excluded `/api/auth/` |
| 20 | **UPDATED** | `src/app/layout.tsx` | Updated description to Firebase & Cloudflare Workers |
| 21 | **UPDATED** | `src/app/login/page.tsx` | Firebase Email/Password Login & Signup + session cookie sync + auto-restore |
| 22 | **UPDATED** | `src/components/AppShell.tsx` | Added `<AuthSessionSync />` and Firebase `signOut` + `/api/auth/session` DELETE logout |
| 23 | **UPDATED** | `src/components/DashboardClient.tsx` | Replaced Supabase Realtime with Cloud Firestore `onSnapshot` (no double-counting + missing-index warning) |
| 24 | **UPDATED** | `src/components/WorkflowBuilder.tsx` | Replaced Supabase test listener with secret-free Firestore `workflow_test_listeners/{id}` `onSnapshot` |
| 25 | **UPDATED** | `src/app/api/webhook/[id]/route.ts` | Switched DB/logs/stats/test capture to Firestore REST + atomic `updateTransforms` while keeping Web Streams + Meta chunked uploads |
| 26 | **UPDATED** | `src/app/api/workflows/route.ts` | Firestore CRUD, fast `fsCount`, status filter, case-insensitive name search, and `workflow_test_listeners` sync |
| 27 | **UPDATED** | `src/app/api/workflows/[id]/route.ts` | Firestore GET/PATCH/DELETE with ownership checks and `workflow_test_listeners` sync |
| 28 | **UPDATED** | `src/app/api/modules/route.ts` | Firestore active module catalog query |
| 29 | **UPDATED** | `src/app/api/credentials/route.ts` | Firestore encrypted credentials vault with ownership check on DELETE |
| 30 | **UPDATED** | `src/app/api/admin/modules/route.ts` | Firestore admin module list/create (`slug` as doc ID, 409 duplicate check) |
| 31 | **UPDATED** | `src/app/api/admin/modules/[id]/route.ts` | Firestore admin module PATCH/DELETE |
| 32 | **UPDATED** | `src/app/api/admin/settings/route.ts` | Added admin `GET` + `PATCH` for `system_settings/global` |
| 33 | **UPDATED** | `src/app/api/admin/users/route.ts` | Firestore admin role/limit update |
| 34 | **UPDATED** | `src/app/(app)/dashboard/page.tsx` | Firestore SSR counts, stats projection, recent workflows & logs |
| 35 | **UPDATED** | `src/app/(app)/workflows/new/page.tsx` | Auto-seed + Firestore active modules query |
| 36 | **UPDATED** | `src/app/(app)/workflows/[id]/page.tsx` | Firestore workflow fetch + ownership check + secret masking |
| 37 | **UPDATED** | `src/app/(app)/logs/page.tsx` | Firestore user execution logs query |
| 38 | **UPDATED** | `src/app/(app)/modules/page.tsx` | Auto-seed + Firestore module catalog query |
| 39 | **UPDATED** | `src/app/(app)/admin/page.tsx` | Auto-seed + Firestore `fsCount` overview metrics |
| 40 | **UPDATED** | `src/app/(app)/admin/modules/page.tsx` | Auto-seed + Firestore admin modules list |
| 41 | **UPDATED** | `src/app/(app)/admin/users/page.tsx` | Firestore profiles list |
| 42 | **UPDATED** | `src/app/(app)/admin/logs/page.tsx` | Firestore global execution logs |
| 43 | **UPDATED** | `src/app/(app)/admin/settings/page.tsx` | Loads/saves via `/api/admin/settings` instead of client Supabase read |

---

## Full Code of Every Added / Updated File

### 1. `firebase.json` (ADDED)
*Firebase CLI config pointing to Firestore rules & composite indexes*

```json
{
  "firestore": {
    "rules": "firebase/firestore.rules",
    "indexes": "firebase/firestore.indexes.json"
  }
}
```

### 2. `firebase/firestore.rules` (ADDED)
*Strict Cloud Firestore Security Rules (zero client writes; secrets & workflows server-only; realtime logs/listeners owner-scoped)*

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isSignedIn() {
      return request.auth != null;
    }

    function isAdmin() {
      return isSignedIn()
        && exists(/databases/$(database)/documents/profiles/$(request.auth.uid))
        && get(/databases/$(database)/documents/profiles/$(request.auth.uid)).data.role == 'admin';
    }

    // All writes happen strictly on the server via verified Service Account REST API.
    // Direct client writes are completely disabled.

    match /profiles/{uid} {
      allow read: if isSignedIn() && (request.auth.uid == uid || isAdmin());
      allow write: if false;
    }

    // Server-only collections (encrypted secrets & admin settings never exposed directly to browsers)
    match /system_settings/{docId} {
      allow read, write: if false;
    }

    match /module_definitions/{slug} {
      allow read, write: if false;
    }

    match /credentials/{credId} {
      allow read, write: if false;
    }

    match /workflows/{workflowId} {
      allow read, write: if false;
    }

    // Realtime test payload listener mirror (contains NO encrypted secrets)
    match /workflow_test_listeners/{workflowId} {
      allow read: if isSignedIn() && resource.data.user_id == request.auth.uid;
      allow write: if false;
    }

    // Realtime execution logs (Dashboard live updates)
    match /execution_logs/{logId} {
      allow read: if isSignedIn() && (resource.data.user_id == request.auth.uid || isAdmin());
      allow write: if false;
    }

    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

### 3. `firebase/firestore.indexes.json` (ADDED)
*Firestore composite indexes for workflows, execution_logs, credentials, module_definitions*

```json
{
  "indexes": [
    {
      "collectionGroup": "workflows",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "user_id", "order": "ASCENDING" },
        { "fieldPath": "created_at", "order": "DESCENDING" }
      ]
    },
    {
      "collectionGroup": "workflows",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "user_id", "order": "ASCENDING" },
        { "fieldPath": "is_active", "order": "ASCENDING" },
        { "fieldPath": "created_at", "order": "DESCENDING" }
      ]
    },
    {
      "collectionGroup": "execution_logs",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "user_id", "order": "ASCENDING" },
        { "fieldPath": "created_at", "order": "DESCENDING" }
      ]
    },
    {
      "collectionGroup": "credentials",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "user_id", "order": "ASCENDING" },
        { "fieldPath": "created_at", "order": "DESCENDING" }
      ]
    },
    {
      "collectionGroup": "module_definitions",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "is_active", "order": "ASCENDING" },
        { "fieldPath": "sort_order", "order": "ASCENDING" }
      ]
    }
  ],
  "fieldOverrides": []
}
```

### 4. `src/lib/firebase/config.ts` (ADDED)
*Firebase Web config for `sparkflow-6df30` with `NEXT_PUBLIC_FIREBASE_*` env overrides*

```ts
export const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'AIzaSyBBtw2zTyT5b-F4d-4PbrTM9qFZF6IbG5U',
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || 'sparkflow-6df30.firebaseapp.com',
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'sparkflow-6df30',
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || 'sparkflow-6df30.firebasestorage.app',
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '1014588869625',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || '1:1014588869625:web:df7f3860a00d9826148b28',
};

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const SESSION_COOKIE_NAME = 'sf_session';
```

### 5. `src/lib/firebase/client.ts` (ADDED)
*Browser-only Firebase App, Auth (`browserLocalPersistence`), and Firestore initializer*

```ts
'use client';
import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { browserLocalPersistence, getAuth, setPersistence, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { firebaseConfig } from './config';

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;

export function getFirebaseApp(): FirebaseApp {
  if (!cachedApp) {
    cachedApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  }
  return cachedApp;
}

export function getFirebaseAuth(): Auth {
  if (!cachedAuth) {
    cachedAuth = getAuth(getFirebaseApp());
    if (typeof window !== 'undefined') {
      void setPersistence(cachedAuth, browserLocalPersistence).catch(() => {});
    }
  }
  return cachedAuth;
}

export function getFirebaseDb(): Firestore {
  if (!cachedDb) {
    cachedDb = getFirestore(getFirebaseApp());
  }
  return cachedDb;
}
```

### 6. `src/lib/firebase/server-auth.ts` (ADDED)
*Pure Web Crypto RS256 Firebase ID token verifier (JWKs) + Service Account OAuth2 token minter (zero `firebase-admin` / zero `node:*`)*

```ts
import { FIREBASE_PROJECT_ID } from './config';

const GOOGLE_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const FIRESTORE_SCOPE = 'https://www.googleapis.com/auth/datastore';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  name?: string;
  exp: number;
}

interface JwkEntry extends JsonWebKey {
  kid?: string;
}

let jwkCache: { keys: JwkEntry[]; expiresAt: number } | null = null;
let oauthCache: { token: string; expiresAt: number; clientEmail: string } | null = null;

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(input.length / 4) * 4, '=');
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function jsonToBase64Url(obj: Record<string, unknown>): string {
  return bytesToBase64Url(encoder.encode(JSON.stringify(obj)));
}

function parseMaxAge(cacheControl: string | null): number {
  if (!cacheControl) return 3600;
  const m = /max-age=(\d+)/i.exec(cacheControl);
  return m ? Math.max(300, Number(m[1])) : 3600;
}

async function getGoogleJwks(forceRefresh = false): Promise<JwkEntry[]> {
  if (!forceRefresh && jwkCache && Date.now() < jwkCache.expiresAt) {
    return jwkCache.keys;
  }
  const res = await fetch(GOOGLE_JWKS_URL, { signal: AbortSignal.timeout(8_000) });
  if (!res.ok) throw new Error(`Failed to fetch Firebase public JWKs (${res.status}).`);
  const data = (await res.json()) as { keys?: JwkEntry[] };
  const keys = data.keys ?? [];
  const ttlSec = parseMaxAge(res.headers.get('cache-control'));
  jwkCache = { keys, expiresAt: Date.now() + (ttlSec - 60) * 1000 };
  return keys;
}

export async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseUser | null> {
  if (!idToken || typeof idToken !== 'string') return null;
  const parts = idToken.split('.');
  if (parts.length !== 3) return null;

  let header: { alg?: string; kid?: string };
  let payload: {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    auth_time?: number;
    email?: string;
    email_verified?: boolean;
    name?: string;
  };

  try {
    header = JSON.parse(decoder.decode(base64UrlToBytes(parts[0])));
    payload = JSON.parse(decoder.decode(base64UrlToBytes(parts[1])));
  } catch {
    return null;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;

  if (header.alg !== 'RS256' || !header.kid) return null;
  if (payload.aud !== FIREBASE_PROJECT_ID) return null;
  if (payload.iss !== expectedIssuer) return null;
  if (!payload.sub || typeof payload.sub !== 'string' || payload.sub.length > 128) return null;
  if (!payload.exp || payload.exp <= nowSec) return null;
  if (!payload.iat || payload.iat > nowSec + 300) return null;
  if (payload.auth_time && payload.auth_time > nowSec + 300) return null;

  try {
    let jwks = await getGoogleJwks(false);
    let jwk = jwks.find((k) => k.kid === header.kid);
    if (!jwk) {
      jwks = await getGoogleJwks(true);
      jwk = jwks.find((k) => k.kid === header.kid);
    }
    if (!jwk) return null;

    const cryptoKey = await globalThis.crypto.subtle.importKey(
      'jwk',
      jwk,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify']
    );

    const signedBytes = encoder.encode(`${parts[0]}.${parts[1]}`);
    const sigBytes = base64UrlToBytes(parts[2]);

    const ok = await globalThis.crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      cryptoKey,
      sigBytes as BufferSource,
      signedBytes as BufferSource
    );
    if (!ok) return null;

    return {
      uid: payload.sub,
      email: payload.email || '',
      emailVerified: Boolean(payload.email_verified),
      name: payload.name,
      exp: payload.exp,
    };
  } catch {
    return null;
  }
}

function pemToDerBytes(rawPem: string): Uint8Array {
  const normalized = rawPem.replace(/\\n/g, '\n').replace(/^"|"$/g, '');
  const body = normalized
    .replace(/-----BEGIN [A-Z ]+-----/g, '')
    .replace(/-----END [A-Z ]+-----/g, '')
    .replace(/\s+/g, '');
  const binary = atob(body);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export async function getFirestoreAccessToken(): Promise<string> {
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKeyPem = process.env.FIREBASE_PRIVATE_KEY;

  if (!clientEmail || !privateKeyPem) {
    throw new Error(
      'Missing FIREBASE_CLIENT_EMAIL or FIREBASE_PRIVATE_KEY secrets. Add your Firebase Service Account credentials in .dev.vars / Wrangler secrets.'
    );
  }

  if (
    oauthCache &&
    oauthCache.clientEmail === clientEmail &&
    Date.now() < oauthCache.expiresAt
  ) {
    return oauthCache.token;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const headerB64 = jsonToBase64Url({ alg: 'RS256', typ: 'JWT' });
  const claimB64 = jsonToBase64Url({
    iss: clientEmail,
    scope: FIRESTORE_SCOPE,
    aud: GOOGLE_TOKEN_URL,
    iat: nowSec,
    exp: nowSec + 3600,
  });

  const unsignedJwt = `${headerB64}.${claimB64}`;
  const pkcs8Bytes = pemToDerBytes(privateKeyPem);
  const signingKey = await globalThis.crypto.subtle.importKey(
    'pkcs8',
    pkcs8Bytes as BufferSource,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const signatureBuf = await globalThis.crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    signingKey,
    encoder.encode(unsignedJwt) as BufferSource
  );
  const assertion = `${unsignedJwt}.${bytesToBase64Url(new Uint8Array(signatureBuf))}`;

  const tokenRes = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }).toString(),
    signal: AbortSignal.timeout(10_000),
  });

  const tokenData = (await tokenRes.json().catch(() => ({}))) as {
    access_token?: string;
    expires_in?: number;
    error_description?: string;
    error?: string;
  };

  if (!tokenRes.ok || !tokenData.access_token) {
    throw new Error(
      tokenData.error_description ||
        tokenData.error ||
        `Failed to exchange Firebase service account JWT (${tokenRes.status}).`
    );
  }

  const expiresInSec = Number(tokenData.expires_in ?? 3600);
  oauthCache = {
    token: tokenData.access_token,
    expiresAt: Date.now() + Math.max(60, expiresInSec - 120) * 1000,
    clientEmail,
  };
  return tokenData.access_token;
}
```

### 7. `src/lib/firebase/firestore-rest.ts` (ADDED)
*Cloud Firestore REST API v1 client (`fsGetDoc`, `fsSetDoc`, `fsCreateDoc`, `fsUpdateDoc`, `fsDeleteDoc`, `fsQuery`, `fsCount`, `fsIncrementWorkflowStats`)*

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

export interface FsQueryOptions {
  where?: FsWhereFilter[];
  orderBy?: { field: string; direction?: 'ASCENDING' | 'DESCENDING' }[];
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

export async function fsQuery<T = Record<string, unknown>>(
  collection: string,
  options: FsQueryOptions = {}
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

export async function fsCount(collection: string, whereFilters?: FsWhereFilter[]): Promise<number> {
  const structuredQuery: Record<string, unknown> = {
    from: [{ collectionId: collection }],
  };
  const where = buildWhereClause(whereFilters);
  if (where) structuredQuery.where = where;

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

### 8. `src/lib/firebase/bootstrap.ts` (ADDED)
*Idempotent auto-seeding for `system_settings/global` and the 3 core `module_definitions`*

```ts
import { fsGetDoc, fsSetDoc, fsUpdateDoc } from './firestore-rest';
import type { ModuleDefinition, SystemSettings } from '../types';

export const DEFAULT_SETTINGS: SystemSettings = {
  site_name: 'Sparkflow',
  allow_public_signups: true,
  max_file_size_mb: 100,
  default_workflow_limit: null,
  seeded_modules_v1: true,
};

const CORE_MODULES: Omit<ModuleDefinition, 'id'>[] = [
  {
    slug: 'webhook_trigger',
    name: 'Webhook Trigger',
    description: 'Generates a unique POST endpoint URL to receive JSON payloads and trigger your workflow.',
    category: 'trigger',
    icon: 'Webhook',
    color: '#8b5cf6',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      {
        key: 'webhook_name',
        label: 'Webhook Name',
        type: 'text',
        required: true,
        placeholder: 'e.g., Daily Video Automation',
      },
    ],
    is_active: true,
    is_system: true,
    sort_order: 1,
  },
  {
    slug: 'http_downloader',
    name: 'HTTP File Downloader',
    description:
      'Streams the incoming media URL directly via Cloudflare Workers Web Streams (chunked for large files, zero /tmp writes).',
    category: 'downloader',
    icon: 'Download',
    color: '#0ea5e9',
    endpoint_template: null,
    http_method: 'GET',
    config_schema: [
      {
        key: 'url_field',
        label: 'Video/File URL Field (from Webhook JSON)',
        type: 'variable_mapper',
        required: true,
        placeholder: 'video_url or data.file_url',
      },
      {
        key: 'content_type',
        label: 'Fallback MIME Type',
        type: 'select',
        required: false,
        options: ['video/mp4', 'video/quicktime', 'video/webm'],
      },
    ],
    is_active: true,
    is_system: true,
    sort_order: 2,
  },
  {
    slug: 'facebook_video_uploader',
    name: 'Facebook Pages Video Uploader',
    description:
      'Streams video to Facebook Pages via Graph API v21.0 (direct FormData <= 15 MB, resumable 4 MB chunks > 15 MB).',
    category: 'action',
    icon: 'Video',
    color: '#2563eb',
    endpoint_template: 'https://graph-video.facebook.com/v21.0/{page_id}/videos',
    http_method: 'POST',
    config_schema: [
      {
        key: 'page_id',
        label: 'Facebook Page ID',
        type: 'text',
        required: true,
        placeholder: '123456789012345',
      },
      {
        key: 'page_access_token',
        label: 'Page Access Token (AES-256-GCM Encrypted)',
        type: 'password_encrypted',
        required: true,
        placeholder: 'EAAG...',
      },
      {
        key: 'caption',
        label: 'Post Caption / Description',
        type: 'textarea',
        required: false,
        placeholder: '{{title}}\n\n{{description}}',
      },
    ],
    is_active: true,
    is_system: true,
    sort_order: 3,
  },
];

let isolateBootstrapped = false;

export async function ensureSeedData(): Promise<void> {
  if (isolateBootstrapped) return;
  const now = new Date().toISOString();

  const existing = await fsGetDoc<SystemSettings>('system_settings/global');
  if (!existing) {
    await fsSetDoc('system_settings/global', { ...DEFAULT_SETTINGS, updated_at: now });
    await Promise.all(
      CORE_MODULES.map((m) =>
        fsSetDoc(`module_definitions/${m.slug}`, {
          ...m,
          created_at: now,
          updated_at: now,
        })
      )
    );
    isolateBootstrapped = true;
    return;
  }

  if (!existing.seeded_modules_v1) {
    await Promise.all(
      CORE_MODULES.map(async (m) => {
        const mod = await fsGetDoc(`module_definitions/${m.slug}`);
        if (!mod) {
          await fsSetDoc(`module_definitions/${m.slug}`, {
            ...m,
            created_at: now,
            updated_at: now,
          });
        }
      })
    );
    await fsUpdateDoc('system_settings/global', { seeded_modules_v1: true, updated_at: now });
  }

  isolateBootstrapped = true;
}

export async function getSystemSettings(): Promise<SystemSettings> {
  await ensureSeedData();
  const doc = await fsGetDoc<SystemSettings>('system_settings/global');
  return doc ? { ...DEFAULT_SETTINGS, ...doc } : DEFAULT_SETTINGS;
}
```

### 9. `src/components/AuthSessionSync.tsx` (ADDED)
*Syncs Firebase Auth ID token refreshes silently into HttpOnly `sf_session` cookie*

```tsx
'use client';
import { useEffect, useRef } from 'react';
import { onIdTokenChanged } from 'firebase/auth';
import { getFirebaseAuth } from '@/lib/firebase/client';

export function AuthSessionSync() {
  const lastSyncRef = useRef<{ token: string; at: number } | null>(null);

  useEffect(() => {
    const auth = getFirebaseAuth();
    const unsub = onIdTokenChanged(auth, async (user) => {
      if (!user) return;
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
    return () => unsub();
  }, []);

  return null;
}
```

### 10. `src/app/api/auth/config/route.ts` (ADDED)
*Public endpoint returning `{ allow_public_signups }`*

```ts
import { NextResponse } from 'next/server';
import { getSystemSettings } from '@/lib/firebase/bootstrap';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const settings = await getSystemSettings();
    return NextResponse.json({ allow_public_signups: Boolean(settings.allow_public_signups) });
  } catch {
    return NextResponse.json({ allow_public_signups: true });
  }
}
```

### 11. `src/app/api/auth/session/route.ts` (ADDED)
*Verifies Firebase ID token, creates `profiles/{uid}` (enforcing signup toggle), sets/clears HttpOnly `sf_session` cookie*

```ts
import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE_NAME } from '@/lib/firebase/config';
import { ensureSeedData, getSystemSettings } from '@/lib/firebase/bootstrap';
import { fsGetDoc, fsSetDoc } from '@/lib/firebase/firestore-rest';
import { verifyFirebaseIdToken } from '@/lib/firebase/server-auth';
import type { Profile } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  let body: { idToken?: string; fullName?: string } = {};
  try {
    body = (await req.json()) as { idToken?: string; fullName?: string };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (!body.idToken) {
    return NextResponse.json({ error: 'Missing idToken.' }, { status: 400 });
  }

  const decoded = await verifyFirebaseIdToken(body.idToken);
  if (!decoded) {
    return NextResponse.json({ error: 'Invalid or expired Firebase ID token.' }, { status: 401 });
  }

  await ensureSeedData();
  let profile = await fsGetDoc<Profile>(`profiles/${decoded.uid}`);

  if (!profile) {
    const settings = await getSystemSettings();
    if (!settings.allow_public_signups) {
      return NextResponse.json(
        { error: 'Public signups are currently disabled by the administrator.' },
        { status: 403 }
      );
    }

    const email = decoded.email || '';
    const newProfile: Omit<Profile, 'id'> = {
      email,
      full_name: body.fullName?.trim() || decoded.name || email.split('@')[0] || 'User',
      role: 'user',
      max_workflows: settings.default_workflow_limit ?? null,
      created_at: new Date().toISOString(),
    };
    profile = await fsSetDoc<Profile>(`profiles/${decoded.uid}`, newProfile);
  }

  const isHttps =
    req.headers.get('x-forwarded-proto') === 'https' || req.url.startsWith('https://');
  const remainingSec = Math.max(60, Math.min(3600, decoded.exp - Math.floor(Date.now() / 1000)));

  const res = NextResponse.json({ ok: true, profile });
  res.cookies.set(SESSION_COOKIE_NAME, body.idToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    path: '/',
    maxAge: remainingSec,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE_NAME);
  return res;
}
```

### 12. `package.json` (UPDATED)
*Removed `@supabase/ssr` & `@supabase/supabase-js`; added `firebase` v11 (`2.0.0`)*

```json
{
  "name": "sparkflow",
  "version": "2.0.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint",
    "build:cf": "opennextjs-cloudflare build",
    "preview": "opennextjs-cloudflare build && opennextjs-cloudflare preview",
    "deploy": "opennextjs-cloudflare build && opennextjs-cloudflare deploy",
    "upload": "opennextjs-cloudflare build && opennextjs-cloudflare upload",
    "cf-typegen": "wrangler types --env-interface CloudflareEnv cloudflare-env.d.ts"
  },
  "dependencies": {
    "firebase": "^11.1.0",
    "lucide-react": "^0.469.0",
    "next": "^15.1.3",
    "react": "^19.0.0",
    "react-dom": "^19.0.0"
  },
  "devDependencies": {
    "@opennextjs/cloudflare": "^1.0.0",
    "@types/node": "^22.10.2",
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "autoprefixer": "^10.4.20",
    "postcss": "^8.4.49",
    "tailwindcss": "^3.4.17",
    "typescript": "^5.7.2",
    "wrangler": "^4.0.0"
  }
}
```

### 13. `.env.example` (UPDATED)
*Replaced Supabase keys with Firebase Web config + `FIREBASE_CLIENT_EMAIL` & `FIREBASE_PRIVATE_KEY`*

```text
# Firebase Web Config (safe for client bundle; defaults match sparkflow-6df30)
NEXT_PUBLIC_FIREBASE_API_KEY=AIzaSyBBtw2zTyT5b-F4d-4PbrTM9qFZF6IbG5U
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=sparkflow-6df30.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=sparkflow-6df30
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=sparkflow-6df30.firebasestorage.app
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=1014588869625
NEXT_PUBLIC_FIREBASE_APP_ID=1:1014588869625:web:df7f3860a00d9826148b28

# Server-Only Secrets (NEVER commit real values! Put in .dev.vars & `wrangler secret put`)
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxxxx@sparkflow-6df30.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nYOUR_PRIVATE_KEY_HERE\n-----END PRIVATE KEY-----\n"

# 64 hex chars (32 bytes): node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
ENCRYPTION_KEY=REPLACE_WITH_64_HEX_CHARACTER_KEY
NEXT_PUBLIC_APP_URL=https://sparkflow.YOUR-SUBDOMAIN.workers.dev
```

### 14. `.dev.vars.example` (UPDATED)
*Replaced Supabase vars with Firebase secrets for Wrangler local preview*

```text
# Copy to .dev.vars for local Cloudflare Wrangler preview (`npm run preview`)
NEXT_PUBLIC_FIREBASE_API_KEY=AIzaSyBBtw2zTyT5b-F4d-4PbrTM9qFZF6IbG5U
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=sparkflow-6df30.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=sparkflow-6df30
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=sparkflow-6df30.firebasestorage.app
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=1014588869625
NEXT_PUBLIC_FIREBASE_APP_ID=1:1014588869625:web:df7f3860a00d9826148b28
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxxxx@sparkflow-6df30.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nYOUR_PRIVATE_KEY_HERE\n-----END PRIVATE KEY-----\n"
ENCRYPTION_KEY=REPLACE_WITH_64_HEX_CHARACTER_KEY
NEXT_PUBLIC_APP_URL=http://localhost:8787
```

### 15. `.gitignore` (UPDATED)
*Added Firebase debug/cache ignores + `*firebase-adminsdk*.json` / `service-account*.json` safety rules*

```text
# dependencies
/node_modules
/.pnp
.pnp.js

# testing
/coverage

# next.js, cloudflare opennext & firebase
/.next/
/.open-next/
/.wrangler/
/.firebase/
/out/
/build
cloudflare-env.d.ts
firebase-debug.log
firestore-debug.log

# service account keys (NEVER commit!)
*firebase-adminsdk*.json
service-account*.json

# misc
.DS_Store
*.pem
*.tsbuildinfo
next-env.d.ts

# local env & wrangler secrets (NEVER commit secrets!)
.env
.env.local
.env.development.local
.env.test.local
.env.production.local
.dev.vars
.dev.vars.*
!.dev.vars.example
```

### 16. `README.md` (UPDATED)
*Full Firebase + Cloudflare Workers setup, rules/indexes, secrets, and admin promotion guide*

````markdown
# Sparkflow (Firebase + Cloudflare Workers Edition)

Full-stack, secure workflow automation web application (similar to Make.com) built with **Next.js 15 (App Router)**, **TypeScript**, **Tailwind CSS**, **Firebase (Authentication + Cloud Firestore)**, and **Cloudflare Workers** (`@opennextjs/cloudflare`).

## Why Zero `firebase-admin`?
Standard `firebase-admin` relies on Node-only gRPC/HTTP2/crypto packages that fail or bloat bundles on Cloudflare Workers. Sparkflow uses:
- **Client SDK (`firebase` v11)** in the browser for Email/Password Auth and realtime Cloud Firestore `onSnapshot` listeners (`execution_logs` + `workflow_test_listeners`).
- **Pure Web Crypto RS256** (`src/lib/firebase/server-auth.ts`) to verify Firebase ID tokens against Google's public JWKs and mint short-lived OAuth2 tokens from your Service Account (`PKCS#8`).
- **Cloud Firestore REST API v1** (`src/lib/firebase/firestore-rest.ts`) with atomic `updateTransforms` stats increments — zero `node:*` imports, runs natively on Cloudflare Workers and Node.js 20+.
- **AES-256-GCM Credential Encryption** (`src/lib/crypto.ts`) via Web Crypto `crypto.subtle` for Facebook Page Access Tokens and any Admin-defined secret module field.
- **Cloudflare-safe SSRF Guard** (`src/lib/url-guard.ts`) + **Web Streams Meta Graph API v21.0 Video Uploader** (direct `FormData` <= 15 MB, 4 MB resumable chunks > 15 MB, zero `/tmp` writes).

## Quick Setup & Deploy

### 1. Install dependencies (Node.js 20+ / GitHub Codespaces)
```bash
npm install
```

### 2. Firebase Console Setup (`sparkflow-6df30`)
1. Open [Firebase Console](https://console.firebase.google.com) → project **`sparkflow-6df30`**.
2. **Authentication → Sign-in method:** Enable **Email/Password**.
3. **Firestore Database:** Create database (Production mode).
4. **Firestore → Rules:** Paste the contents of `firebase/firestore.rules` and click **Publish**.
5. **Firestore → Indexes:** Deploy `firebase/firestore.indexes.json` via Firebase CLI (`firebase deploy --only firestore`), OR click the auto-generated index link if Firestore logs an index error on first run.
6. **Service Account Credentials (Server-side REST access):**
   - Go to **Project Settings → Service accounts → Generate new private key**.
   - Download the JSON file and keep it private (**NEVER commit it to Git!**).
   - Copy `client_email` → `FIREBASE_CLIENT_EMAIL` and `private_key` → `FIREBASE_PRIVATE_KEY`.

### 3. Local Environment Files (`.env.local` & `.dev.vars`)
- Copy `.env.example` → `.env.local` (for `npm run dev`) and `.env.production.local` (so `NEXT_PUBLIC_*` inline at build time during `npm run deploy`).
- Copy `.dev.vars.example` → `.dev.vars` (for `npm run preview` with Wrangler).
- Generate a 64-hex `ENCRYPTION_KEY`:
  ```bash
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```

### 4. Set Secrets & Deploy on Cloudflare Workers
```bash
npx wrangler login
npx wrangler secret put FIREBASE_CLIENT_EMAIL
npx wrangler secret put FIREBASE_PRIVATE_KEY
npx wrangler secret put ENCRYPTION_KEY
npx wrangler secret put NEXT_PUBLIC_APP_URL
npx wrangler secret put NEXT_PUBLIC_FIREBASE_API_KEY
npx wrangler secret put NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN
npx wrangler secret put NEXT_PUBLIC_FIREBASE_PROJECT_ID
npx wrangler secret put NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET
npx wrangler secret put NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID
npx wrangler secret put NEXT_PUBLIC_FIREBASE_APP_ID

npm run deploy
```
*(When pasting `FIREBASE_PRIVATE_KEY` into `wrangler secret put`, keep literal `\n` escapes or the PEM line breaks as stored in the JSON file — `server-auth.ts` normalizes both automatically.)*

### 5. First Admin Account & Auto-Seed
- Visit `/login` and **Sign Up** once. Sparkflow automatically seeds `system_settings/global` and the 3 core modules (`webhook_trigger`, `http_downloader`, `facebook_video_uploader`) on first request!
- Open Firebase Console → **Firestore Database → `profiles` → your UID doc** and change `role` from `"user"` to `"admin"` (keep `max_workflows` as `null` for unlimited automations).
- **Logout → Login** to unlock the **Admin Control** sidebar menu (`/admin`, `/admin/modules`, `/admin/users`, `/admin/logs`, `/admin/settings`).

*(Optional)* If you disable public signups in **Admin → System Settings**, Sparkflow blocks new profile creation server-side; for full lock-down, also turn off **Enable create (sign-up)** in Firebase Console → Authentication → Settings → User actions.
````

### 17. `src/lib/types.ts` (UPDATED)
*Added `SystemSettings` interface and optional metadata/audit fields*

```ts
export type FieldType =
  | 'text'
  | 'textarea'
  | 'password_encrypted'
  | 'url'
  | 'select'
  | 'variable_mapper';

export interface ModuleFieldSchema {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  placeholder?: string;
  options?: string[];
}

export interface ModuleDefinition {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: 'trigger' | 'downloader' | 'action' | 'processor';
  icon: string;
  color: string;
  endpoint_template: string | null;
  http_method: 'POST' | 'PUT' | 'PATCH' | 'GET';
  config_schema: ModuleFieldSchema[];
  is_active: boolean;
  is_system: boolean;
  sort_order: number;
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface WorkflowStep {
  id: string;
  module_slug: string;
  label: string;
  config: Record<string, string>;
}

export interface Workflow {
  id: string;
  user_id: string;
  name: string;
  webhook_id: string;
  webhook_secret?: string | null;
  is_active: boolean;
  is_listening_test: boolean;
  last_test_payload: Record<string, unknown> | null;
  last_test_received_at: string | null;
  steps: WorkflowStep[];
  total_runs: number;
  success_runs: number;
  failed_runs: number;
  total_bytes_transferred: number;
  created_at: string;
  updated_at: string;
}

export interface ExecutionLog {
  id: string;
  workflow_id: string | null;
  user_id: string;
  workflow_name: string;
  status: 'success' | 'failed' | 'skipped';
  file_size_bytes: number;
  error_message: string | null;
  fb_video_id: string | null;
  duration_ms: number | null;
  metadata?: Record<string, unknown>;
  created_at: string;
}

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  role: 'user' | 'admin';
  max_workflows: number | null;
  created_at: string;
}

export interface SystemSettings {
  site_name: string;
  allow_public_signups: boolean;
  max_file_size_mb: number;
  default_workflow_limit: number | null;
  seeded_modules_v1?: boolean;
  updated_at?: string;
}
```

### 18. `src/lib/auth.ts` (UPDATED)
*Replaced Supabase auth with `sf_session` cookie + Web Crypto Firebase token check + Firestore profile load*

```ts
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SESSION_COOKIE_NAME } from './firebase/config';
import { fsGetDoc } from './firebase/firestore-rest';
import { verifyFirebaseIdToken } from './firebase/server-auth';
import type { Profile } from './types';

export async function getRequestUser(): Promise<{ userId: string; email: string; profile: Profile } | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const decoded = await verifyFirebaseIdToken(token);
  if (!decoded) return null;

  const profile = await fsGetDoc<Profile>(`profiles/${decoded.uid}`);
  if (!profile) return null;

  return { userId: decoded.uid, email: decoded.email, profile };
}

export async function getSessionProfile(): Promise<{ userId: string; profile: Profile } | null> {
  const user = await getRequestUser();
  if (!user) return null;
  return { userId: user.userId, profile: user.profile };
}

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

### 19. `src/middleware.ts` (UPDATED)
*Protected routes via Web Crypto RS256 verification of `sf_session` cookie; excluded `/api/auth/`*

```ts
import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE_NAME } from '@/lib/firebase/config';
import { verifyFirebaseIdToken } from '@/lib/firebase/server-auth';

const PROTECTED_PREFIXES = [
  '/dashboard',
  '/workflows',
  '/logs',
  '/credentials',
  '/modules',
  '/settings',
  '/admin',
];

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const isProtected = PROTECTED_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`));
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;

  const verified = token ? await verifyFirebaseIdToken(token) : null;

  if (isProtected && !verified) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('next', path);
    const redirectRes = NextResponse.redirect(url);
    if (token) redirectRes.cookies.delete(SESSION_COOKIE_NAME);
    return redirectRes;
  }

  if (path === '/login' && verified) {
    const url = request.nextUrl.clone();
    url.pathname = '/dashboard';
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api/webhook/|api/auth/).*)'],
};
```

### 20. `src/app/layout.tsx` (UPDATED)
*Updated description to Firebase & Cloudflare Workers*

```tsx
import './globals.css';
import { ThemeProvider } from '@/components/ThemeProvider';

export const metadata = {
  title: 'Sparkflow — Workflow Automation',
  description: 'Secure webhook automation powered by Firebase & Cloudflare Workers.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
```

### 21. `src/app/login/page.tsx` (UPDATED)
*Firebase Email/Password Login & Signup + session cookie sync + auto-restore*

```tsx
'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Zap } from 'lucide-react';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { getFirebaseAuth } from '@/lib/firebase/client';

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [allowSignups, setAllowSignups] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch('/api/auth/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { allow_public_signups?: boolean } | null) => {
        if (d && typeof d.allow_public_signups === 'boolean') {
          setAllowSignups(d.allow_public_signups);
        }
      })
      .catch(() => {});

    // Silently restore session cookie if Firebase persisted user exists after >1h idle
    const auth = getFirebaseAuth();
    const unsub = auth.onAuthStateChanged(async (user) => {
      if (user) {
        try {
          const idToken = await user.getIdToken(true);
          const res = await fetch('/api/auth/session', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ idToken }),
          });
          if (res.ok) {
            router.replace('/dashboard');
            router.refresh();
          }
        } catch {
          // ignore
        }
      }
    });
    return () => unsub();
  }, [router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const auth = getFirebaseAuth();

    try {
      if (mode === 'login') {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        const idToken = await cred.user.getIdToken(true);
        const res = await fetch('/api/auth/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          await signOut(auth).catch(() => {});
          throw new Error(data.error || 'Could not establish session.');
        }
      } else {
        if (!allowSignups) {
          throw new Error('Public signups are currently disabled by the administrator.');
        }
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (fullName.trim()) {
          await updateProfile(cred.user, { displayName: fullName.trim() }).catch(() => {});
        }
        const idToken = await cred.user.getIdToken(true);
        const res = await fetch('/api/auth/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken, fullName: fullName.trim() }),
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          if (res.status === 403) {
            await deleteUser(cred.user).catch(() => {});
          }
          await signOut(auth).catch(() => {});
          throw new Error(data.error || 'Signup blocked by server.');
        }
      }

      router.push('/dashboard');
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication failed.';
      setError(msg.replace('Firebase: ', ''));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-6 flex items-center gap-2 font-bold text-xl">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <Zap className="h-5 w-5" />
          </span>
          Sparkflow
        </div>

        <h1 className="text-xl font-semibold">
          {mode === 'login' ? 'Sign in to your workspace' : 'Create your account'}
        </h1>

        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          {mode === 'signup' && (
            <input
              required
              placeholder="Full Name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-lg border px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          )}
          <input
            required
            type="email"
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <input
            required
            type="password"
            minLength={6}
            placeholder="Password (min 6 chars)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-lg border px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          {error && <p className="rounded bg-rose-500/10 p-2.5 text-xs text-rose-500">{error}</p>}
          <button
            disabled={loading}
            className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {loading ? 'Please wait…' : mode === 'login' ? 'Sign In' : 'Sign Up'}
          </button>
        </form>

        {(allowSignups || mode === 'signup') && (
          <button
            onClick={() => {
              setError(null);
              setMode(mode === 'login' ? 'signup' : 'login');
            }}
            className="mt-4 w-full text-center text-xs text-indigo-600 hover:underline dark:text-indigo-400"
          >
            {mode === 'login' ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
          </button>
        )}
      </div>
    </div>
  );
}
```

### 22. `src/components/AppShell.tsx` (UPDATED)
*Added `<AuthSessionSync />` and Firebase `signOut` + `/api/auth/session` DELETE logout*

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
import { signOut } from 'firebase/auth';
import { getFirebaseAuth } from '@/lib/firebase/client';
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
    await signOut(getFirebaseAuth()).catch(() => {});
    await fetch('/api/auth/session', { method: 'DELETE' }).catch(() => {});
    router.push('/login');
    router.refresh();
  }

  const navLinkClass = (href: string) => {
    const active = pathname === href || (href !== '/admin' && href !== '/dashboard' && pathname.startsWith(`${href}/`));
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
              <Link key={href} href={href} onClick={() => setOpen(false)} className={navLinkClass(href)}>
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
                <Link key={href} href={href} onClick={() => setOpen(false)} className={navLinkClass(href)}>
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
              <span className={`ml-2 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                profile.role === 'admin'
                  ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                  : 'bg-indigo-500/20 text-indigo-600 dark:text-indigo-400'
              }`}>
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
          <button onClick={() => setOpen(true)} className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800">
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-bold text-sm">Sparkflow</span>
          <button onClick={toggle} className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800">
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </header>
        <main className="flex-1 p-4 md:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
```

### 23. `src/components/DashboardClient.tsx` (UPDATED)
*Replaced Supabase Realtime with Cloud Firestore `onSnapshot` (no double-counting + missing-index warning)*

```tsx
'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Workflow as WorkflowIcon,
  CheckCircle2,
  XCircle,
  HardDriveUpload,
  Plus,
  Copy,
  Check,
} from 'lucide-react';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { getFirebaseDb } from '@/lib/firebase/client';
import type { ExecutionLog, Workflow } from '@/lib/types';

function formatMB(bytes: number) {
  return (bytes / (1024 * 1024)).toFixed(2);
}

export function DashboardClient({
  userId,
  initialWorkflows,
  initialLogs,
  totalWorkflowCount,
  initialSuccessCount,
  initialFailedCount,
  initialBytesTotal,
}: {
  userId: string;
  initialWorkflows: Workflow[];
  initialLogs: ExecutionLog[];
  totalWorkflowCount: number;
  initialSuccessCount: number;
  initialFailedCount: number;
  initialBytesTotal: number;
}) {
  const [logs, setLogs] = useState<ExecutionLog[]>(initialLogs);
  const [workflows, setWorkflows] = useState<Workflow[]>(initialWorkflows);
  const [successCount, setSuccessCount] = useState(initialSuccessCount);
  const [failedCount, setFailedCount] = useState(initialFailedCount);
  const [totalBytes, setTotalBytes] = useState(initialBytesTotal);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [liveWarning, setLiveWarning] = useState<string | null>(null);

  useEffect(() => {
    const db = getFirebaseDb();
    const logsQuery = query(
      collection(db, 'execution_logs'),
      where('user_id', '==', userId),
      orderBy('created_at', 'desc'),
      limit(25)
    );

    const seenIds = new Set(initialLogs.map((l) => l.id));
    let isInitial = true;

    const unsub = onSnapshot(
      logsQuery,
      (snapshot) => {
        setLiveWarning(null);
        const rows = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...(docSnap.data() as Omit<ExecutionLog, 'id'>),
        }));
        setLogs(rows);

        if (isInitial) {
          for (const docSnap of snapshot.docs) seenIds.add(docSnap.id);
          isInitial = false;
          return;
        }

        for (const change of snapshot.docChanges()) {
          if (change.type === 'added' && !seenIds.has(change.doc.id)) {
            seenIds.add(change.doc.id);
            const row = change.doc.data() as ExecutionLog;
            if (row.status === 'success') {
              setSuccessCount((c) => c + 1);
              setTotalBytes((b) => b + Number(row.file_size_bytes || 0));
            } else if (row.status === 'failed') {
              setFailedCount((c) => c + 1);
            }
          }
        }
      },
      (err) => {
        setLiveWarning(
          err.message.includes('index')
            ? 'Deploy firebase/firestore.indexes.json for live Firestore log updates.'
            : 'Realtime listener paused — refresh page or check Firestore Rules.'
        );
      }
    );

    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  async function toggleWorkflow(wf: Workflow) {
    const next = !wf.is_active;
    setWorkflows((prev) => prev.map((w) => (w.id === wf.id ? { ...w, is_active: next } : w)));
    await fetch(`/api/workflows/${wf.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active: next }),
    });
  }

  function copyWebhook(wf: Workflow) {
    const base = typeof window !== 'undefined' ? window.location.origin : '';
    navigator.clipboard.writeText(`${base}/api/webhook/${wf.webhook_id}`);
    setCopiedId(wf.id);
    setTimeout(() => setCopiedId(null), 1500);
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Live automation status &amp; real-time Firestore execution monitor.
          </p>
        </div>
        <Link
          href="/workflows/new"
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          Create Automation
        </Link>
      </div>

      {liveWarning && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-600 dark:text-amber-300">
          {liveWarning}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-sm font-medium">Total Workflows</span>
            <WorkflowIcon className="h-5 w-5 text-indigo-500" />
          </div>
          <p className="mt-2 text-3xl font-bold">{totalWorkflowCount}</p>
          <p className="mt-1 text-xs text-slate-400">Unlimited automations enabled</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-sm font-medium">Successful Transfers</span>
            <CheckCircle2 className="h-5 w-5 text-emerald-500" />
          </div>
          <p className="mt-2 text-3xl font-bold text-emerald-600 dark:text-emerald-400">
            {successCount}
          </p>
          <p className="mt-1 text-xs text-slate-400">Completed uploads</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-sm font-medium">Data Transferred</span>
            <HardDriveUpload className="h-5 w-5 text-sky-500" />
          </div>
          <p className="mt-2 text-3xl font-bold">{formatMB(totalBytes)} MB</p>
          <p className="mt-1 text-xs text-slate-400">Total streamed payload</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-sm font-medium">Failed Executions</span>
            <XCircle className="h-5 w-5 text-rose-500" />
          </div>
          <p className="mt-2 text-3xl font-bold text-rose-600 dark:text-rose-400">
            {failedCount}
          </p>
          <p className="mt-1 text-xs text-slate-400">Inspect logs below</p>
        </div>
      </div>

      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Recent Automations</h2>
          <Link href="/workflows" className="text-sm text-indigo-600 hover:underline dark:text-indigo-400">
            View all →
          </Link>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {workflows.map((wf) => (
            <div
              key={wf.id}
              className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-start justify-between gap-2">
                <Link href={`/workflows/${wf.id}`} className="font-semibold hover:text-indigo-500 truncate">
                  {wf.name}
                </Link>
                <button
                  onClick={() => toggleWorkflow(wf)}
                  aria-label="Toggle automation"
                  className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                    wf.is_active ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`block h-4 w-4 rounded-full bg-white transition-transform ${
                      wf.is_active ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
              <div className="mt-2 flex items-center justify-between">
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                    wf.is_active
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : 'bg-slate-500/15 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {wf.is_active ? 'Active' : 'Paused'}
                </span>
                <button
                  onClick={() => copyWebhook(wf)}
                  className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-indigo-500"
                >
                  {copiedId === wf.id ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedId === wf.id ? 'Copied' : 'Copy Webhook'}
                </button>
              </div>
            </div>
          ))}
          {workflows.length === 0 && (
            <p className="text-sm text-slate-500">No automations yet. Click Create Automation to start.</p>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h2 className="font-semibold flex items-center gap-2">
            Real-time Execution Logs
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
          </h2>
          <Link href="/logs" className="text-xs text-indigo-600 hover:underline dark:text-indigo-400">
            Full history →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3">Workflow Name</th>
                <th className="px-5 py-3">Timestamp</th>
                <th className="px-5 py-3">File Size</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Error Message</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3 font-medium">{log.workflow_name}</td>
                  <td className="px-5 py-3 text-slate-500 whitespace-nowrap">
                    {new Date(log.created_at).toLocaleString()}
                  </td>
                  <td className="px-5 py-3 whitespace-nowrap">
                    {log.file_size_bytes > 0 ? `${formatMB(log.file_size_bytes)} MB` : '—'}
                  </td>
                  <td className="px-5 py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                        log.status === 'success'
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : log.status === 'failed'
                          ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                          : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {log.status}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-xs text-rose-500 max-w-xs truncate">
                    {log.error_message || (log.fb_video_id ? `FB Video ID: ${log.fb_video_id}` : '—')}
                  </td>
                </tr>
              ))}
              {logs.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-slate-500">
                    Waiting for incoming webhook executions…
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
```

### 24. `src/components/WorkflowBuilder.tsx` (UPDATED)
*Replaced Supabase test listener with secret-free Firestore `workflow_test_listeners/{id}` `onSnapshot`*

```tsx
'use client';
import { useEffect, useMemo, useState } from 'react';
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
import { doc, onSnapshot } from 'firebase/firestore';
import { getFirebaseDb } from '@/lib/firebase/client';
import { flattenPayloadKeys } from '@/lib/template';
import type { ModuleDefinition, Workflow, WorkflowStep } from '@/lib/types';

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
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

  const defaultSteps: WorkflowStep[] = useMemo(() => {
    if (initialWorkflow?.steps?.length) return initialWorkflow.steps;
    const starter = ['webhook_trigger', 'http_downloader', 'facebook_video_uploader'];
    return starter
      .filter((s) => moduleMap.has(s))
      .map((slug) => ({
        id: makeStepId(),
        module_slug: slug,
        label: moduleMap.get(slug)!.name,
        config: slug === 'http_downloader' ? { url_field: 'video_url' } : {},
      }));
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

  // Realtime Firestore listener on secret-free workflow_test_listeners/{workflowId}
  useEffect(() => {
    if (!workflowId || !listening) return;
    const db = getFirebaseDb();
    const unsub = onSnapshot(
      doc(db, 'workflow_test_listeners', workflowId),
      (snap) => {
        if (!snap.exists()) return;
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
        setNotice('Could not attach live test listener — check Firestore Rules.');
      }
    );
    return () => unsub();
  }, [workflowId, listening]);

  const webhookUrl = webhookId && origin ? `${origin}/api/webhook/${webhookId}` : webhookId ? `/api/webhook/${webhookId}` : '';

  const payloadFields = useMemo(() => flattenPayloadKeys(testPayload), [testPayload]);

  function updateField(stepId: string, key: string, value: string) {
    setSteps((prev) =>
      prev.map((s) => (s.id === stepId ? { ...s, config: { ...s.config, [key]: value } } : s))
    );
  }

  function addModuleStep() {
    if (!addSlug || !moduleMap.has(addSlug)) return;
    const def = moduleMap.get(addSlug)!;
    setSteps((prev) => [...prev, { id: makeStepId(), module_slug: addSlug, label: def.name, config: {} }]);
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
    setNotice(enableListening ? 'Listening for POST test data on your Webhook URL…' : 'Workflow saved & secrets encrypted!');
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
            <span className={`h-2 w-2 rounded-full ${isActive ? 'bg-emerald-500' : 'bg-slate-400'}`} />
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
                      <button onClick={() => moveStep(idx, -1)} className="rounded p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800">
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button onClick={() => moveStep(idx, 1)} className="rounded p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800">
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
                          {field.label} {field.required && <span className="text-rose-500">*</span>}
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
                              <option key={opt} value={opt}>{opt}</option>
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
                              onClick={() => setRevealMap((r) => ({ ...r, [revealKey]: !r[revealKey] }))}
                              className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                            >
                              {revealed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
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

                        {payloadFields.length > 0 && (field.type === 'variable_mapper' || field.type === 'textarea') && (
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
                            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                            {copied ? 'Copied' : 'Copy URL'}
                          </button>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500">
                          Click <b>Listen for Test Data</b> or <b>Save Workflow</b> to generate your unique endpoint URL.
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

### 25. `src/app/api/webhook/[id]/route.ts` (UPDATED)
*Switched DB/logs/stats/test capture to Firestore REST + atomic `updateTransforms` while keeping Web Streams + Meta chunked uploads*

```ts
import { NextResponse, type NextRequest } from 'next/server';
import { getSystemSettings } from '@/lib/firebase/bootstrap';
import {
  fsCreateDoc,
  fsIncrementWorkflowStats,
  fsQuery,
  fsSetDoc,
  fsUpdateDoc,
} from '@/lib/firebase/firestore-rest';
import { decrypt, isEncrypted, safeCompare } from '@/lib/crypto';
import { getByPath, interpolateTemplate } from '@/lib/template';
import { assertSafeExternalUrl } from '@/lib/url-guard';
import type { ModuleDefinition, Workflow, WorkflowStep } from '@/lib/types';

export const dynamic = 'force-dynamic';

const DIRECT_UPLOAD_THRESHOLD = 15 * 1024 * 1024; // 15 MB
const MAX_BUFFERED_RAM_BYTES = 45 * 1024 * 1024;  // 45 MB safety cap for unknown-length streams on 128 MB Workers
const RESUMABLE_CHUNK_BYTES = 4 * 1024 * 1024;    // 4 MB chunks keep Worker isolate RAM low

async function safeFetchWithRedirects(urlStr: string, maxRedirects = 3): Promise<Response> {
  let current = urlStr;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const safeUrl = await assertSafeExternalUrl(current);
    const res = await fetch(safeUrl.toString(), {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(45_000),
    });
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location) throw new Error('Redirect response missing Location header.');
      current = new URL(location, safeUrl).toString();
      continue;
    }
    return res;
  }
  throw new Error('Too many redirects while downloading media.');
}

function getFileExtension(contentType: string): string {
  if (contentType.includes('webm')) return '.webm';
  if (contentType.includes('quicktime')) return '.mov';
  return '.mp4';
}

async function readStreamBounded(
  body: ReadableStream<Uint8Array>,
  maxBytes: number
): Promise<{ blobParts: Uint8Array[]; sizeBytes: number }> {
  const reader = body.getReader();
  const blobParts: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new Error(
          `Buffered download aborted: exceeded ${(maxBytes / 1048576).toFixed(0)} MB Cloudflare Worker memory cap. Provide a Content-Length header to enable chunked resumable streaming.`
        );
      }
      blobParts.push(value);
    }
    if (total === 0) throw new Error('Downloaded file was empty (0 bytes).');
    return { blobParts, sizeBytes: total };
  } finally {
    reader.releaseLock();
  }
}

class StreamChunkReader {
  private reader: ReadableStreamDefaultReader<Uint8Array>;
  private leftover: Uint8Array = new Uint8Array(0);
  private done = false;

  constructor(body: ReadableStream<Uint8Array>) {
    this.reader = body.getReader();
  }

  async readExactUpTo(targetBytes: number): Promise<Uint8Array> {
    const pieces: Uint8Array[] = [];
    let collected = 0;

    if (this.leftover.byteLength > 0) {
      const take = Math.min(targetBytes, this.leftover.byteLength);
      pieces.push(this.leftover.subarray(0, take));
      this.leftover = this.leftover.subarray(take);
      collected += take;
    }

    while (collected < targetBytes && !this.done) {
      const { done, value } = await this.reader.read();
      if (done) {
        this.done = true;
        break;
      }
      if (!value || value.byteLength === 0) continue;
      const needed = targetBytes - collected;
      if (value.byteLength <= needed) {
        pieces.push(value);
        collected += value.byteLength;
      } else {
        pieces.push(value.subarray(0, needed));
        this.leftover = value.subarray(needed);
        collected += needed;
      }
    }

    if (pieces.length === 1) return pieces[0];
    const merged = new Uint8Array(collected);
    let offset = 0;
    for (const p of pieces) {
      merged.set(p, offset);
      offset += p.byteLength;
    }
    return merged;
  }

  async close(): Promise<void> {
    try {
      if (!this.done) await this.reader.cancel().catch(() => {});
    } finally {
      this.reader.releaseLock();
    }
  }
}

async function uploadDirectToFacebook(
  endpoint: string,
  accessToken: string,
  caption: string,
  contentType: string,
  body: ReadableStream<Uint8Array>,
  maxBytes: number
): Promise<{ videoId: string | null; sizeBytes: number }> {
  const effectiveCap = Math.min(maxBytes, MAX_BUFFERED_RAM_BYTES);
  const { blobParts, sizeBytes } = await readStreamBounded(body, effectiveCap);
  const blob = new Blob(blobParts as BlobPart[], { type: contentType });
  blobParts.length = 0;

  const form = new FormData();
  form.append('access_token', accessToken);
  if (caption) form.append('description', caption);
  form.append('source', blob, `upload${getFileExtension(contentType)}`);

  const fbRes = await fetch(endpoint, {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(120_000),
  });
  const fbJson = (await fbRes.json().catch(() => ({}))) as {
    id?: string;
    error?: { message?: string };
  };
  if (!fbRes.ok || fbJson.error) {
    throw new Error(fbJson.error?.message || `Facebook API error (${fbRes.status} ${fbRes.statusText}).`);
  }
  return { videoId: fbJson.id ?? null, sizeBytes };
}

async function uploadResumableToFacebook(
  endpoint: string,
  accessToken: string,
  caption: string,
  contentType: string,
  body: ReadableStream<Uint8Array>,
  contentLength: number
): Promise<{ videoId: string | null; sizeBytes: number }> {
  const startForm = new FormData();
  startForm.append('access_token', accessToken);
  startForm.append('upload_phase', 'start');
  startForm.append('file_size', String(contentLength));

  const startRes = await fetch(endpoint, {
    method: 'POST',
    body: startForm,
    signal: AbortSignal.timeout(30_000),
  });
  const startJson = (await startRes.json().catch(() => ({}))) as {
    upload_session_id?: string;
    video_id?: string;
    start_offset?: string;
    end_offset?: string;
    error?: { message?: string };
  };
  if (!startRes.ok || startJson.error || !startJson.upload_session_id) {
    throw new Error(
      startJson.error?.message || `Facebook resumable start failed (${startRes.status}).`
    );
  }

  const sessionId = startJson.upload_session_id;
  let currentStart = Number(startJson.start_offset ?? 0);
  let currentEnd = Number(startJson.end_offset ?? contentLength);
  let sentBytes = 0;

  const chunkReader = new StreamChunkReader(body);
  try {
    while (currentStart < contentLength) {
      const requested = Math.max(0, currentEnd - currentStart);
      if (requested === 0) break;
      const chunkLen = Math.min(requested, RESUMABLE_CHUNK_BYTES);
      const chunk = await chunkReader.readExactUpTo(chunkLen);
      if (chunk.byteLength === 0) {
        throw new Error(`Source stream ended early at ${sentBytes}/${contentLength} bytes.`);
      }

      const transferForm = new FormData();
      transferForm.append('access_token', accessToken);
      transferForm.append('upload_phase', 'transfer');
      transferForm.append('upload_session_id', sessionId);
      transferForm.append('start_offset', String(currentStart));
      transferForm.append(
        'video_file_chunk',
        new Blob([chunk as BlobPart], { type: 'application/octet-stream' }),
        `chunk${getFileExtension(contentType)}`
      );

      const trRes = await fetch(endpoint, {
        method: 'POST',
        body: transferForm,
        signal: AbortSignal.timeout(90_000),
      });
      const trJson = (await trRes.json().catch(() => ({}))) as {
        start_offset?: string;
        end_offset?: string;
        error?: { message?: string };
      };
      if (!trRes.ok || trJson.error) {
        throw new Error(
          trJson.error?.message || `Facebook resumable transfer failed (${trRes.status}).`
        );
      }

      const expectedNext = currentStart + chunk.byteLength;
      const nextStart = Number(trJson.start_offset ?? expectedNext);
      const nextEnd = Number(trJson.end_offset ?? contentLength);
      if (nextStart !== expectedNext) {
        throw new Error(
          `Resumable offset mismatch (expected ${expectedNext}, got ${nextStart}). Retry webhook.`
        );
      }
      sentBytes += chunk.byteLength;
      currentStart = nextStart;
      currentEnd = nextEnd;
    }
  } finally {
    await chunkReader.close();
  }

  const finishForm = new FormData();
  finishForm.append('access_token', accessToken);
  finishForm.append('upload_phase', 'finish');
  finishForm.append('upload_session_id', sessionId);
  if (caption) finishForm.append('description', caption);

  const finRes = await fetch(endpoint, {
    method: 'POST',
    body: finishForm,
    signal: AbortSignal.timeout(45_000),
  });
  const finJson = (await finRes.json().catch(() => ({}))) as {
    success?: boolean;
    error?: { message?: string };
  };
  if (!finRes.ok || finJson.error || finJson.success === false) {
    throw new Error(finJson.error?.message || `Facebook resumable finish failed (${finRes.status}).`);
  }

  return { videoId: startJson.video_id ?? null, sizeBytes: sentBytes };
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const startedAt = Date.now();
  const { id: webhookId } = await context.params;

  const matches = await fsQuery<Workflow>('workflows', {
    where: [{ field: 'webhook_id', op: 'EQUAL', value: webhookId }],
    limit: 1,
  });

  if (matches.length === 0) {
    return NextResponse.json({ ok: false, error: 'Webhook endpoint not found.' }, { status: 404 });
  }

  const workflow = matches[0];

  if (workflow.webhook_secret && isEncrypted(workflow.webhook_secret)) {
    const provided = req.headers.get('x-webhook-secret') || '';
    const expected = await decrypt(workflow.webhook_secret);
    if (!safeCompare(provided, expected)) {
      return NextResponse.json({ ok: false, error: 'Invalid x-webhook-secret header.' }, { status: 401 });
    }
  }

  let payload: Record<string, unknown> = {};
  try {
    const text = await req.text();
    payload = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    return NextResponse.json({ ok: false, error: 'Request body must be valid JSON.' }, { status: 400 });
  }

  if (workflow.is_listening_test) {
    const now = new Date().toISOString();
    await Promise.all([
      fsUpdateDoc(`workflows/${workflow.id}`, {
        last_test_payload: payload,
        last_test_received_at: now,
        is_listening_test: false,
        updated_at: now,
      }),
      fsSetDoc(`workflow_test_listeners/${workflow.id}`, {
        user_id: workflow.user_id,
        last_test_payload: payload,
        last_test_received_at: now,
        is_listening_test: false,
      }),
    ]);

    return NextResponse.json({
      ok: true,
      mode: 'test_capture',
      message: 'Test payload captured successfully.',
      received_keys: Object.keys(payload),
    });
  }

  if (!workflow.is_active) {
    await fsCreateDoc('execution_logs', {
      workflow_id: workflow.id,
      user_id: workflow.user_id,
      workflow_name: workflow.name,
      status: 'skipped',
      file_size_bytes: 0,
      error_message: 'Workflow is paused.',
      fb_video_id: null,
      duration_ms: Date.now() - startedAt,
      metadata: {},
      created_at: new Date().toISOString(),
    });
    return NextResponse.json({ ok: false, skipped: true, reason: 'Workflow is paused.' }, { status: 200 });
  }

  const [settings, moduleRows] = await Promise.all([
    getSystemSettings(),
    fsQuery<ModuleDefinition>('module_definitions', {
      where: [{ field: 'is_active', op: 'EQUAL', value: true }],
    }),
  ]);

  const maxBytes = (settings.max_file_size_mb ?? 100) * 1024 * 1024;
  const moduleMap = new Map<string, ModuleDefinition>(moduleRows.map((m) => [m.slug, m]));

  let pendingDownload: {
    res: Response;
    contentType: string;
    contentLength: number;
  } | null = null;
  let fileSizeBytes = 0;
  let fbVideoId: string | null = null;
  const stepContext: Record<string, unknown> = { ...payload };

  try {
    const steps = (workflow.steps ?? []) as WorkflowStep[];

    for (const step of steps) {
      if (step.module_slug === 'webhook_trigger') continue;

      if (step.module_slug === 'http_downloader') {
        const rawMapping = step.config?.url_field || '';
        const resolvedUrl = rawMapping.includes('{{')
          ? interpolateTemplate(rawMapping, stepContext)
          : String(getByPath(stepContext, rawMapping) ?? '');

        if (!resolvedUrl) {
          throw new Error(`HTTP File Downloader: missing URL for mapped field "${rawMapping}".`);
        }

        const res = await safeFetchWithRedirects(resolvedUrl.trim());
        if (!res.ok || !res.body) {
          await res.body?.cancel().catch(() => {});
          throw new Error(`HTTP download failed (${res.status} ${res.statusText}).`);
        }

        const contentLength = Number(res.headers.get('content-length') || 0);
        if (contentLength > maxBytes) {
          await res.body.cancel().catch(() => {});
          throw new Error(
            `File size (${(contentLength / 1048576).toFixed(1)} MB) exceeds admin limit (${(maxBytes / 1048576).toFixed(0)} MB).`
          );
        }

        const contentType =
          res.headers.get('content-type')?.split(';')[0]?.trim() ||
          step.config?.content_type ||
          'video/mp4';

        if (pendingDownload?.res.body && !pendingDownload.res.bodyUsed) {
          await pendingDownload.res.body.cancel().catch(() => {});
        }
        pendingDownload = { res, contentType, contentLength };
        stepContext._content_type = contentType;
        stepContext._content_length = contentLength;
        continue;
      }

      if (step.module_slug === 'facebook_video_uploader') {
        if (!pendingDownload || !pendingDownload.res.body) {
          throw new Error(
            'No downloaded video stream found. Add an HTTP File Downloader module before Facebook Uploader.'
          );
        }
        const pageId = interpolateTemplate(step.config?.page_id || '', stepContext).trim();
        if (!/^[0-9]+$/.test(pageId)) {
          throw new Error('Facebook Page ID must contain digits only.');
        }
        const encryptedToken = step.config?.page_access_token || '';
        if (!isEncrypted(encryptedToken)) {
          throw new Error('Facebook Page Access Token is missing or not encrypted.');
        }
        const accessToken = await decrypt(encryptedToken);
        const caption = interpolateTemplate(step.config?.caption || '', stepContext);

        const def = moduleMap.get('facebook_video_uploader');
        const endpoint = (
          def?.endpoint_template || 'https://graph-video.facebook.com/v21.0/{page_id}/videos'
        ).replace('{page_id}', encodeURIComponent(pageId));

        const activeDownload = pendingDownload;
        pendingDownload = null;

        const result =
          activeDownload.contentLength > DIRECT_UPLOAD_THRESHOLD
            ? await uploadResumableToFacebook(
                endpoint,
                accessToken,
                caption,
                activeDownload.contentType,
                activeDownload.res.body!,
                activeDownload.contentLength
              )
            : await uploadDirectToFacebook(
                endpoint,
                accessToken,
                caption,
                activeDownload.contentType,
                activeDownload.res.body!,
                maxBytes
              );

        fbVideoId = result.videoId;
        fileSizeBytes = result.sizeBytes;
        stepContext.fb_video_id = fbVideoId;
        stepContext._file_size_bytes = fileSizeBytes;
        continue;
      }

      const customDef = moduleMap.get(step.module_slug);
      if (customDef?.endpoint_template) {
        let targetUrl = customDef.endpoint_template;
        const bodyData: Record<string, string> = {};

        for (const field of customDef.config_schema) {
          const raw = step.config?.[field.key] ?? '';
          const value =
            field.type === 'password_encrypted' && isEncrypted(raw)
              ? await decrypt(raw)
              : interpolateTemplate(raw, stepContext);

          if (targetUrl.includes(`{${field.key}}`)) {
            targetUrl = targetUrl.replaceAll(`{${field.key}}`, encodeURIComponent(value));
          } else {
            bodyData[field.key] = value;
          }
        }

        const safeTarget = await assertSafeExternalUrl(targetUrl);
        const customRes = await fetch(safeTarget.toString(), {
          method: customDef.http_method || 'POST',
          headers: { 'Content-Type': 'application/json' },
          body:
            customDef.http_method === 'GET'
              ? undefined
              : JSON.stringify({ ...bodyData, payload: stepContext }),
          signal: AbortSignal.timeout(30_000),
        });

        const text = await customRes.text();
        if (!customRes.ok) {
          throw new Error(
            `Module "${customDef.name}" failed (${customRes.status}): ${text.slice(0, 200)}`
          );
        }
        try {
          stepContext[customDef.slug] = JSON.parse(text);
        } catch {
          stepContext[customDef.slug] = text.slice(0, 500);
        }
      }
    }

    const durationMs = Date.now() - startedAt;
    await Promise.all([
      fsCreateDoc('execution_logs', {
        workflow_id: workflow.id,
        user_id: workflow.user_id,
        workflow_name: workflow.name,
        status: 'success',
        file_size_bytes: fileSizeBytes,
        error_message: null,
        fb_video_id: fbVideoId,
        duration_ms: durationMs,
        metadata: { triggered_keys: Object.keys(payload), runtime: 'cloudflare-workers-firebase' },
        created_at: new Date().toISOString(),
      }),
      fsIncrementWorkflowStats(workflow.id, true, fileSizeBytes),
    ]);

    return NextResponse.json({
      ok: true,
      status: 'success',
      bytes_transferred: fileSizeBytes,
      fb_video_id: fbVideoId,
      duration_ms: durationMs,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected execution failure.';
    const durationMs = Date.now() - startedAt;

    await Promise.all([
      fsCreateDoc('execution_logs', {
        workflow_id: workflow.id,
        user_id: workflow.user_id,
        workflow_name: workflow.name,
        status: 'failed',
        file_size_bytes: fileSizeBytes,
        error_message: message.slice(0, 1000),
        fb_video_id: null,
        duration_ms: durationMs,
        metadata: {},
        created_at: new Date().toISOString(),
      }),
      fsIncrementWorkflowStats(workflow.id, false, 0),
    ]);

    return NextResponse.json({ ok: false, status: 'failed', error: message }, { status: 500 });
  } finally {
    if (pendingDownload?.res.body && !pendingDownload.res.bodyUsed) {
      await pendingDownload.res.body.cancel().catch(() => {});
    }
  }
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    runtime: 'cloudflare-workers-firebase',
    message: 'Send a POST request with JSON payload to trigger this webhook.',
  });
}
```

### 26. `src/app/api/workflows/route.ts` (UPDATED)
*Firestore CRUD, fast `fsCount`, status filter, case-insensitive name search, and `workflow_test_listeners` sync*

```ts
import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { ensureSeedData } from '@/lib/firebase/bootstrap';
import { fsCount, fsCreateDoc, fsQuery, fsSetDoc } from '@/lib/firebase/firestore-rest';
import { generateWebhookId } from '@/lib/crypto';
import { encryptWorkflowSteps, maskWorkflowSteps } from '@/lib/workflow-secrets';
import type { ModuleDefinition, Workflow, WorkflowStep } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const search = req.nextUrl.searchParams.get('q')?.trim().toLowerCase() || '';
  const status = req.nextUrl.searchParams.get('status') || 'all';
  const page = Math.max(1, Number(req.nextUrl.searchParams.get('page') || 1));
  const limit = Math.min(50, Math.max(1, Number(req.nextUrl.searchParams.get('limit') || 20)));
  const offset = (page - 1) * limit;

  const filters: { field: string; op: 'EQUAL'; value: string | boolean }[] = [
    { field: 'user_id', op: 'EQUAL', value: user.userId },
  ];
  if (status === 'active') filters.push({ field: 'is_active', op: 'EQUAL', value: true });
  if (status === 'paused') filters.push({ field: 'is_active', op: 'EQUAL', value: false });

  await ensureSeedData();
  const [modules] = await Promise.all([fsQuery<ModuleDefinition>('module_definitions')]);

  let items: Workflow[] = [];
  let total = 0;

  if (search) {
    // Firestore has no native case-insensitive substring query; filter user-scoped slice
    const all = await fsQuery<Workflow>('workflows', {
      where: filters,
      orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
      limit: 500,
    });
    const matched = all.filter((w) => w.name.toLowerCase().includes(search));
    total = matched.length;
    items = matched.slice(offset, offset + limit);
  } else {
    const [pageRows, count] = await Promise.all([
      fsQuery<Workflow>('workflows', {
        where: filters,
        orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
        offset,
        limit,
      }),
      fsCount('workflows', filters),
    ]);
    items = pageRows;
    total = count;
  }

  const masked = items.map((wf) => ({
    ...wf,
    steps: maskWorkflowSteps((wf.steps ?? []) as WorkflowStep[], modules),
  }));

  return NextResponse.json({ items: masked, total, page, limit });
}

export async function POST(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const limitCap = user.profile.max_workflows;
  if (limitCap !== null && limitCap !== undefined) {
    const count = await fsCount('workflows', [
      { field: 'user_id', op: 'EQUAL', value: user.userId },
    ]);
    if (count >= limitCap) {
      return NextResponse.json(
        { error: `Workflow limit (${limitCap}) reached. Contact admin.` },
        { status: 403 }
      );
    }
  }

  const body = (await req.json()) as {
    name?: string;
    is_active?: boolean;
    is_listening_test?: boolean;
    steps?: WorkflowStep[];
  };

  if (!body.name?.trim()) {
    return NextResponse.json({ error: 'Workflow name is required.' }, { status: 400 });
  }

  await ensureSeedData();
  const modules = await fsQuery<ModuleDefinition>('module_definitions');
  const encryptedSteps = await encryptWorkflowSteps(body.steps ?? [], modules);
  const now = new Date().toISOString();

  const created = await fsCreateDoc<Workflow>('workflows', {
    user_id: user.userId,
    name: body.name.trim(),
    webhook_id: generateWebhookId(),
    webhook_secret: null,
    is_active: body.is_active ?? true,
    is_listening_test: body.is_listening_test ?? false,
    last_test_payload: null,
    last_test_received_at: null,
    steps: encryptedSteps,
    total_runs: 0,
    success_runs: 0,
    failed_runs: 0,
    total_bytes_transferred: 0,
    created_at: now,
    updated_at: now,
  });

  await fsSetDoc(`workflow_test_listeners/${created.id}`, {
    user_id: user.userId,
    is_listening_test: created.is_listening_test,
    last_test_payload: null,
    last_test_received_at: null,
  });

  return NextResponse.json(
    {
      ...created,
      steps: maskWorkflowSteps((created.steps ?? []) as WorkflowStep[], modules),
    },
    { status: 201 }
  );
}
```

### 27. `src/app/api/workflows/[id]/route.ts` (UPDATED)
*Firestore GET/PATCH/DELETE with ownership checks and `workflow_test_listeners` sync*

```ts
import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { ensureSeedData } from '@/lib/firebase/bootstrap';
import { fsDeleteDoc, fsGetDoc, fsQuery, fsSetDoc, fsUpdateDoc } from '@/lib/firebase/firestore-rest';
import { encryptWorkflowSteps, maskWorkflowSteps } from '@/lib/workflow-secrets';
import type { ModuleDefinition, Workflow, WorkflowStep } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  await ensureSeedData();
  const [wf, modules] = await Promise.all([
    fsGetDoc<Workflow>(`workflows/${id}`),
    fsQuery<ModuleDefinition>('module_definitions'),
  ]);
  if (!wf || wf.user_id !== user.userId) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  return NextResponse.json({
    ...wf,
    steps: maskWorkflowSteps((wf.steps ?? []) as WorkflowStep[], modules),
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const existing = await fsGetDoc<Workflow>(`workflows/${id}`);
  if (!existing || existing.user_id !== user.userId) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  const body = (await req.json()) as {
    name?: string;
    is_active?: boolean;
    is_listening_test?: boolean;
    steps?: WorkflowStep[];
  };

  await ensureSeedData();
  const modules = await fsQuery<ModuleDefinition>('module_definitions');
  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (typeof body.name === 'string' && body.name.trim()) updates.name = body.name.trim();
  if (typeof body.is_active === 'boolean') updates.is_active = body.is_active;
  if (typeof body.is_listening_test === 'boolean') updates.is_listening_test = body.is_listening_test;
  if (Array.isArray(body.steps)) {
    updates.steps = await encryptWorkflowSteps(
      body.steps,
      modules,
      (existing.steps ?? []) as WorkflowStep[]
    );
  }

  const updated = await fsUpdateDoc<Workflow>(`workflows/${id}`, updates);

  if (typeof body.is_listening_test === 'boolean') {
    await fsSetDoc(`workflow_test_listeners/${id}`, {
      user_id: user.userId,
      is_listening_test: body.is_listening_test,
      last_test_payload: body.is_listening_test ? null : existing.last_test_payload ?? null,
      last_test_received_at: body.is_listening_test ? null : existing.last_test_received_at ?? null,
    });
  }

  return NextResponse.json({
    ...updated,
    steps: maskWorkflowSteps((updated.steps ?? []) as WorkflowStep[], modules),
  });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const existing = await fsGetDoc<Workflow>(`workflows/${id}`);
  if (!existing || existing.user_id !== user.userId) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  await Promise.all([
    fsDeleteDoc(`workflows/${id}`),
    fsDeleteDoc(`workflow_test_listeners/${id}`),
  ]);
  return NextResponse.json({ ok: true });
}
```

### 28. `src/app/api/modules/route.ts` (UPDATED)
*Firestore active module catalog query*

```ts
import { NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { ensureSeedData } from '@/lib/firebase/bootstrap';
import { fsQuery } from '@/lib/firebase/firestore-rest';
import type { ModuleDefinition } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  await ensureSeedData();
  const data = await fsQuery<ModuleDefinition>('module_definitions', {
    where: [{ field: 'is_active', op: 'EQUAL', value: true }],
    orderBy: [{ field: 'sort_order', direction: 'ASCENDING' }],
  });
  return NextResponse.json(data);
}
```

### 29. `src/app/api/credentials/route.ts` (UPDATED)
*Firestore encrypted credentials vault with ownership check on DELETE*

```ts
import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { fsCreateDoc, fsDeleteDoc, fsGetDoc, fsQuery } from '@/lib/firebase/firestore-rest';
import { encrypt } from '@/lib/crypto';

export const dynamic = 'force-dynamic';

interface CredDoc {
  id: string;
  user_id: string;
  name: string;
  provider: string;
  masked_hint: string;
  created_at: string;
}

export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const data = await fsQuery<CredDoc>('credentials', {
    where: [{ field: 'user_id', op: 'EQUAL', value: user.userId }],
    orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
    select: ['name', 'provider', 'masked_hint', 'created_at'],
    limit: 100,
  });
  return NextResponse.json(data);
}

export async function POST(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { name, provider, secret } = (await req.json()) as {
    name?: string; provider?: string; secret?: string;
  };
  if (!name?.trim() || !provider?.trim() || !secret?.trim()) {
    return NextResponse.json({ error: 'Name, provider, and secret are required.' }, { status: 400 });
  }
  const maskedHint = secret.length > 8 ? `${secret.slice(0, 4)}••••${secret.slice(-4)}` : '••••';
  const encryptedValue = await encrypt(secret.trim());
  const now = new Date().toISOString();

  const created = await fsCreateDoc<CredDoc>('credentials', {
    user_id: user.userId,
    name: name.trim(),
    provider: provider.trim(),
    encrypted_value: encryptedValue,
    masked_hint: maskedHint,
    created_at: now,
  });

  return NextResponse.json(
    {
      id: created.id,
      name: created.name,
      provider: created.provider,
      masked_hint: created.masked_hint,
      created_at: created.created_at,
    },
    { status: 201 }
  );
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const existing = await fsGetDoc<CredDoc>(`credentials/${id}`);
  if (!existing || existing.user_id !== user.userId) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  await fsDeleteDoc(`credentials/${id}`);
  return NextResponse.json({ ok: true });
}
```

### 30. `src/app/api/admin/modules/route.ts` (UPDATED)
*Firestore admin module list/create (`slug` as doc ID, 409 duplicate check)*

```ts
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
    category: body.category || 'action',
    icon: body.icon || 'Blocks',
    color: body.color || '#6366f1',
    endpoint_template: body.endpoint_template?.trim() || null,
    http_method: body.http_method || 'POST',
    config_schema: Array.isArray(body.config_schema) ? body.config_schema : [],
    is_active: body.is_active ?? true,
    is_system: false,
    sort_order: Number(body.sort_order ?? 100),
    created_by: user.userId,
    created_at: now,
    updated_at: now,
  });

  return NextResponse.json(created, { status: 201 });
}
```

### 31. `src/app/api/admin/modules/[id]/route.ts` (UPDATED)
*Firestore admin module PATCH/DELETE*

```ts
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
  const fields = ['name', 'description', 'category', 'icon', 'color', 'endpoint_template', 'http_method', 'config_schema', 'is_active', 'sort_order'];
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
```

### 32. `src/app/api/admin/settings/route.ts` (UPDATED)
*Added admin `GET` + `PATCH` for `system_settings/global`*

```ts
import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { getSystemSettings } from '@/lib/firebase/bootstrap';
import { fsUpdateDoc } from '@/lib/firebase/firestore-rest';
import type { SystemSettings } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const settings = await getSystemSettings();
  return NextResponse.json(settings);
}

export async function PATCH(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = await req.json();
  const updated = await fsUpdateDoc<SystemSettings>('system_settings/global', {
    site_name: String(body.site_name || 'Sparkflow'),
    allow_public_signups: Boolean(body.allow_public_signups),
    max_file_size_mb: Math.max(5, Math.min(2000, Number(body.max_file_size_mb || 100))),
    default_workflow_limit:
      body.default_workflow_limit === '' || body.default_workflow_limit === null
        ? null
        : Math.max(1, Number(body.default_workflow_limit)),
    updated_at: new Date().toISOString(),
  });
  return NextResponse.json(updated);
}
```

### 33. `src/app/api/admin/users/route.ts` (UPDATED)
*Firestore admin role/limit update*

```ts
import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { fsGetDoc, fsUpdateDoc } from '@/lib/firebase/firestore-rest';
import type { Profile } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function PATCH(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { userId, role, max_workflows } = await req.json();
  if (!userId) return NextResponse.json({ error: 'userId required' }, { status: 400 });

  const existing = await fsGetDoc<Profile>(`profiles/${userId}`);
  if (!existing) return NextResponse.json({ error: 'User profile not found' }, { status: 404 });

  const patch: Record<string, unknown> = {
    max_workflows: max_workflows === '' || max_workflows === null ? null : Math.max(1, Number(max_workflows)),
  };
  if (role === 'admin' || role === 'user') patch.role = role;

  const updated = await fsUpdateDoc<Profile>(`profiles/${userId}`, patch);
  return NextResponse.json(updated);
}
```

### 34. `src/app/(app)/dashboard/page.tsx` (UPDATED)
*Firestore SSR counts, stats projection, recent workflows & logs*

```tsx
import { requireUser } from '@/lib/auth';
import { fsCount, fsQuery } from '@/lib/firebase/firestore-rest';
import { DashboardClient } from '@/components/DashboardClient';
import type { ExecutionLog, Workflow } from '@/lib/types';

export default async function DashboardPage() {
  const { userId } = await requireUser();

  const [workflows, totalWorkflows, allStats, logs] = await Promise.all([
    fsQuery<Workflow>('workflows', {
      where: [{ field: 'user_id', op: 'EQUAL', value: userId }],
      orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
      limit: 6,
    }),
    fsCount('workflows', [{ field: 'user_id', op: 'EQUAL', value: userId }]),
    fsQuery<Pick<Workflow, 'success_runs' | 'failed_runs' | 'total_bytes_transferred'>>('workflows', {
      where: [{ field: 'user_id', op: 'EQUAL', value: userId }],
      select: ['success_runs', 'failed_runs', 'total_bytes_transferred'],
    }),
    fsQuery<ExecutionLog>('execution_logs', {
      where: [{ field: 'user_id', op: 'EQUAL', value: userId }],
      orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
      limit: 25,
    }),
  ]);

  const successCount = allStats.reduce((s, r) => s + Number(r.success_runs || 0), 0);
  const failedCount = allStats.reduce((s, r) => s + Number(r.failed_runs || 0), 0);
  const totalBytes = allStats.reduce((s, r) => s + Number(r.total_bytes_transferred || 0), 0);

  return (
    <DashboardClient
      userId={userId}
      initialWorkflows={workflows}
      initialLogs={logs}
      totalWorkflowCount={totalWorkflows}
      initialSuccessCount={successCount}
      initialFailedCount={failedCount}
      initialBytesTotal={totalBytes}
    />
  );
}
```

### 35. `src/app/(app)/workflows/new/page.tsx` (UPDATED)
*Auto-seed + Firestore active modules query*

```tsx
import { ensureSeedData } from '@/lib/firebase/bootstrap';
import { fsQuery } from '@/lib/firebase/firestore-rest';
import { WorkflowBuilder } from '@/components/WorkflowBuilder';
import type { ModuleDefinition } from '@/lib/types';

export default async function NewWorkflowPage() {
  await ensureSeedData();
  const modules = await fsQuery<ModuleDefinition>('module_definitions', {
    where: [{ field: 'is_active', op: 'EQUAL', value: true }],
    orderBy: [{ field: 'sort_order', direction: 'ASCENDING' }],
  });

  return <WorkflowBuilder modules={modules} />;
}
```

### 36. `src/app/(app)/workflows/[id]/page.tsx` (UPDATED)
*Firestore workflow fetch + ownership check + secret masking*

```tsx
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { ensureSeedData } from '@/lib/firebase/bootstrap';
import { fsGetDoc, fsQuery } from '@/lib/firebase/firestore-rest';
import { maskWorkflowSteps } from '@/lib/workflow-secrets';
import { WorkflowBuilder } from '@/components/WorkflowBuilder';
import type { ModuleDefinition, Workflow, WorkflowStep } from '@/lib/types';

export default async function EditWorkflowPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { userId } = await requireUser();

  await ensureSeedData();
  const [wf, modules] = await Promise.all([
    fsGetDoc<Workflow>(`workflows/${id}`),
    fsQuery<ModuleDefinition>('module_definitions', {
      orderBy: [{ field: 'sort_order', direction: 'ASCENDING' }],
    }),
  ]);
  if (!wf || wf.user_id !== userId) notFound();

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

### 37. `src/app/(app)/logs/page.tsx` (UPDATED)
*Firestore user execution logs query*

```tsx
import { requireUser } from '@/lib/auth';
import { fsQuery } from '@/lib/firebase/firestore-rest';
import type { ExecutionLog } from '@/lib/types';

export default async function LogsPage() {
  const { userId } = await requireUser();
  const logs = await fsQuery<ExecutionLog>('execution_logs', {
    where: [{ field: 'user_id', op: 'EQUAL', value: userId }],
    orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
    limit: 100,
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Execution Logs</h1>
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
                <td className="px-4 py-3 text-xs text-slate-500">{new Date(l.created_at).toLocaleString()}</td>
                <td className="px-4 py-3">{((l.file_size_bytes || 0) / 1048576).toFixed(2)}</td>
                <td className="px-4 py-3 text-xs">{l.duration_ms ? `${l.duration_ms}ms` : '—'}</td>
                <td className="px-4 py-3 capitalize">{l.status}</td>
                <td className="px-4 py-3 text-xs text-rose-500 max-w-xs truncate">{l.error_message || l.fb_video_id || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
```

### 38. `src/app/(app)/modules/page.tsx` (UPDATED)
*Auto-seed + Firestore module catalog query*

```tsx
import { ensureSeedData } from '@/lib/firebase/bootstrap';
import { fsQuery } from '@/lib/firebase/firestore-rest';
import type { ModuleDefinition } from '@/lib/types';

export default async function ModuleCatalogPage() {
  await ensureSeedData();
  const modules = await fsQuery<ModuleDefinition>('module_definitions', {
    where: [{ field: 'is_active', op: 'EQUAL', value: true }],
    orderBy: [{ field: 'sort_order', direction: 'ASCENDING' }],
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Available Modules</h1>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {modules.map((m) => (
          <div key={m.id} className="rounded-xl border bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full" style={{ backgroundColor: m.color }} />
              <h3 className="font-semibold">{m.name}</h3>
            </div>
            <p className="mt-2 text-xs text-slate-500">{m.description}</p>
            <p className="mt-3 text-[11px] font-mono text-indigo-500 capitalize">{m.category} · {m.config_schema?.length ?? 0} fields</p>
          </div>
        ))}
      </div>
    </div>
  );
}
```

### 39. `src/app/(app)/admin/page.tsx` (UPDATED)
*Auto-seed + Firestore `fsCount` overview metrics*

```tsx
import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { ensureSeedData } from '@/lib/firebase/bootstrap';
import { fsCount } from '@/lib/firebase/firestore-rest';

export default async function AdminOverviewPage() {
  await requireAdmin();
  await ensureSeedData();
  const [users, workflows, modules, logs] = await Promise.all([
    fsCount('profiles'),
    fsCount('workflows'),
    fsCount('module_definitions'),
    fsCount('execution_logs'),
  ]);

  const cards = [
    { label: 'Total Users', value: users, href: '/admin/users' },
    { label: 'Total Workflows', value: workflows, href: '/admin/logs' },
    { label: 'Registered Modules', value: modules, href: '/admin/modules' },
    { label: 'Total Executions', value: logs, href: '/admin/logs' },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Admin System Control</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <Link key={c.label} href={c.href} className="rounded-xl border bg-white p-5 hover:border-amber-500 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-sm text-slate-500">{c.label}</p>
            <p className="mt-2 text-3xl font-bold">{c.value}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
```

### 40. `src/app/(app)/admin/modules/page.tsx` (UPDATED)
*Auto-seed + Firestore admin modules list*

```tsx
import { requireAdmin } from '@/lib/auth';
import { ensureSeedData } from '@/lib/firebase/bootstrap';
import { fsQuery } from '@/lib/firebase/firestore-rest';
import { AdminModulesClient } from '@/components/AdminModulesClient';
import type { ModuleDefinition } from '@/lib/types';

export default async function AdminModulesPage() {
  await requireAdmin();
  await ensureSeedData();
  const modules = await fsQuery<ModuleDefinition>('module_definitions', {
    orderBy: [{ field: 'sort_order', direction: 'ASCENDING' }],
  });

  return <AdminModulesClient initialModules={modules} />;
}
```

### 41. `src/app/(app)/admin/users/page.tsx` (UPDATED)
*Firestore profiles list*

```tsx
import { requireAdmin } from '@/lib/auth';
import { fsQuery } from '@/lib/firebase/firestore-rest';
import type { Profile } from '@/lib/types';

export default async function AdminUsersPage() {
  await requireAdmin();
  const users = await fsQuery<Profile>('profiles', {
    orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
    limit: 200,
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Users &amp; Workflow Limits</h1>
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
                <td className="px-4 py-3 text-xs text-slate-500">{new Date(u.created_at).toLocaleDateString()}</td>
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

### 42. `src/app/(app)/admin/logs/page.tsx` (UPDATED)
*Firestore global execution logs*

```tsx
import { requireAdmin } from '@/lib/auth';
import { fsQuery } from '@/lib/firebase/firestore-rest';
import type { ExecutionLog } from '@/lib/types';

export default async function AdminGlobalLogsPage() {
  await requireAdmin();
  const logs = await fsQuery<ExecutionLog>('execution_logs', {
    orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
    limit: 100,
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Global System Execution Logs</h1>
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
                <td className="px-4 py-3 font-mono text-xs text-slate-400">{String(l.user_id).slice(0, 8)}…</td>
                <td className="px-4 py-3">{((l.file_size_bytes || 0) / 1048576).toFixed(2)}</td>
                <td className="px-4 py-3 capitalize">{l.status}</td>
                <td className="px-4 py-3 text-xs text-rose-500 max-w-xs truncate">{l.error_message || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
```

### 43. `src/app/(app)/admin/settings/page.tsx` (UPDATED)
*Loads/saves via `/api/admin/settings` instead of client Supabase read*

```tsx
'use client';
import { useEffect, useState } from 'react';

export default function AdminSettingsPage() {
  const [siteName, setSiteName] = useState('Sparkflow');
  const [allowSignups, setAllowSignups] = useState(true);
  const [maxFileMb, setMaxFileMb] = useState(100);
  const [defaultLimit, setDefaultLimit] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    fetch('/api/admin/settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        setSiteName(data.site_name ?? 'Sparkflow');
        setAllowSignups(Boolean(data.allow_public_signups));
        setMaxFileMb(Number(data.max_file_size_mb ?? 100));
        setDefaultLimit(data.default_workflow_limit ?? '');
      })
      .catch(() => {});
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/admin/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        site_name: siteName,
        allow_public_signups: allowSignups,
        max_file_size_mb: maxFileMb,
        default_workflow_limit: defaultLimit === '' ? null : Number(defaultLimit),
      }),
    });
    setMsg(res.ok ? 'System settings updated.' : 'Failed (Admin only).');
  }

  return (
    <form onSubmit={save} className="max-w-xl space-y-4 rounded-xl border bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
      <h1 className="text-xl font-bold">Global System Settings</h1>
      <div>
        <label className="text-xs font-medium">Platform Name</label>
        <input value={siteName} onChange={(e) => setSiteName(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
      </div>
      <div>
        <label className="text-xs font-medium">Max Download File Size (MB)</label>
        <input type="number" value={maxFileMb} onChange={(e) => setMaxFileMb(Number(e.target.value))} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
        <p className="mt-1 text-[11px] text-slate-400">
          Direct uploads without Content-Length cap at 45 MB (Worker RAM guard). Known sizes &gt;15 MB stream in 4 MB resumable chunks.
        </p>
      </div>
      <div>
        <label className="text-xs font-medium">Default Workflow Limit (Blank = Unlimited)</label>
        <input type="number" value={defaultLimit} onChange={(e) => setDefaultLimit(e.target.value)} placeholder="Unlimited" className="mt-1 w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={allowSignups} onChange={(e) => setAllowSignups(e.target.checked)} />
        Allow new user signups
      </label>
      <button className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-white">Save Settings</button>
      {msg && <p className="text-xs text-emerald-500">{msg}</p>}
    </form>
  );
}
```
