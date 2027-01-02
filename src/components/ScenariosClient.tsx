'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { getFirebaseAuth, missingFirebaseConfig } from '@/lib/firebase/client';
import { createScenario, subscribeScenarios } from '@/lib/scenarios/firestore';
import { ListSkeleton } from '@/components/Skeleton';
import type { Scenario } from '@/lib/types';

export default function ScenariosClient() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [scenarios, setScenarios] = useState<Scenario[] | null>(null);
  const [error, setError] = useState('');
  const fail = (e: unknown) => setError(e instanceof Error ? e.message : String(e));

  useEffect(() => {
    if (missingFirebaseConfig().length) {
      router.replace('/');
      return undefined;
    }
    return onAuthStateChanged(getFirebaseAuth(), (next) => (next ? setUser(next) : router.replace('/')));
  }, [router]);

  useEffect(
    () => (user ? subscribeScenarios(user.uid, setScenarios, (e) => { fail(e); setScenarios([]); }) : undefined),
    [user],
  );

  if (!user || scenarios === null) return <ListSkeleton />;

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Scenarios</h1>
        <button onClick={() => signOut(getFirebaseAuth()).catch(fail)}>Sign out</button>
      </div>
      {error && <p role="alert" className="text-rose-600">{error}</p>}
      <button className="rounded-lg bg-indigo-600 px-4 py-2 text-white" onClick={() => createScenario(user.uid, 'Untitled scenario').catch(fail)}>
        Create scenario
      </button>
      {scenarios.length === 0 && !error && <p>No scenarios yet. Create your first one.</p>}
      <ul className="divide-y divide-slate-200 dark:divide-slate-800">
        {scenarios.map((s) => (
          <li key={s.id} className="flex justify-between py-3"><span>{s.name}</span><span>{s.status}</span></li>
        ))}
      </ul>
    </main>
  );
}
