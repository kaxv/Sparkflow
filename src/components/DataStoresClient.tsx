'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmModal } from './ConfirmModal';

export interface DataStoreItem {
  id: string;
  user_id: string;
  name: string;
  description: string;
  columns: string[];
  rows: Record<string, string>[];
  storage_used_bytes: number;
  created_at: string;
  updated_at: string;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 2) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function DataStoresClient({
  userId,
  initialStores,
}: {
  userId: string;
  initialStores: DataStoreItem[];
}) {
  const [stores, setStores] = useState<DataStoreItem[]>(initialStores);
  const [activeId, setActiveId] = useState<string>(initialStores[0]?.id || '');
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Create Store Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newCols, setNewCols] = useState('key, value');

  // Add / Edit Row Modal
  const [rowModalOpen, setRowModalOpen] = useState(false);
  const [editingRowIdx, setEditingRowIdx] = useState<number | null>(null);
  const [rowDraft, setRowDraft] = useState<Record<string, string>>({});

  // Delete Store Confirm
  const [deleteTarget, setDeleteTarget] = useState<DataStoreItem | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  // Real-time Firestore listener
  useEffect(() => {
    if (!userId) return;
    let active = true;
    let unsub: (() => void) | undefined;

    void (async () => {
      try {
        const [{ collection, onSnapshot, query, where }, { getFirebaseDb }] = await Promise.all([
          import('firebase/firestore'),
          import('@/lib/firebase/client'),
        ]);
        if (!active) return;
        const db = getFirebaseDb();
        const q = query(collection(db, 'data_stores'), where('user_id', '==', userId));
        unsub = onSnapshot(
          q,
          (snap) => {
            if (!active) return;
            const rows: DataStoreItem[] = [];
            snap.forEach((d) => rows.push({ ...(d.data() as Omit<DataStoreItem, 'id'>), id: d.id }));
            rows.sort((a, b) => new Date(b.updated_at || 0).getTime() - new Date(a.updated_at || 0).getTime());
            setStores(rows);
            setActiveId((prev) => (prev && rows.some((r) => r.id === prev) ? prev : rows[0]?.id || ''));
          },
          () => {}
        );
      } catch {}
    })();

    return () => {
      active = false;
      unsub?.();
    };
  }, [userId]);

  const activeStore = useMemo(
    () => stores.find((s) => s.id === activeId) ?? stores[0] ?? null,
    [stores, activeId]
  );

  const filteredRows = useMemo(() => {
    if (!activeStore) return [];
    const q = search.trim().toLowerCase();
    return activeStore.rows
      .map((row, idx) => ({ row, idx }))
      .filter(({ row }) => {
        if (!q) return true;
        return Object.values(row).some((v) => String(v || '').toLowerCase().includes(q));
      });
  }, [activeStore, search]);

  async function refreshStores() {
    const res = await fetch('/api/data-stores');
    if (res.ok) {
      const data = (await res.json()) as DataStoreItem[];
      setStores(data);
      if (!activeId && data[0]) setActiveId(data[0].id);
      showToast('Synced with Firestore');
    }
  }

  async function createStore(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) {
      setError('Data store name is required.');
      return;
    }
    const cols = newCols
      .split(',')
      .map((c) => c.trim().replace(/[^a-zA-Z0-9_]/g, '_'))
      .filter(Boolean);
    if (cols.length === 0) {
      setError('Enter at least one valid column name.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/data-stores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newName.trim(),
          description: newDesc.trim(),
          columns: cols,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as DataStoreItem & { error?: string };
      if (!res.ok) {
        setError(data.error || 'Failed to create data store.');
        return;
      }
      setStores((prev) => [data, ...prev]);
      setActiveId(data.id);
      setCreateOpen(false);
      setNewName('');
      setNewDesc('');
      setNewCols('key, value');
      showToast(`Created "${data.name}"`);
    } finally {
      setSaving(false);
    }
  }

  async function persistRows(store: DataStoreItem, nextRows: Record<string, string>[], msg: string) {
    setSaving(true);
    try {
      const res = await fetch('/api/data-stores', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: store.id, rows: nextRows }),
      });
      const data = (await res.json().catch(() => ({}))) as DataStoreItem & { error?: string };
      if (res.ok) {
        setStores((prev) => prev.map((s) => (s.id === store.id ? data : s)));
        showToast(msg);
      } else {
        showToast(data.error || 'Failed to update rows.');
      }
    } finally {
      setSaving(false);
    }
  }

  function openAddRow() {
    if (!activeStore) return;
    const blank: Record<string, string> = {};
    for (const c of activeStore.columns) blank[c] = '';
    setEditingRowIdx(null);
    setRowDraft(blank);
    setRowModalOpen(true);
  }

  function openEditRow(idx: number, row: Record<string, string>) {
    if (!activeStore) return;
    const copy: Record<string, string> = {};
    for (const c of activeStore.columns) copy[c] = row[c] ?? '';
    setEditingRowIdx(idx);
    setRowDraft(copy);
    setRowModalOpen(true);
  }

  async function saveRow(e: React.FormEvent) {
    e.preventDefault();
    if (!activeStore) return;
    const nextRows = [...activeStore.rows];
    if (editingRowIdx === null) {
      nextRows.unshift(rowDraft);
    } else {
      nextRows[editingRowIdx] = rowDraft;
    }
    setRowModalOpen(false);
    await persistRows(
      activeStore,
      nextRows,
      editingRowIdx === null ? 'Row added to Firestore!' : 'Row updated!'
    );
  }

  async function deleteRow(idx: number) {
    if (!activeStore) return;
    const nextRows = activeStore.rows.filter((_, i) => i !== idx);
    await persistRows(activeStore, nextRows, 'Row deleted');
  }

  async function confirmDeleteStore() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    const res = await fetch(`/api/data-stores?id=${encodeURIComponent(target.id)}`, { method: 'DELETE' });
    if (res.ok) {
      setStores((prev) => {
        const next = prev.filter((s) => s.id !== target.id);
        if (activeId === target.id) setActiveId(next[0]?.id || '');
        return next;
      });
      showToast(`Deleted "${target.name}"`);
    } else {
      showToast('Failed to delete data store.');
    }
  }

  function exportCsv() {
    if (!activeStore) return;
    const header = activeStore.columns.map((c) => JSON.stringify(c)).join(',');
    const body = activeStore.rows.map((r) =>
      activeStore.columns.map((c) => JSON.stringify(r[c] ?? '')).join(',')
    );
    const blob = new Blob([[header, ...body].join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeStore.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('CSV exported');
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <Database className="h-4 w-4 text-indigo-500" /> Data Stores ({stores.length})
          </h2>
          <p className="text-xs text-slate-500">
            Real-time Firestore tables · Zero dummy data.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void refreshStores()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold hover:border-indigo-500 dark:border-slate-700"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setCreateOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" /> Create Store
          </button>
        </div>
      </div>

      {toast && (
        <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-600 dark:text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5" /> {toast}
        </div>
      )}

      {stores.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-12 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900">
          <Database className="mx-auto mb-2 h-8 w-8 opacity-40" />
          Abhi koi real Data Store nahi hai. &quot;Create Store&quot; button se apna pehla store banayein.
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Store List Sidebar */}
          <div className="space-y-2 lg:col-span-3">
            {stores.map((s) => (
              <div
                key={s.id}
                onClick={() => setActiveId(s.id)}
                className={`cursor-pointer rounded-2xl border p-3.5 text-xs transition ${
                  activeStore?.id === s.id
                    ? 'border-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/20'
                    : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-bold">{s.name}</p>
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      {s.rows.length} rows · {s.columns.length} cols · {formatBytes(s.storage_used_bytes)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeleteTarget(s);
                    }}
                    className="rounded p-1 text-rose-500 hover:bg-rose-500/10"
                    title="Delete Store"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Active Store Table */}
          {activeStore && (
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 lg:col-span-9 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-bold">
                    <Table2 className="h-4 w-4 text-emerald-500" /> {activeStore.name}
                  </h3>
                  {activeStore.description && (
                    <p className="text-[11px] text-slate-500">{activeStore.description}</p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={exportCsv}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:border-indigo-500 dark:border-slate-700"
                  >
                    <Download className="h-3.5 w-3.5" /> CSV
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={openAddRow}
                    className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Row
                  </button>
                </div>
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search inside rows..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-100 dark:border-slate-800">
                <table className="w-full min-w-[540px] text-left text-xs">
                  <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
                    <tr>
                      {activeStore.columns.map((col) => (
                        <th key={col} className="px-3.5 py-2.5 font-mono">{col}</th>
                      ))}
                      <th className="px-3.5 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredRows.map(({ row, idx }) => (
                      <tr key={idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        {activeStore.columns.map((col) => (
                          <td key={col} className="max-w-[220px] truncate px-3.5 py-2.5 font-mono text-[11px]">
                            {row[col] || '—'}
                          </td>
                        ))}
                        <td className="px-3.5 py-2.5 text-right whitespace-nowrap space-x-1">
                          <button
                            type="button"
                            onClick={() => openEditRow(idx, row)}
                            className="rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-semibold hover:border-indigo-500 dark:border-slate-700"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteRow(idx)}
                            className="rounded-lg border border-slate-200 p-1 text-rose-500 dark:border-slate-700"
                            title="Delete Row"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {filteredRows.length === 0 && (
                      <tr>
                        <td colSpan={activeStore.columns.length + 1} className="px-4 py-10 text-center text-slate-400">
                          Is store me abhi koi row nahi hai. &quot;Add Row&quot; se data add karein.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create Store Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setCreateOpen(false);
          }}
        >
          <form
            onSubmit={(e) => void createStore(e)}
            className="w-full max-w-md space-y-3 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">Create Data Store</h3>
              <button type="button" onClick={() => setCreateOpen(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            {error && <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-500">{error}</p>}
            <input
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Store Name (e.g. Video Queue) *"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Description (optional)"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <div>
              <label className="mb-1 block text-[11px] font-semibold">Columns (comma separated) *</label>
              <input
                value={newCols}
                onChange={(e) => setNewCols(e.target.value)}
                placeholder="key, value, status"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setCreateOpen(false)} className="rounded-xl border px-3 py-1.5 text-xs dark:border-slate-700">
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Create Store
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add / Edit Row Modal */}
      {rowModalOpen && activeStore && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setRowModalOpen(false);
          }}
        >
          <form
            onSubmit={(e) => void saveRow(e)}
            className="w-full max-w-md space-y-3 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">{editingRowIdx === null ? 'Add Row' : 'Edit Row'}</h3>
              <button type="button" onClick={() => setRowModalOpen(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            <div className="max-h-[55vh] space-y-2.5 overflow-y-auto pr-1 text-xs">
              {activeStore.columns.map((col) => (
                <div key={col}>
                  <label className="mb-1 block font-mono text-[11px] font-semibold">{col}</label>
                  <input
                    value={rowDraft[col] ?? ''}
                    onChange={(e) => setRowDraft((prev) => ({ ...prev, [col]: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setRowModalOpen(false)} className="rounded-xl border px-3 py-1.5 text-xs dark:border-slate-700">
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save Row
              </button>
            </div>
          </form>
        </div>
      )}

      {deleteTarget && (
        <ConfirmModal
          title="Delete Data Store?"
          message={`Permanently delete "${deleteTarget.name}" and all ${deleteTarget.rows.length} rows from Firestore?`}
          confirmLabel="Delete Store"
          onConfirm={() => void confirmDeleteStore()}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
