import { NextResponse, type NextRequest } from 'next/server';
import { safeCompare } from '@/lib/crypto';
import { SESSION_COOKIE_NAME } from '@/lib/firebase/config';
import { ensureSeedData, getSystemSettings } from '@/lib/firebase/bootstrap';
import { fsCount, fsGetDoc, fsSetDoc } from '@/lib/firebase/firestore-rest';
import { verifyFirebaseIdToken } from '@/lib/firebase/server-auth';
import type { Profile } from '@/lib/types';

export const dynamic = 'force-dynamic';

function getSafeErrorHint(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('Missing Firebase server credentials') || raw.includes('Missing FIREBASE_CLIENT_EMAIL')) {
    return 'Cloudflare Worker Runtime Secret missing. Add FIREBASE_SERVICE_ACCOUNT_JSON.';
  }
  if (raw.includes('not valid JSON')) return 'FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON.';
  if (raw.includes('project_id')) return 'Service Account JSON project_id does not match sparkflow-6df30.';
  if (raw.includes('database (default) does not exist') || raw.includes('NOT_FOUND')) {
    return 'Firestore (default) database is not created yet in Firebase Console.';
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('403')) return 'Service Account lacks Firestore permission.';
  return raw.slice(0, 220);
}

export async function POST(req: NextRequest) {
  let body: { idToken?: string; fullName?: string; inviteCode?: string } = {};
  try {
    body = (await req.json()) as { idToken?: string; fullName?: string; inviteCode?: string };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (!body.idToken) return NextResponse.json({ error: 'Missing idToken.' }, { status: 400 });
  const decoded = await verifyFirebaseIdToken(body.idToken);
  if (!decoded) return NextResponse.json({ error: 'Invalid or expired Firebase ID token.' }, { status: 401 });

  try {
    await ensureSeedData();
    let profile: Profile | null = await fsGetDoc<Profile>(`profiles/${decoded.uid}`);

    if (profile?.is_blocked) {
      return NextResponse.json(
        { error: 'Your account has been blocked by the administrator.' },
        { status: 403 }
      );
    }

    if (!profile) {
      const [settings, userCount] = await Promise.all([
        getSystemSettings(),
        fsCount('profiles').catch(() => 0),
      ]);

      if (!settings.allow_public_signups) {
        return NextResponse.json(
          { error: 'Public signups are currently disabled by the administrator.' },
          { status: 403 }
        );
      }

      const cap = settings.max_registered_users;
      if (cap !== null && cap !== undefined && cap > 0 && userCount >= cap) {
        return NextResponse.json(
          { error: `Maximum registered users limit (${cap}) reached. New registrations are closed.` },
          { status: 403 }
        );
      }

      if (settings.invite_code_required && settings.invite_code?.trim()) {
        const provided = (body.inviteCode || '').trim();
        if (!provided || !safeCompare(provided, settings.invite_code.trim())) {
          return NextResponse.json(
            { error: 'Valid invite code is required to create an account.' },
            { status: 403 }
          );
        }
      }

      const email = (decoded.email || '').toLowerCase();
      if (settings.allowed_email_domains?.trim()) {
        const allowed = settings.allowed_email_domains
          .split(',')
          .map((d) => d.trim().toLowerCase().replace(/^@/, ''))
          .filter(Boolean);
        const domain = email.split('@')[1] || '';
        if (allowed.length > 0 && !allowed.includes(domain)) {
          return NextResponse.json(
            { error: `Only emails from ${allowed.join(', ')} are allowed to register.` },
            { status: 403 }
          );
        }
      }

      const newProfile: Omit<Profile, 'id'> = {
        email,
        full_name: body.fullName?.trim() || decoded.name || email.split('@')[0] || 'User',
        role: userCount === 0 ? 'admin' : 'user', // First registered user auto-admin safety
        max_workflows: settings.default_workflow_limit ?? null,
        is_blocked: false,
        created_at: new Date().toISOString(),
      };
      profile = await fsSetDoc<Profile>(`profiles/${decoded.uid}`, newProfile);
    }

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
  } catch (err) {
    console.error('[auth/session] error:', err);
    return NextResponse.json({ error: getSafeErrorHint(err) }, { status: 500 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE_NAME);
  return res;
}
