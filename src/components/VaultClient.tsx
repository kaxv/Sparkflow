'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmModal } from './ConfirmModal';
import { CustomSelect } from './CustomSelect';

export interface VaultKeyItem {
  id: string;
  user_id: string;
  name: string;
  type: 'API Key' | 'Client Secret' | 'SSH/SSL Cert' | 'Env Variable';
  value: string;
  usage_count: number;
  expiry_date: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

const KEY_TYPES: VaultKeyItem['type'][] = [
  'API Key',
  'Client Secret',
  'SSH/SSL Cert',
  'Env Variable',
];

export function VaultClient({
  userId,
  initialKeys,
}: {
  userId: string;
  initialKeys: VaultKeyItem[];
}) {
  const [vaultKeys, setVaultKeys] = useState<VaultKeyItem[]>(initialKeys);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [revealIds, setRevealIds] = useState<Set<string>>(new Set());
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<VaultKeyItem | null>(null);

  // Add / Edit form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<VaultKeyItem['type']>('API Key');
  const [value, setValue] = useState('');
  const [expiryDate, setExpiryDate] = useState('');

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
        const q = query(collection(db, 'vault_keys'), where('user_id', '==', userId));
        unsub = onSnapshot(
          q,
          (snap) => {
            if (!active) return;
            const rows: VaultKeyItem[] = [];
            snap.forEach((d) => rows.push({ ...(d.data() as Omit<VaultKeyItem, 'id'>), id: d.id }));
            rows.sort((a, b) => new Date(b.updated_at || 0).getTime() - new Date(a.updated_at || 0).getTime());
            setVaultKeys(rows);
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
    return vaultKeys.filter((k) => {
      if (typeFilter !== 'all' && k.type !== typeFilter) return false;
      if (!q) return true;
      return k.name.toLowerCase().includes(q) || k.type.toLowerCase().includes(q);
    });
  }, [vaultKeys, search, typeFilter]);

  function openCreate() {
    setEditingId(null);
    setName('');
    setType('API Key');
    setValue('');
    setExpiryDate('');
    setError(null);
    setModalOpen(true);
  }

  function openEdit(k: VaultKeyItem) {
    setEditingId(k.id);
    setName(k.name);
    setType(k.type);
    setValue(k.value);
    setExpiryDate(k.expiry_date === 'Never' ? '' : k.expiry_date);
    setError(null);
    setModalOpen(true);
  }

  async function saveKey(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !value.trim()) {
      setError('Key name and secret value are required.');
      return;
    }
    setSaving(true);
    setError(null);

    try {
      const res = await fetch('/api/vault', {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          name: name.trim(),
          type,
          value: value.trim(),
          expiry_date: expiryDate || 'Never',
        }),
      });
      const data = (await res.json().catch(() => ({}))) as VaultKeyItem & { error?: string };
      if (!res.ok) {
        setError(data.error || 'Failed to save key.');
        return;
      }

      setVaultKeys((prev) =>
        editingId ? prev.map((x) => (x.id === editingId ? data : x)) : [data, ...prev]
      );
      setModalOpen(false);
      showToast(editingId ? 'Key updated!' : 'Key stored in real-time DB!');
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    const res = await fetch(`/api/vault?id=${encodeURIComponent(target.id)}`, { method: 'DELETE' });
    if (res.ok) {
      setVaultKeys((prev) => prev.filter((x) => x.id !== target.id));
      showToast(`Deleted "${target.name}"`);
    } else {
      showToast('Failed to delete key.');
    }
  }

  async function refreshList() {
    const res = await fetch('/api/vault');
    if (res.ok) {
      setVaultKeys(await res.json());
      showToast('Synced with Firestore');
    }
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <KeyRound className="h-4 w-4 text-indigo-500" /> Keys &amp; Secrets Vault ({vaultKeys.length})
          </h2>
          <p className="text-xs text-slate-500">
            Real-time Firestore vault · Zero dummy data.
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
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" /> Add Key
          </button>
        </div>
      </div>

      {toast && (
        <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-600 dark:text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5" /> {toast}
        </div>
      )}

      {/* Search & Type Filter */}
      <div className="grid gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative sm:col-span-9">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search key name or type..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <div className="sm:col-span-3">
          <CustomSelect
            compact
            value={typeFilter}
            onChange={setTypeFilter}
            options={[{ value: 'all', label: 'All Types' }, ...KEY_TYPES.map((t) => ({ value: t, label: t }))]}
          />
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full min-w-[740px] text-left text-xs">
          <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
            <tr>
              <th className="px-4 py-3">Key Name</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Value</th>
              <th className="px-4 py-3">Usage</th>
              <th className="px-4 py-3">Expiry</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((k) => {
              const revealed = revealIds.has(k.id);
              const masked =
                k.value.length > 8
                  ? `${k.value.slice(0, 4)}••••••••${k.value.slice(-4)}`
                  : '••••••••';
              return (
                <tr key={k.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-mono font-bold">{k.name}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[10px] font-semibold dark:bg-slate-800">
                      {k.type}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                    {revealed ? k.value : masked}
                  </td>
                  <td className="px-4 py-3 text-slate-500">{k.usage_count || 0} scenarios</td>
                  <td className="px-4 py-3 text-slate-500">{k.expiry_date || 'Never'}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                    <button
                      type="button"
                      onClick={() =>
                        setRevealIds((p) => {
                          const n = new Set(p);
                          if (n.has(k.id)) n.delete(k.id);
                          else n.add(k.id);
                          return n;
                        })
                      }
                      className="rounded-lg border border-slate-200 p-1.5 dark:border-slate-700"
                      title={revealed ? 'Hide' : 'Reveal'}
                    >
                      {revealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(k.value);
                        showToast('Copied to clipboard');
                      }}
                      className="rounded-lg border border-slate-200 p-1.5 dark:border-slate-700"
                      title="Copy"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(k)}
                      className="rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-semibold hover:border-indigo-500 dark:border-slate-700"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(k)}
                      className="rounded-lg border border-slate-200 p-1.5 text-rose-500 dark:border-slate-700"
                      title="Delete"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                  <KeyRound className="mx-auto mb-2 h-8 w-8 opacity-40" />
                  Vault empty hai. &quot;Add Key&quot; se apni pehli real key add karein.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-[105] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <form
            onSubmit={(e) => void saveKey(e)}
            className="w-full max-w-md space-y-3 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">{editingId ? 'Edit Key / Secret' : 'Add Key / Secret'}</h3>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            {error && <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-500">{error}</p>}
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="KEY_NAME *"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <CustomSelect compact value={type} onChange={(v) => setType(v as VaultKeyItem['type'])} options={KEY_TYPES} />
            <textarea
              rows={3}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="Secret value *"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border px-3 py-1.5 text-xs dark:border-slate-700">
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {editingId ? 'Update Key' : 'Store Key'}
              </button>
            </div>
          </form>
        </div>
      )}

      {deleteTarget && (
        <ConfirmModal
          title="Delete Secret Key?"
          message={`Remove "${deleteTarget.name}" permanently from Firestore?`}
          confirmLabel="Delete"
          onConfirm={() => void confirmDelete()}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
