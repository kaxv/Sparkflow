import { NextResponse, type NextRequest } from 'next/server';
import { safeCompare } from '@/lib/crypto';
import { SESSION_COOKIE_NAME } from '@/lib/firebase/config';
import { ensureSeedData, getSystemSettings } from '@/lib/firebase/bootstrap';
import { fsCount, fsGetDoc, fsSetDoc } from '@/lib/firebase/firestore-rest';
import { verifyFirebaseIdToken } from '@/lib/firebase/server-auth';
import {
  clearIpAttempts,
  detectSuspiciousPayload,
  getClientIp,
  isIpBlocked,
  recordFailedLoginAttempt,
  blockIpAddress,
} from '@/lib/ip-security';
import type { Profile } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const userAgent = req.headers.get('user-agent') || '';

  // 1) Z+ Security: Reject immediately if IP is blocked
  const blockStatus = await isIpBlocked(ip);
  if (blockStatus.blocked) {
    return NextResponse.json(
      { error: `Access Denied: Your IP (${ip}) is blocked. Reason: ${blockStatus.reason || 'Suspicious activity'}` },
      { status: 403 }
    );
  }

  let rawBody = '';
  try {
    rawBody = await req.text();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  // 2) Detect SQLi / XSS / path traversal attempts -> instant IP block
  const threat = detectSuspiciousPayload(rawBody);
  if (threat) {
    await blockIpAddress({ ip, reason: `Attack detected on login: ${threat}`, permanent: true, userAgent });
    return NextResponse.json({ error: 'Suspicious activity detected. IP permanently blocked.' }, { status: 403 });
  }

  let body: { idToken?: string; fullName?: string; inviteCode?: string } = {};
  try {
    body = JSON.parse(rawBody);
  } catch {
    await recordFailedLoginAttempt({ ip, userAgent, reason: 'Malformed JSON login attempt' });
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (!body.idToken) {
    await recordFailedLoginAttempt({ ip, userAgent, reason: 'Missing ID token' });
    return NextResponse.json({ error: 'Missing idToken.' }, { status: 400 });
  }

  const decoded = await verifyFirebaseIdToken(body.idToken);
  if (!decoded) {
    const res = await recordFailedLoginAttempt({ ip, userAgent, reason: 'Invalid or forged Firebase ID token' });
    return NextResponse.json(
      {
        error: res.blockedNow
          ? 'Too many invalid login attempts. Your IP has been blocked for 24 hours.'
          : 'Invalid or expired Firebase ID token.',
      },
      { status: res.blockedNow ? 403 : 401 }
    );
  }

  await ensureSeedData();
  let profile: Profile | null = await fsGetDoc<Profile>(`profiles/${decoded.uid}`);
  if (profile?.is_blocked) {
    await recordFailedLoginAttempt({ ip, email: decoded.email, userAgent, reason: 'Blocked user login attempt' });
    return NextResponse.json({ error: 'Your account has been blocked by the administrator.' }, { status: 403 });
  }

  if (!profile) {
    const [settings, userCount] = await Promise.all([
      getSystemSettings(),
      fsCount('profiles').catch(() => 0),
    ]);

    if (!settings.allow_public_signups) {
      return NextResponse.json({ error: 'Public signups are currently disabled by the administrator.' }, { status: 403 });
    }
    const cap = settings.max_registered_users;
    if (cap !== null && cap !== undefined && cap > 0 && userCount >= cap) {
      return NextResponse.json({ error: `Maximum registered users limit (${cap}) reached.` }, { status: 403 });
    }
    if (settings.invite_code_required && settings.invite_code?.trim()) {
      const provided = (body.inviteCode || '').trim();
      if (!provided || !safeCompare(provided, settings.invite_code.trim())) {
        await recordFailedLoginAttempt({ ip, email: decoded.email, userAgent, reason: 'Invalid invite code' });
        return NextResponse.json({ error: 'Valid invite code is required.' }, { status: 403 });
      }
    }

    const email = (decoded.email || '').toLowerCase();
    const isFirstAdmin = userCount === 0;
    const newProfile: Omit<Profile, 'id'> = {
      email,
      full_name: body.fullName?.trim() || decoded.name || email.split('@')[0] || 'User',
      role: isFirstAdmin ? 'admin' : 'user',
      max_workflows: isFirstAdmin ? null : settings.default_workflow_limit ?? 2,
      is_blocked: false,
      created_at: new Date().toISOString(),
    };
    profile = await fsSetDoc<Profile>(`profiles/${decoded.uid}`, newProfile);
  }

  // Successful login -> clear failed attempts for this IP
  await clearIpAttempts(ip);

  const isHttps = req.headers.get('x-forwarded-proto') === 'https' || req.url.startsWith('https://');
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
