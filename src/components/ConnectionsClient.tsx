'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  Plug,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { CustomSelect } from './CustomSelect';

export interface ConnectionRow {
  id: string;
  user_id: string;
  name: string;
  app_key: string;
  app_name: string;
  auth_method: 'OAuth2' | 'API Key' | 'Basic' | 'Bearer Token';
  secret: string;
  status: 'Verified' | 'Expiring Soon' | 'Expired' | 'Error';
  shared_with_team: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
}

const APP_PRESETS = [
  'Telegram',
  'Facebook Pages',
  'Instagram Business',
  'YouTube Data API',
  'Google Sheets',
  'Google Drive',
  'OpenAI',
  'Google Gemini',
  'Slack',
  'Notion',
  'Custom API',
];

export function ConnectionsClient({
  userId,
  initialConnections,
}: {
  userId: string;
  initialConnections: ConnectionRow[];
}) {
  const [connections, setConnections] = useState<ConnectionRow[]>(initialConnections);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [revealIds, setRevealIds] = useState<Set<string>>(new Set());
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Add / Edit form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [appName, setAppName] = useState('Telegram');
  const [authMethod, setAuthMethod] = useState<ConnectionRow['auth_method']>('API Key');
  const [secret, setSecret] = useState('');
  const [sharedWithTeam, setSharedWithTeam] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  // Real-time Firestore listener (zero page refresh needed)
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
        const q = query(collection(db, 'connections'), where('user_id', '==', userId));
        unsub = onSnapshot(
          q,
          (snap) => {
            if (!active) return;
            const rows: ConnectionRow[] = [];
            snap.forEach((d) => rows.push({ ...(d.data() as Omit<ConnectionRow, 'id'>), id: d.id }));
            rows.sort((a, b) => new Date(b.updated_at || 0).getTime() - new Date(a.updated_at || 0).getTime());
            setConnections(rows);
          },
          () => {
            // Fallback silently if client Firestore rules block read
          }
        );
      } catch {
        // Ignore if Firebase client SDK not ready
      }
    })();

    return () => {
      active = false;
      unsub?.();
    };
  }, [userId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return connections.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.app_name.toLowerCase().includes(q) ||
        c.auth_method.toLowerCase().includes(q)
      );
    });
  }, [connections, search, statusFilter]);

  function openCreate() {
    setEditingId(null);
    setName('');
    setAppName('Telegram');
    setAuthMethod('API Key');
    setSecret('');
    setSharedWithTeam(false);
    setError(null);
    setModalOpen(true);
  }

  function openEdit(row: ConnectionRow) {
    setEditingId(row.id);
    setName(row.name);
    setAppName(row.app_name);
    setAuthMethod(row.auth_method);
    setSecret(row.secret);
    setSharedWithTeam(Boolean(row.shared_with_team));
    setError(null);
    setModalOpen(true);
  }

  async function saveConnection(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !secret.trim()) {
      setError('Connection name and API key/token are required.');
      return;
    }
    setSaving(true);
    setError(null);

    try {
      const res = await fetch('/api/connections', {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          name: name.trim(),
          app_name: appName,
          auth_method: authMethod,
          secret: secret.trim(),
          shared_with_team: sharedWithTeam,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as ConnectionRow & { error?: string };
      if (!res.ok) {
        setError(data.error || 'Failed to save connection.');
        return;
      }

      setConnections((prev) =>
        editingId
          ? prev.map((x) => (x.id === editingId ? data : x))
          : [data, ...prev]
      );
      setModalOpen(false);
      showToast(editingId ? 'Connection updated!' : 'Connection saved in real-time DB!');
    } finally {
      setSaving(false);
    }
  }

  async function removeConnection(row: ConnectionRow) {
    const res = await fetch(`/api/connections?id=${encodeURIComponent(row.id)}`, { method: 'DELETE' });
    if (res.ok) {
      setConnections((prev) => prev.filter((x) => x.id !== row.id));
      showToast(`Deleted "${row.name}"`);
    } else {
      showToast('Failed to delete connection.');
    }
  }

  async function refreshList() {
    const res = await fetch('/api/connections');
    if (res.ok) {
      setConnections(await res.json());
      showToast('Synced with Firestore');
    }
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <Plug className="h-4 w-4 text-emerald-500" /> Connections ({connections.length})
          </h2>
          <p className="text-xs text-slate-500">
            100% real-time Firestore database · Tokens stored directly (not encrypted).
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
            <Plus className="h-3.5 w-3.5" /> Add Connection
          </button>
        </div>
      </div>

      {toast && (
        <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-600 dark:text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5" /> {toast}
        </div>
      )}

      {/* Search & Status Filter */}
      <div className="grid gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative sm:col-span-9">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by connection name, app, or auth method..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <div className="sm:col-span-3">
          <CustomSelect
            compact
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'all', label: 'All Status' },
              { value: 'Verified', label: 'Verified' },
              { value: 'Expiring Soon', label: 'Expiring Soon' },
              { value: 'Expired', label: 'Expired' },
              { value: 'Error', label: 'Error' },
            ]}
          />
        </div>
      </div>

      {/* Real-time Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full min-w-[760px] text-left text-xs">
          <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">App</th>
              <th className="px-4 py-3">Auth</th>
              <th className="px-4 py-3">Token / Key (Plain)</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Updated</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((c) => {
              const revealed = revealIds.has(c.id);
              const masked =
                c.secret.length > 8
                  ? `${c.secret.slice(0, 4)}••••••••${c.secret.slice(-4)}`
                  : '••••••••';
              return (
                <tr key={c.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-bold">
                    {c.name}
                    {c.shared_with_team && (
                      <span className="ml-2 rounded bg-indigo-500/10 px-1.5 py-0.5 text-[9px] font-bold text-indigo-500">
                        Team
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">{c.app_name}</td>
                  <td className="px-4 py-3">
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold dark:bg-slate-800">
                      {c.auth_method}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                    {revealed ? c.secret : masked}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        c.status === 'Verified'
                          ? 'bg-emerald-500/15 text-emerald-600'
                          : c.status === 'Expiring Soon'
                            ? 'bg-amber-500/15 text-amber-600'
                            : 'bg-rose-500/15 text-rose-500'
                      }`}
                    >
                      {c.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-[11px] text-slate-400">
                    {c.updated_at ? new Date(c.updated_at).toLocaleString('en-IN') : '—'}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                    <button
                      type="button"
                      onClick={() =>
                        setRevealIds((prev) => {
                          const next = new Set(prev);
                          if (next.has(c.id)) next.delete(c.id);
                          else next.add(c.id);
                          return next;
                        })
                      }
                      className="rounded-lg border border-slate-200 p-1.5 dark:border-slate-700"
                      title={revealed ? 'Hide' : 'Show'}
                    >
                      {revealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(c.secret);
                        showToast('Token copied!');
                      }}
                      className="rounded-lg border border-slate-200 p-1.5 dark:border-slate-700"
                      title="Copy Token"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(c)}
                      className="rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-semibold hover:border-indigo-500 dark:border-slate-700"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeConnection(c)}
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
                <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                  <Plug className="mx-auto mb-2 h-8 w-8 opacity-40" />
                  Abhi koi real connection add nahi hai. &quot;Add Connection&quot; se naya jodein.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <form
            onSubmit={(e) => void saveConnection(e)}
            className="w-full max-w-md space-y-3 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">
                {editingId ? 'Edit Connection' : 'Add New Connection'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>

            {error && (
              <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-500">{error}</p>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold">Connection Name *</label>
                <input
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Main Telegram Bot"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block font-semibold">App</label>
                  <CustomSelect
                    compact
                    value={appName}
                    onChange={setAppName}
                    options={APP_PRESETS}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Auth Method</label>
                  <CustomSelect
                    compact
                    value={authMethod}
                    onChange={(v) => setAuthMethod(v as ConnectionRow['auth_method'])}
                    options={['API Key', 'Bearer Token', 'OAuth2', 'Basic']}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold">Token / API Key (Stored Unencrypted) *</label>
                <textarea
                  rows={3}
                  value={secret}
                  onChange={(e) => setSecret(e.target.value)}
                  placeholder="Paste API key, Bot token, or Access token..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={sharedWithTeam}
                  onChange={(e) => setSharedWithTeam(e.target.checked)}
                />
                Share with workspace team members
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border px-3.5 py-2 text-xs dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {editingId ? 'Update Connection' : 'Save Connection'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
