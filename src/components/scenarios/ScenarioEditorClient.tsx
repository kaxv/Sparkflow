'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { AlertTriangle, ArrowLeft, Loader2 } from 'lucide-react';
import { getScenarioById } from '@/lib/scenarios/firestore';
import type { Scenario } from '@/lib/types';
import { WorkflowBuilder } from './WorkflowBuilder';

export function ScenarioEditorClient() {
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === 'string' ? params.id : '';

  const [scenario, setScenario] = useState<Scenario | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) {
      setError('Invalid scenario ID.');
      setLoading(false);
      return;
    }
    let active = true;
    void (async () => {
      try {
        const doc = await getScenarioById(id);
        if (!active) return;
        if (!doc) {
          setError('Scenario not found in Firestore.');
        } else {
          setScenario(doc);
        }
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load scenario.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-slate-50 text-slate-600 dark:bg-slate-950 dark:text-slate-300">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
        <p className="mt-3 text-xs font-semibold">Loading scenario canvas...</p>
      </div>
    );
  }

  if (error || !scenario) {
    return (
      <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-slate-50 p-6 text-center dark:bg-slate-950">
        <div className="max-w-sm rounded-2xl border border-rose-500/30 bg-white p-6 shadow-lg dark:bg-slate-900">
          <AlertTriangle className="mx-auto h-7 w-7 text-rose-500" />
          <h2 className="mt-3 text-sm font-bold text-slate-900 dark:text-slate-100">
            Could not open scenario
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {error || 'Scenario does not exist.'}
          </p>
          <Link
            href="/scenarios"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Scenarios
          </Link>
        </div>
      </div>
    );
  }

  return <WorkflowBuilder mode="edit" initialScenario={scenario} />;
}
