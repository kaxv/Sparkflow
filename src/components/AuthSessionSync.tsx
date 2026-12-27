'use client';
import { useEffect, useRef } from 'react';
import { onIdTokenChanged } from 'firebase/auth';
import { getFirebaseAuth } from '@/lib/firebase/client';

export function AuthSessionSync() {
  const lastSyncRef = useRef<{ token: string; at: number } | null>(null);

  useEffect(() => {
    const auth = getFirebaseAuth();
    const unsub = onIdTokenChanged(auth, async (user) => {
      if (!user) return;
      try {
        const token = await user.getIdToken();
        const prev = lastSyncRef.current;
        if (prev && prev.token === token && Date.now() - prev.at < 40 * 60 * 1000) {
          return;
        }
        const res = await fetch('/api/auth/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken: token }),
        });
        if (res.ok) {
          lastSyncRef.current = { token, at: Date.now() };
        }
      } catch {
        // ignore transient network errors
      }
    });
    return () => unsub();
  }, []);

  return null;
}
