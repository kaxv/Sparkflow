const SENSITIVE_KEY_RE = /(secret|token|password|passwd|authorization|auth_header|cookie|api[-_]?key|apikey|private[-_]?key|client[-_]?secret|webhook[-_]?secret|signature|bearer|credential|service[-_]?account|access[-_]?key|refresh[-_]?token|session|app[-_]?password)/i;

const TOKEN_VALUE_PATTERNS: RegExp[] = [
  /Bearer\s+[A-Za-z0-9._~+/=-]{10,}/gi,
  /eyJ[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{10,}/g,
  /\b\d{8,12}:[A-Za-z0-9_-]{30,}\b/g, // Telegram bot tokens
  /\bsk-[A-Za-z0-9_-]{16,}\b/g, // API keys
  /\bAIza[0-9A-Za-z_-]{30,}\b/g, // Google API keys
  /enc:v1:[^\s"']+/g,
];

export function maskSecretString(input: string): string {
  if (!input) return input;
  let out = input;
  for (const re of TOKEN_VALUE_PATTERNS) {
    out = out.replace(re, (m) => {
      if (m.toLowerCase().startsWith('bearer ')) return 'Bearer ••••••••';
      if (m.startsWith('enc:v1:')) return 'enc:v1:[MASKED]';
      return `${m.slice(0, 4)}••••[MASKED]`;
    });
  }
  return out;
}

export function maskSensitiveData<T = unknown>(value: T, depth = 0): T {
  if (depth > 8 || value === null || value === undefined) return value;
  if (typeof value === 'string') {
    return maskSecretString(value) as unknown as T;
  }
  if (typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.map((item) => maskSensitiveData(item, depth + 1)) as unknown as T;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (SENSITIVE_KEY_RE.test(k)) {
      if (typeof v === 'string' && v.trim()) {
        out[k] = v.length > 8 ? `${v.slice(0, 2)}••••••••${v.slice(-2)}` : '••••••••';
      } else if (v === null || v === undefined || v === '') {
        out[k] = v;
      } else {
        out[k] = '[MASKED]';
      }
    } else {
      out[k] = maskSensitiveData(v, depth + 1);
    }
  }
  return out as T;
}

export function maskHeaders(headers?: Record<string, string> | null): Record<string, string> {
  if (!headers || typeof headers !== 'object') return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers)) {
    out[k] = SENSITIVE_KEY_RE.test(k) ? '•••••••• [MASKED]' : maskSecretString(String(v ?? ''));
  }
  return out;
}
