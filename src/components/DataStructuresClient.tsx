'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Braces,
  CheckCircle2,
  Copy,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { ConfirmModal } from './ConfirmModal';
import { CustomSelect } from './CustomSelect';

export interface DataStructureField {
  key: string;
  type: 'text' | 'number' | 'boolean' | 'date' | 'url' | 'array' | 'object';
  required: boolean;
  description?: string;
}

export interface DataStructureItem {
  id: string;
  user_id: string;
  name: string;
  format: 'JSON' | 'XML' | 'CSV';
  fields: DataStructureField[];
  linked_scenarios: number;
  linked_stores: number;
  created_at: string;
  updated_at: string;
}

export function DataStructuresClient({
  userId,
  initialStructures,
}: {
  userId: string;
  initialStructures: DataStructureItem[];
}) {
  const [structures, setStructures] = useState<DataStructureItem[]>(initialStructures);
  const [search, setSearch] = useState('');
  const [formatFilter, setFormatFilter] = useState('all');
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Generate Modal
  const [genOpen, setGenOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [format, setFormat] = useState<'JSON' | 'XML' | 'CSV'>('JSON');
  const [sample, setSample] = useState('');

  // Delete Confirm
  const [deleteTarget, setDeleteTarget] = useState<DataStructureItem | null>(null);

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
        const q = query(collection(db, 'data_structures'), where('user_id', '==', userId));
        unsub = onSnapshot(
          q,
          (snap) => {
            if (!active) return;
            const rows: DataStructureItem[] = [];
            snap.forEach((d) => rows.push({ ...(d.data() as Omit<DataStructureItem, 'id'>), id: d.id }));
            rows.sort((a, b) => new Date(b.updated_at || 0).getTime() - new Date(a.updated_at || 0).getTime());
            setStructures(rows);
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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return structures.filter((ds) => {
      if (formatFilter !== 'all' && ds.format !== formatFilter) return false;
      if (!q) return true;
      return (
        ds.name.toLowerCase().includes(q) ||
        ds.fields.some((f) => f.key.toLowerCase().includes(q))
      );
    });
  }, [structures, search, formatFilter]);

  function openGenerate() {
    setEditingId(null);
    setName('');
    setFormat('JSON');
    setSample('');
    setError(null);
    setGenOpen(true);
  }

  function openEdit(ds: DataStructureItem) {
    setEditingId(ds.id);
    setName(ds.name);
    setFormat(ds.format);
    if (ds.format === 'JSON') {
      const obj: Record<string, unknown> = {};
      for (const f of ds.fields) {
        obj[f.key] =
          f.type === 'number' ? 0 : f.type === 'boolean' ? true : f.type === 'array' ? [] : f.type === 'object' ? {} : '';
      }
      setSample(JSON.stringify(obj, null, 2));
    } else {
      setSample(ds.fields.map((f) => f.key).join(', '));
    }
    setError(null);
    setGenOpen(true);
  }

  async function saveFromSample(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError('Schema name is required.');
      return;
    }
    if (!sample.trim()) {
      setError('Paste a sample JSON, XML, or CSV header.');
      return;
    }

    let fields: DataStructureField[] = [];
    if (format === 'JSON') {
      try {
        const parsed = JSON.parse(sample) as Record<string, unknown>;
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          setError('Provide a JSON object (e.g. {"order_id": "1", "total": 100}).');
          return;
        }
        fields = Object.entries(parsed).map(([k, v]) => ({
          key: k,
          type: Array.isArray(v)
            ? 'array'
            : typeof v === 'number'
              ? 'number'
              : typeof v === 'boolean'
                ? 'boolean'
                : typeof v === 'object' && v
                  ? 'object'
                  : typeof v === 'string' && /^https?:\/\//i.test(v)
                    ? 'url'
                    : 'text',
          required: true,
        }));
      } catch {
        setError('Invalid JSON syntax.');
        return;
      }
    } else {
      fields = Array.from(
        new Set(
          sample
            .split(/[\n,<>]+/)
            .map((s) => s.trim())
            .filter((s) => /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(s))
        )
      )
        .slice(0, 50)
        .map((k) => ({ key: k, type: 'text', required: false }));
    }

    if (fields.length === 0) {
      setError('Could not detect any valid fields from the sample.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/data-structures', {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          name: name.trim(),
          format,
          fields,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as DataStructureItem & { error?: string };
      if (!res.ok) {
        setError(data.error || 'Failed to save data structure.');
        return;
      }

      setStructures((prev) =>
        editingId ? prev.map((x) => (x.id === editingId ? data : x)) : [data, ...prev]
      );
      setGenOpen(false);
      showToast(editingId ? 'Schema updated!' : `Generated with ${fields.length} fields!`);
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    const res = await fetch(`/api/data-structures?id=${encodeURIComponent(target.id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      setStructures((prev) => prev.filter((x) => x.id !== target.id));
      showToast(`Deleted "${target.name}"`);
    } else {
      showToast('Failed to delete data structure.');
    }
  }

  async function refreshList() {
    const res = await fetch('/api/data-structures');
    if (res.ok) {
      setStructures(await res.json());
      showToast('Synced with Firestore');
    }
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <Braces className="h-4 w-4 text-indigo-500" /> Data Structures ({structures.length})
          </h2>
          <p className="text-xs text-slate-500">
            Real-time Firestore JSON/XML/CSV schemas · Zero dummy data.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void refreshList()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold hover:border-indigo-500 dark:border-slate-700"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
          <button
            type="button"
            onClick={openGenerate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Wand2 className="h-3.5 w-3.5" /> Generate from Sample
          </button>
        </div>
      </div>

      {toast && (
        <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-600 dark:text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5" /> {toast}
        </div>
      )}

      {/* Search & Filter */}
      <div className="grid gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative sm:col-span-9">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search schema name or field key..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <div className="sm:col-span-3">
          <CustomSelect
            compact
            value={formatFilter}
            onChange={setFormatFilter}
            options={[
              { value: 'all', label: 'All Formats' },
              { value: 'JSON', label: 'JSON' },
              { value: 'XML', label: 'XML' },
              { value: 'CSV', label: 'CSV' },
            ]}
          />
        </div>
      </div>

      {/* Cards Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-12 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900">
          <Braces className="mx-auto mb-2 h-8 w-8 opacity-40" />
          Abhi koi real Data Structure save nahi hai. &quot;Generate from Sample&quot; se naya schema banayein.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((ds) => (
            <div
              key={ds.id}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-500">
                    <Braces className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold">{ds.name}</h3>
                    <p className="text-[11px] text-slate-400">
                      {ds.fields.length} fields · {ds.linked_scenarios || 0} scenarios · {ds.linked_stores || 0} stores
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold dark:bg-slate-800">
                    {ds.format}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(JSON.stringify(ds.fields, null, 2));
                      showToast('Schema JSON copied!');
                    }}
                    className="rounded-lg border border-slate-200 p-1.5 dark:border-slate-700"
                    title="Copy Schema JSON"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(ds)}
                    className="rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-semibold hover:border-indigo-500 dark:border-slate-700"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(ds)}
                    className="rounded-lg border border-slate-200 p-1.5 text-rose-500 dark:border-slate-700"
                    title="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {ds.fields.map((f) => (
                  <span
                    key={f.key}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[10px] dark:border-slate-700 dark:bg-slate-950"
                  >
                    {f.key}: <b className="text-indigo-500">{f.type}</b>
                    {f.required && <span className="text-rose-500">*</span>}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Generate / Edit Modal */}
      {genOpen && (
        <div
          className="fixed inset-0 z-[105] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setGenOpen(false);
          }}
        >
          <form
            onSubmit={(e) => void saveFromSample(e)}
            className="w-full max-w-lg space-y-3 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">
                {editingId ? 'Edit Data Structure' : 'Generate Schema from Sample'}
              </h3>
              <button type="button" onClick={() => setGenOpen(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            {error && (
              <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-500">{error}</p>
            )}
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Schema Name (e.g. Webhook Order Payload) *"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <CustomSelect
              compact
              value={format}
              onChange={(v) => setFormat(v as 'JSON' | 'XML' | 'CSV')}
              options={['JSON', 'XML', 'CSV']}
            />
            <textarea
              rows={7}
              value={sample}
              onChange={(e) => setSample(e.target.value)}
              placeholder={
                format === 'JSON'
                  ? '{\n  "order_id": "123",\n  "amount": 499\n}'
                  : 'order_id, customer_email, amount'
              }
              className="w-full rounded-xl bg-slate-950 p-3 font-mono text-[11px] text-emerald-300"
            />
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setGenOpen(false)}
                className="rounded-xl border px-3 py-1.5 text-xs dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                {editingId ? 'Update Schema' : 'Generate & Save'}
              </button>
            </div>
          </form>
        </div>
      )}

      {deleteTarget && (
        <ConfirmModal
          title="Delete Data Structure?"
          message={`Permanently remove "${deleteTarget.name}" from Firestore?`}
          confirmLabel="Delete"
          onConfirm={() => void confirmDelete()}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
