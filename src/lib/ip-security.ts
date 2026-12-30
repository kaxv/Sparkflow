import { fsCreateDoc, fsDeleteDoc, fsGetDoc, fsQuery, fsSetDoc } from './firebase/firestore-rest';

export const MAX_FAILED_ATTEMPTS = 5;
export const ATTEMPT_WINDOW_MS = 15 * 60 * 1000; // 15 min
export const AUTO_BLOCK_DURATION_MS = 24 * 60 * 60 * 1000; // 24 hours

export interface BlockedIpDoc {
  id: string;
  ip: string;
  reason: string;
  blocked_at: string;
  expires_at: string | null; // null = permanent
  attempts: number;
  user_agent?: string;
}

export interface IpAttemptDoc {
  id: string;
  ip: string;
  count: number;
  first_attempt_at: string;
  last_attempt_at: string;
  last_email?: string;
}

export function getClientIp(headers: Headers): string {
  const cf = headers.get('cf-connecting-ip');
  if (cf && cf.trim()) return cf.trim();
  const xff = headers.get('x-forwarded-for');
  if (xff && xff.trim()) return xff.split(',')[0].trim();
  const real = headers.get('x-real-ip');
  if (real && real.trim()) return real.trim();
  return 'unknown';
}

function ipDocKey(ip: string): string {
  return ip.replace(/[^a-zA-Z0-9._-]/g, '_');
}

export async function isIpBlocked(ip: string): Promise<{ blocked: boolean; reason?: string; expiresAt?: string | null }> {
  if (!ip || ip === 'unknown') return { blocked: false };
  const doc = await fsGetDoc<BlockedIpDoc>(`blocked_ips/${ipDocKey(ip)}`).catch(() => null);
  if (!doc) return { blocked: false };

  if (doc.expires_at) {
    const expMs = new Date(doc.expires_at).getTime();
    if (expMs > 0 && Date.now() > expMs) {
      // Auto-unblock expired entry
      await fsDeleteDoc(`blocked_ips/${ipDocKey(ip)}`).catch(() => {});
      return { blocked: false };
    }
  }
  return { blocked: true, reason: doc.reason, expiresAt: doc.expires_at ?? null };
}

export async function blockIpAddress(params: {
  ip: string;
  reason: string;
  attempts?: number;
  permanent?: boolean;
  userAgent?: string;
}): Promise<void> {
  const now = new Date();
  const expiresAt = params.permanent ? null : new Date(now.getTime() + AUTO_BLOCK_DURATION_MS).toISOString();
  await fsSetDoc(`blocked_ips/${ipDocKey(params.ip)}`, {
    ip: params.ip,
    reason: params.reason.slice(0, 240),
    blocked_at: now.toISOString(),
    expires_at: expiresAt,
    attempts: Number(params.attempts ?? 1),
    user_agent: (params.userAgent || '').slice(0, 200),
  });
  await fsCreateDoc('security_events', {
    ip: params.ip,
    event: 'ip_blocked',
    reason: params.reason.slice(0, 240),
    user_agent: (params.userAgent || '').slice(0, 200),
    created_at: now.toISOString(),
  }).catch(() => {});
}

export async function recordFailedLoginAttempt(params: {
  ip: string;
  email?: string;
  userAgent?: string;
  reason?: string;
}): Promise<{ blockedNow: boolean; attempts: number }> {
  const key = ipDocKey(params.ip);
  const now = Date.now();
  const existing = await fsGetDoc<IpAttemptDoc>(`ip_attempts/${key}`).catch(() => null);

  let count = 1;
  let firstAttemptAt = new Date(now).toISOString();
  if (existing) {
    const firstMs = new Date(existing.first_attempt_at).getTime();
    if (now - firstMs <= ATTEMPT_WINDOW_MS) {
      count = Number(existing.count || 0) + 1;
      firstAttemptAt = existing.first_attempt_at;
    }
  }

  await fsSetDoc(`ip_attempts/${key}`, {
    ip: params.ip,
    count,
    first_attempt_at: firstAttemptAt,
    last_attempt_at: new Date(now).toISOString(),
    last_email: (params.email || '').slice(0, 120),
  }).catch(() => {});

  if (count >= MAX_FAILED_ATTEMPTS) {
    await blockIpAddress({
      ip: params.ip,
      reason: params.reason || `Auto-blocked after ${count} failed login attempts in 15 min`,
      attempts: count,
      permanent: false,
      userAgent: params.userAgent,
    });
    return { blockedNow: true, attempts: count };
  }

  return { blockedNow: false, attempts: count };
}

export async function clearIpAttempts(ip: string): Promise<void> {
  if (!ip || ip === 'unknown') return;
  await fsDeleteDoc(`ip_attempts/${ipDocKey(ip)}`).catch(() => {});
}

export function detectSuspiciousPayload(raw: string): string | null {
  if (!raw) return null;
  const patterns: [RegExp, string][] = [
    [/(union.+select|drop.+table|or\s+1\s*=\s*1)/i, 'SQL injection pattern'],
    [/(<script|javascript:|onerror\s*=|onload\s*=)/i, 'XSS attack pattern'],
    [/(\.\.\/|\.\.\|\/etc\/passwd)/i, 'Path traversal attempt'],
  ];
  for (const [re, label] of patterns) {
    if (re.test(raw)) return label;
  }
  return null;
}

export async function listBlockedIps(): Promise<BlockedIpDoc[]> {
  const rows = await fsQuery<BlockedIpDoc>('blocked_ips', { limit: 200 }).catch(() => [] as BlockedIpDoc[]);
  return rows.sort((a, b) => new Date(b.blocked_at || 0).getTime() - new Date(a.blocked_at || 0).getTime());
}
