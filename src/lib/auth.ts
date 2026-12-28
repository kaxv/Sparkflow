import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SESSION_COOKIE_NAME } from './firebase/config';
import { fsGetDoc } from './firebase/firestore-rest';
import { verifyFirebaseIdToken } from './firebase/server-auth';
import type { Profile } from './types';

export const getRequestUser = cache(
  async (): Promise<{ userId: string; email: string; profile: Profile } | null> => {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;

    const decoded = await verifyFirebaseIdToken(token);
    if (!decoded) return null;

    const profile = await fsGetDoc<Profile>(`profiles/${decoded.uid}`);
    if (!profile || profile.is_blocked) return null;

    return { userId: decoded.uid, email: decoded.email, profile };
  }
);

export const getSessionProfile = cache(
  async (): Promise<{ userId: string; profile: Profile } | null> => {
    const user = await getRequestUser();
    if (!user) return null;
    return { userId: user.userId, profile: user.profile };
  }
);

export async function requireUser() {
  const session = await getSessionProfile();
  if (!session) redirect('/login');
  return session;
}

export async function requireAdmin() {
  const session = await requireUser();
  if (session.profile.role !== 'admin') redirect('/dashboard');
  return session;
}
