'use client';

import { useEffect, useMemo, useState } from 'react';
import { collection, doc, onSnapshot, writeBatch } from 'firebase/firestore';
import { Loader2, RefreshCw, Search } from 'lucide-react';
import { getFirebaseDb } from '@/lib/firebase/client';
import {
  BUILTIN_MODULE_CATALOG,
  mergeDynamicModules,
  resolveModuleIcon,
} from '@/lib/scenarios/catalog';
import type { ModuleCatalogItem, ModuleDefinition } from '@/lib/types';

export function AdminModuleRegistryClient() {
  const [modules, setModules] = useState<ModuleCatalogItem[]>(BUILTIN_MODULE_CATALOG);
  const [firestoreCount, setFirestoreCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => {
    const db = getFirebaseDb();
    const col = collection(db, 'module_definitions');

    const unsub = onSnapshot(
      col,
      (snap) => {
        setFirestoreCount(snap.size);
        const defs = snap.docs.map(
          (d) => ({ id: d.id, ...d.data() }) as unknown as ModuleDefinition
        );
        const merged = mergeDynamicModules(defs, []);
        setModules(merged);
        setLoading(false);
      },
      (err) => {
        console.error('Admin module registry listener error:', err);
        setModules(BUILTIN_MODULE_CATALOG);
        setLoading(false);
      }
    );

    return () => unsub();
  }, []);

  // One-click: push all built-in catalog modules into Firestore `module_definitions`
  async function syncBuiltinsToFirestore() {
    setSyncing(true);
    try {
      const db = getFirebaseDb();
      const batch = writeBatch(db);
      for (const item of BUILTIN_MODULE_CATALOG) {
        const ref = doc(db, 'module_definitions', item.moduleId);
        batch.set(
          ref,
          {
            moduleId: item.moduleId,
            app: item.app,
            name: item.name,
            icon: item.icon ?? '',
            color: item.color ?? '#6366f1',
            nodeType: item.nodeType,
            category: (item as { category?: string }).category ?? 'general',
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
      }
      await batch.commit();
    } catch (err) {
      console.error('Sync failed:', err);
      alert(err instanceof Error ? err.message : 'Sync failed — check Firestore rules.');
    } finally {
      setSyncing(false);
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return modules;
    return modules.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.app.toLowerCase().includes(q) ||
        m.moduleId.toLowerCase().includes(q)
    );
  }, [modules, search]);

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-sm font-bold">Apps &amp; Module Registry</h2>
          <p className="text-[11px] text-slate-400">
            Showing {modules.length} total modules ({firestoreCount} stored in Firestore)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search app or module..."
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <button
            type="button"
            disabled={syncing}
            onClick={() => void syncBuiltinsToFirestore()}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {syncing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            Sync Built-in Modules
          </button>
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-xs text-slate-400 dark:border-slate-800 dark:bg-slate-900">
          <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />
          Loading modules...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((m) => {
            const Icon = resolveModuleIcon(
              `${m.icon ?? ''} ${m.moduleId ?? ''} ${m.app ?? ''} ${m.name ?? ''}`
            );
            return (
              <div
                key={m.moduleId}
                className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div
                  style={{ backgroundColor: m.color || '#6366f1' }}
                  className="flex h-11 w-11 shrink-0 aspect-square items-center justify-center rounded-full text-white shadow-sm"
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                    {m.name}
                  </p>
                  <p className="truncate text-[10px] text-slate-500">
                    {m.app} · {m.moduleId}
                  </p>
                  <span className="mt-1 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-semibold uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {m.nodeType}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
