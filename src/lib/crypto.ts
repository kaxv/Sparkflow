const PREFIX = 'enc:v1:';
const TAG_BYTES = 16;
export const MASK_TOKEN = '••••••••••••';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function normalizePemBody(rawPem: string): string {
  return rawPem
    .replace(/\\n/g, '\n')
    .replace(/^"|"$/g, '')
    .replace(/-----BEGIN [A-Z ]+-----/g, '')
    .replace(/-----END [A-Z ]+-----/g, '')
    .replace(/\s+/g, '');
}

function readFallbackKeyMaterial(): { pemBody: string; saltId: string } | null {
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
    try {
      const parsed = JSON.parse(candidate) as {
        client_email?: string;
        private_key?: string;
      };
      if (parsed.private_key && parsed.client_email) {
        return {
          pemBody: normalizePemBody(parsed.private_key),
          saltId: parsed.client_email,
        };
      }
    } catch {
      return null;
    }
  }

  const privateKey = process.env.FIREBASE_PRIVATE_KEY;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  if (privateKey && clientEmail) {
    return {
      pemBody: normalizePemBody(privateKey),
      saltId: clientEmail,
    };
  }
  return null;
}

async function importAesKey(usage: 'encrypt' | 'decrypt'): Promise<CryptoKey> {
  const hex = process.env.ENCRYPTION_KEY?.trim();
  if (hex) {
    if (!/^[0-9a-fA-F]{64}$/.test(hex)) {
      throw new Error('ENCRYPTION_KEY must be set to a 64-character hex string (32 bytes).');
    }
    const keyBytes = hexToBytes(hex);
    return globalThis.crypto.subtle.importKey(
      'raw',
      keyBytes as BufferSource,
      { name: 'AES-GCM' },
      false,
      [usage]
    );
  }

  const material = readFallbackKeyMaterial();
  if (!material || !material.pemBody) {
    throw new Error(
      'Missing ENCRYPTION_KEY (and no valid FIREBASE_SERVICE_ACCOUNT_JSON found to derive one).'
    );
  }

  const hkdfBaseKey = await globalThis.crypto.subtle.importKey(
    'raw',
    encoder.encode(material.pemBody) as BufferSource,
    'HKDF',
    false,
    ['deriveKey']
  );

  return globalThis.crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: encoder.encode(`sparkflow-aes-256-gcm-v1:${material.saltId}`) as BufferSource,
      info: encoder.encode('credential-encryption') as BufferSource,
    },
    hkdfBaseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    [usage]
  );
}

export function isEncrypted(value: string | undefined | null): boolean {
  return typeof value === 'string' && value.startsWith(PREFIX);
}

export async function encrypt(plainText: string): Promise<string> {
  const key = await importAesKey('encrypt');
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const encryptedBuf = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource, tagLength: TAG_BYTES * 8 },
    key,
    encoder.encode(plainText) as BufferSource
  );
  const full = new Uint8Array(encryptedBuf);
  const ciphertext = full.subarray(0, full.length - TAG_BYTES);
  const authTag = full.subarray(full.length - TAG_BYTES);
  return `${PREFIX}${bytesToBase64(iv)}:${bytesToBase64(authTag)}:${bytesToBase64(ciphertext)}`;
}

export async function decrypt(cipherPayload: string): Promise<string> {
  if (!isEncrypted(cipherPayload)) {
    throw new Error('Attempted to decrypt a value missing the enc:v1: envelope.');
  }
  const parts = cipherPayload.slice(PREFIX.length).split(':');
  if (parts.length !== 3) {
    throw new Error('Malformed encrypted payload.');
  }
  const [ivB64, tagB64, dataB64] = parts;
  const iv = base64ToBytes(ivB64);
  const tag = base64ToBytes(tagB64);
  const data = base64ToBytes(dataB64);

  const combined = new Uint8Array(data.length + tag.length);
  combined.set(data, 0);
  combined.set(tag, data.length);

  const key = await importAesKey('decrypt');
  const plainBuf = await globalThis.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource, tagLength: TAG_BYTES * 8 },
    key,
    combined as BufferSource
  );
  return decoder.decode(plainBuf);
}

export async function hmacSha256Hex(secret: string, body: string): Promise<string> {
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    encoder.encode(secret) as BufferSource,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await globalThis.crypto.subtle.sign('HMAC', key, encoder.encode(body) as BufferSource);
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function generateWebhookId(): string {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function safeCompare(a: string, b: string): boolean {
  const bytesA = encoder.encode(a);
  const bytesB = encoder.encode(b);
  const maxLen = Math.max(bytesA.length, bytesB.length);
  let diff = bytesA.length ^ bytesB.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (bytesA[i] ?? 0) ^ (bytesB[i] ?? 0);
  }
  return diff === 0;
}
