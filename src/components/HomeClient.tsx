'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, type User } from 'firebase/auth';
import { getFirebaseAuth } from '@/lib/firebase/client';
import { createScenario, deleteScenario, subscribeScenarios } from '@/lib/scenarios/firestore';
import type { Scenario } from '@/lib/types';

const button = 'rounded-lg bg-indigo-600 px-4 py-2 text-white';

export default function HomePage() {
  const [user, setUser] = useState<User | null>(null);
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [error, setError] = useState('');
  const fail = (e: unknown) => setError(e instanceof Error ? e.message : String(e));

  useEffect(() => {
    try {
      return onAuthStateChanged(getFirebaseAuth(), setUser);
    } catch (e) {
      fail(e);
      return undefined;
    }
  }, []);
  useEffect(() => {
    setScenarios([]);
    return user ? subscribeScenarios(user.uid, setScenarios, fail) : undefined;
  }, [user]);

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Sparkflow</h1>
      {error && <p role="alert" className="text-rose-600">{error}</p>}
      {!user ? (
        <button className={button} onClick={() => signInWithPopup(getFirebaseAuth(), new GoogleAuthProvider()).catch(fail)}>
          Sign in with Google
        </button>
      ) : (
        <>
          <button className={button} onClick={() => createScenario(user.uid, 'Untitled scenario').catch(fail)}>
            Create scenario
          </button>
          {scenarios.length === 0 && <p>No scenarios yet. Create your first one.</p>}
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {scenarios.map((s) => (
              <li key={s.id} className="flex items-center gap-4 py-3">
                <span className="flex-1 truncate">{s.name}</span>
                <span>{s.status}</span>
                <Link className="underline" href={`/scenarios/${s.id}/edit`}>Edit</Link>
                <button className="text-rose-600" onClick={() => {
                  if (window.confirm(`Delete "${s.name}"?`)) deleteScenario(s.id).catch(fail);
                }}>Delete</button>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
