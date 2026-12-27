'use client';
import { useEffect, useRef } from 'react';

export function AuthSessionSync() {
  const lastSyncRef = useRef<{ token: string; at: number } | null>(null);

  useEffect(() => {
    let active = true;
    let unsub: (() => void) | undefined;

    void (async () => {
      try {
        const [{ onIdTokenChanged }, { getFirebaseAuth }] = await Promise.all([
          import('firebase/auth'),
          import('@/lib/firebase/client'),
        ]);
        if (!active) return;

        const auth = getFirebaseAuth();
        unsub = onIdTokenChanged(auth, async (user) => {
          if (!user || !active) return;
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
      } catch {
        // ignore client SDK lazy-load errors
      }
    })();

    return () => {
      active = false;
      unsub?.();
    };
  }, []);

  return null;
}
