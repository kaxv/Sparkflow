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

export interface ServiceAccountCredentials {
  clientEmail: string;
  privateKey: string;
  projectId?: string;
}

interface JwkEntry extends JsonWebKey {
  kid?: string;
}

let jwkCache: { keys: JwkEntry[]; expiresAt: number } | null = null;
let oauthCache: { token: string; expiresAt: number; clientEmail: string } | null = null;
let oauthInFlight: Promise<string> | null = null;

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

export function getServiceAccountCredentials(): ServiceAccountCredentials {
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (rawJson) {
    let candidate = rawJson;
    if (
      (candidate.startsWith("'") && candidate.endsWith("'")) ||
      (candidate.startsWith('"') && candidate.endsWith('"'))
    ) {
      const inner = candidate.slice(1, -1).trim();
      if (inner.startsWith('{') && inner.endsWith('}')) {
        candidate = inner;
      }
    }

    let parsed: {
      type?: string;
      project_id?: string;
      client_email?: string;
      private_key?: string;
    };
    try {
      parsed = JSON.parse(candidate);
    } catch {
      throw new Error(
        'FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON. Copy the entire downloaded Firebase Service Account .json file as-is without editing.'
      );
    }

    if (parsed.type && parsed.type !== 'service_account') {
      throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON must be a Firebase service_account key file.');
    }
    if (!parsed.client_email || !parsed.private_key) {
      throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON is missing client_email or private_key.');
    }
    if (parsed.project_id && parsed.project_id !== FIREBASE_PROJECT_ID) {
      throw new Error(
        `FIREBASE_SERVICE_ACCOUNT_JSON project_id (${parsed.project_id}) does not match configured project (${FIREBASE_PROJECT_ID}).`
      );
    }

    return {
      clientEmail: parsed.client_email,
      privateKey: parsed.private_key,
      projectId: parsed.project_id,
    };
  }

  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;

  if (!clientEmail || !privateKey) {
    throw new Error(
      'Missing Firebase server credentials. Add FIREBASE_SERVICE_ACCOUNT_JSON in Cloudflare Variables and Secrets (or set FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY).'
    );
  }

  return { clientEmail, privateKey };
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
  const { clientEmail, privateKey: privateKeyPem } = getServiceAccountCredentials();

  if (
    oauthCache &&
    oauthCache.clientEmail === clientEmail &&
    Date.now() < oauthCache.expiresAt
  ) {
    return oauthCache.token;
  }

  if (oauthInFlight) {
    return oauthInFlight;
  }

  oauthInFlight = (async () => {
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
  })().finally(() => {
    oauthInFlight = null;
  });

  return oauthInFlight;
}
