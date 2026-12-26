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

async function importAesKey(usage: 'encrypt' | 'decrypt'): Promise<CryptoKey> {
  const hex = process.env.ENCRYPTION_KEY;
  if (!hex || !/^[0-9a-fA-F]{64}$/.test(hex)) {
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
