'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  Edit3,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { getFirebaseDb } from '@/lib/firebase/client';
import {
  BUILTIN_MODULE_CATALOG,
  resolveModuleIcon,
} from '@/lib/scenarios/catalog';

export interface RegistryModuleDoc {
  id: string;
  moduleId: string;
  app: string;
  name: string;
  icon: string;
  color: string;
  nodeType: 'trigger' | 'action' | 'router' | 'utility';
  category: string;
  enabled: boolean;
  updatedAt?: string;
}

const EMPTY_FORM: Omit<RegistryModuleDoc, 'id' | 'updatedAt'> = {
  moduleId: '',
  app: '',
  name: '',
  icon: 'webhook',
  color: '#6366f1',
  nodeType: 'action',
  category: 'general',
  enabled: true,
};

export function AdminModuleRegistryClient() {
  const [modules, setModules] = useState<RegistryModuleDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Add / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Real-time fetch from Firestore `module_definitions`
  useEffect(() => {
    const db = getFirebaseDb();
    const col = collection(db, 'module_definitions');

    const unsub = onSnapshot(
      col,
      (snap) => {
        const list = snap.docs.map((d) => {
          const data = d.data() as Partial<RegistryModuleDoc>;
          return {
            id: d.id,
            moduleId: data.moduleId || d.id,
            app: data.app || 'Custom',
            name: data.name || data.moduleId || d.id,
            icon: data.icon || '',
            color: data.color || '#6366f1',
            nodeType: data.nodeType || 'action',
            category: data.category || 'general',
            enabled: data.enabled !== false,
            updatedAt: data.updatedAt,
          } satisfies RegistryModuleDoc;
        });

        list.sort((a, b) => a.name.localeCompare(b.name));
        setModules(list);
        setLoading(false);
        setError(null);
      },
      (err) => {
        console.error('module_definitions listener error:', err);
        setError(err.message);
        setLoading(false);
      }
    );

    return () => unsub();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return modules;
    return modules.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.app.toLowerCase().includes(q) ||
        m.moduleId.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q)
    );
  }, [modules, search]);

  const openAddModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (mod: RegistryModuleDoc) => {
    setEditingId(mod.id);
    setForm({
      moduleId: mod.moduleId,
      app: mod.app,
      name: mod.name,
      icon: mod.icon,
      color: mod.color,
      nodeType: mod.nodeType,
      category: mod.category,
      enabled: mod.enabled,
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    const cleanId = (editingId || form.moduleId)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '_');

    if (!cleanId || !form.name.trim() || !form.app.trim()) {
      alert('Module ID, App name, and Display name are required.');
      return;
    }

    setSaving(true);
    try {
      const db = getFirebaseDb();
      await setDoc(
        doc(db, 'module_definitions', cleanId),
        {
          moduleId: cleanId,
          app: form.app.trim(),
          name: form.name.trim(),
          icon: form.icon.trim(),
          color: form.color.trim() || '#6366f1',
          nodeType: form.nodeType,
          category: form.category.trim() || 'general',
          enabled: form.enabled,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      setModalOpen(false);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to save module.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (mod: RegistryModuleDoc) => {
    if (!window.confirm(`Delete "${mod.name}" (${mod.moduleId}) from Firestore?`)) return;
    setBusyId(mod.id);
    try {
      const db = getFirebaseDb();
      await deleteDoc(doc(db, 'module_definitions', mod.id));
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleEnabled = async (mod: RegistryModuleDoc) => {
    setBusyId(mod.id);
    try {
      const db = getFirebaseDb();
      await setDoc(
        doc(db, 'module_definitions', mod.id),
        { enabled: !mod.enabled, updatedAt: new Date().toISOString() },
        { merge: true }
      );
    } finally {
      setBusyId(null);
    }
  };

  const syncBuiltinsToFirestore = async () => {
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
            enabled: true,
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
      }
      await batch.commit();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Sync failed — check Firestore rules.');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Apps &amp; Module Registry
          </h2>
          <p className="text-[11px] text-slate-400">
            Real-time from Firestore `module_definitions` · {modules.length} module(s)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search app, name, ID..."
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <button
            type="button"
            disabled={syncing}
            onClick={() => void syncBuiltinsToFirestore()}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {syncing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5 text-indigo-500" />
            )}
            Sync Built-in
          </button>

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" /> Add Module
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-600 dark:text-rose-300">
          Firestore error: {error}
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full min-w-[720px] text-left text-xs">
          <thead className="border-b border-slate-100 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-950">
            <tr>
              <th className="px-4 py-3">Module</th>
              <th className="px-4 py-3">App / ID</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-slate-400">
                  <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />
                  Loading `module_definitions`...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-slate-400">
                  No modules found in Firestore. Click <b>Sync Built-in</b> or <b>Add Module</b>.
                </td>
              </tr>
            ) : (
              filtered.map((m) => {
                const Icon = resolveModuleIcon(
                  `${m.icon ?? ''} ${m.moduleId ?? ''} ${m.app ?? ''} ${m.name ?? ''}`
                );
                return (
                  <tr key={m.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          style={{ backgroundColor: m.color || '#6366f1' }}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white shadow-sm"
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="font-bold text-slate-900 dark:text-slate-100">
                          {m.name}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-700 dark:text-slate-200">{m.app}</div>
                      <div className="font-mono text-[10px] text-slate-400">{m.moduleId}</div>
                    </td>
                    <td className="px-4 py-3 uppercase text-[10px] font-semibold text-slate-500">
                      {m.nodeType}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        disabled={busyId === m.id}
                        onClick={() => void handleToggleEnabled(m)}
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold transition ${
                          m.enabled
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : 'bg-slate-200 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {m.enabled ? 'Enabled' : 'Disabled'}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(m)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold hover:border-indigo-500 hover:text-indigo-600 dark:border-slate-700"
                        >
                          <Edit3 className="h-3 w-3" /> Edit
                        </button>
                        <button
                          type="button"
                          disabled={busyId === m.id}
                          onClick={() => void handleDelete(m)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-rose-500 hover:bg-rose-50 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-rose-500/10"
                        >
                          <Trash2 className="h-3 w-3" /> Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div
          onClick={() => setModalOpen(false)}
          className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">
                {editingId ? `Edit Module — ${editingId}` : 'Add New Module'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                  Module ID
                </label>
                <input
                  disabled={Boolean(editingId)}
                  value={form.moduleId}
                  onChange={(e) => setForm((f) => ({ ...f, moduleId: e.target.value }))}
                  placeholder="e.g. youtube_upload"
                  className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                    App Name
                  </label>
                  <input
                    value={form.app}
                    onChange={(e) => setForm((f) => ({ ...f, app: e.target.value }))}
                    placeholder="YouTube"
                    className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                    Display Name
                  </label>
                  <input
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="Upload Video"
                    className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                    Node Type
                  </label>
                  <select
                    value={form.nodeType}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        nodeType: e.target.value as RegistryModuleDoc['nodeType'],
                      }))
                    }
                    className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="trigger">Trigger</option>
                    <option value="action">Action</option>
                    <option value="router">Router</option>
                    <option value="utility">Utility</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                    Category
                  </label>
                  <input
                    value={form.category}
                    onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                    placeholder="social"
                    className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                    Icon Key
                  </label>
                  <input
                    value={form.icon}
                    onChange={(e) => setForm((f) => ({ ...f, icon: e.target.value }))}
                    placeholder="youtube"
                    className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                    Color
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={form.color}
                      onChange={(e) => setForm((f) => ({ ...f, color: e.target.value }))}
                      className="h-9 w-12 cursor-pointer rounded-lg border border-slate-200 bg-transparent p-0.5 dark:border-slate-700"
                    />
                    <input
                      value={form.color}
                      onChange={(e) => setForm((f) => ({ ...f, color: e.target.value }))}
                      className="h-9 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 font-mono dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Module'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
