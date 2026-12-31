const SENSITIVE_KEY_RE =
  /(secret|token|password|passwd|api[_-]?key|apikey|authorization|cookie|credential|private[_-]?key|client[_-]?secret|signature|hmac|webhook[_-]?secret|razorpay[_-]?secret)/i;

const SECRET_VALUE_RE =
  /(Bearer\s+[A-Za-z0-9\-._~+/]+=*|sk_(?:live|test)_[A-Za-z0-9]+|pk_(?:live|test)_[A-Za-z0-9]+|AIza[0-9A-Za-z\-_]{20,}|ghp_[0-9A-Za-z]{20,}|re_[0-9A-Za-z_]{16,}|xkeysib-[0-9A-Za-z\-_]{16,}|\b\d{8,12}:[A-Za-z0-9_-]{25,}\b)/gi;

export function maskSecretString(input: string): string {
  if (!input || typeof input !== 'string') return '';
  return input.replace(SECRET_VALUE_RE, (match) => {
    if (match.toLowerCase().startsWith('bearer ')) {
      return 'Bearer ••••••••';
    }
    if (match.length <= 6) return '••••••••';
    return `${match.slice(0, 3)}••••••••${match.slice(-2)}`;
  });
}

export function maskKeyValue(value: string): string {
  const clean = String(value || '').trim();
  if (!clean) return '';
  if (clean.length <= 4) return '••••••••';
  return `${clean.slice(0, 2)}••••••••${clean.slice(-2)}`;
}

export function maskSensitiveData<T>(value: T, depth = 0): T {
  if (depth > 8 || value === null || value === undefined) return value;
  if (typeof value === 'string') return maskSecretString(value) as T;
  if (typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.map((item) => maskSensitiveData(item, depth + 1)) as T;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (SENSITIVE_KEY_RE.test(k)) {
      if (typeof v === 'string') {
        out[k] = v.length > 0 ? maskKeyValue(v) : '';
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
