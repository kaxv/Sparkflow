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
