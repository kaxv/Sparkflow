import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE_NAME } from '@/lib/firebase/config';
import { ensureSeedData, getSystemSettings } from '@/lib/firebase/bootstrap';
import { fsGetDoc, fsSetDoc } from '@/lib/firebase/firestore-rest';
import { verifyFirebaseIdToken } from '@/lib/firebase/server-auth';
import type { Profile } from '@/lib/types';

export const dynamic = 'force-dynamic';

function getSafeErrorHint(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);

  if (
    raw.includes('Missing Firebase server credentials') ||
    raw.includes('Missing FIREBASE_CLIENT_EMAIL')
  ) {
    return 'Cloudflare Worker Runtime Secret missing. FIREBASE_SERVICE_ACCOUNT_JSON add karein (aur check karein ki GitHub par 1-secret patch updated hai).';
  }
  if (raw.includes('not valid JSON')) {
    return 'FIREBASE_SERVICE_ACCOUNT_JSON valid JSON nahi hai. Downloaded .json file ko bina edit kiye paste karein.';
  }
  if (raw.includes('project_id')) {
    return 'Service Account JSON ka project_id sparkflow-6df30 se match nahi kar raha.';
  }
  if (raw.includes('database (default) does not exist') || raw.includes('NOT_FOUND')) {
    return 'Firestore (default) database abhi create nahi hua hai. Firebase Console -> Firestore Database -> Create database karein.';
  }
  if (raw.includes('has not been used in project') || raw.includes('disabled')) {
    return 'Cloud Firestore API disabled hai. Firebase Console mein Firestore database create/enable karein.';
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return 'Service Account ko Firestore access permission nahi hai (PERMISSION_DENIED).';
  }
  if (raw.includes('ENCRYPTION_KEY')) {
    return 'ENCRYPTION_KEY missing ya invalid format (64 hex chars required).';
  }
  if (
    raw.includes('jwt-bearer') ||
    raw.includes('Invalid JWT') ||
    raw.includes('invalid_grant') ||
    raw.includes('atob')
  ) {
    return 'Service Account private_key invalid ya corrupt hai. Nayi JSON key download karke paste karein.';
  }
  return raw.slice(0, 220);
}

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

  try {
    await ensureSeedData();
    let profile: Profile | null = await fsGetDoc<Profile>(`profiles/${decoded.uid}`);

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
  } catch (err) {
    console.error('[auth/session] Firestore/Auth error:', err);
    const hint = getSafeErrorHint(err);
    const flags = [
      `SA_JSON=${Boolean(process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim())}`,
      `EMAIL=${Boolean(process.env.FIREBASE_CLIENT_EMAIL?.trim())}`,
      `KEY=${Boolean(process.env.FIREBASE_PRIVATE_KEY?.trim())}`,
      `ENC=${Boolean(process.env.ENCRYPTION_KEY?.trim())}`,
    ].join(', ');

    return NextResponse.json(
      { error: `${hint} [${flags}]` },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE_NAME);
  return res;
}
