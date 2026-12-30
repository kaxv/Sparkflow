'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Smartphone,
  Trash2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { ConfirmModal } from './ConfirmModal';
import { CustomSelect } from './CustomSelect';

export interface DeviceItem {
  id: string;
  user_id: string;
  name: string;
  platform: 'Android' | 'Windows' | 'Linux' | 'macOS';
  status: 'Online' | 'Offline';
  pairing_token: string;
  assigned_scenarios: string[];
  last_heartbeat_at: string | null;
  created_at: string;
  updated_at: string;
}

const PLATFORMS: DeviceItem['platform'][] = ['Android', 'Windows', 'Linux', 'macOS'];

export function DevicesClient({
  userId,
  initialDevices,
}: {
  userId: string;
  initialDevices: DeviceItem[];
}) {
  const [devices, setDevices] = useState<DeviceItem[]>(initialDevices);
  const [search, setSearch] = useState('');
  const [platformFilter, setPlatformFilter] = useState('all');
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Register Modal
  const [addOpen, setAddOpen] = useState(false);
  const [devName, setDevName] = useState('');
  const [platform, setPlatform] = useState<DeviceItem['platform']>('Android');
  const [scenarioLabel, setScenarioLabel] = useState('');
  const [generatedToken, setGeneratedToken] = useState<string | null>(null);

  // Delete Confirm
  const [deleteTarget, setDeleteTarget] = useState<DeviceItem | null>(null);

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
        const q = query(collection(db, 'devices'), where('user_id', '==', userId));
        unsub = onSnapshot(
          q,
          (snap) => {
            if (!active) return;
            const rows: DeviceItem[] = [];
            snap.forEach((d) => rows.push({ ...(d.data() as Omit<DeviceItem, 'id'>), id: d.id }));
            rows.sort((a, b) => new Date(b.updated_at || 0).getTime() - new Date(a.updated_at || 0).getTime());
            setDevices(rows);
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
    return devices.filter((d) => {
      if (platformFilter !== 'all' && d.platform !== platformFilter) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.platform.toLowerCase().includes(q) ||
        d.assigned_scenarios.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [devices, search, platformFilter]);

  async function refreshList() {
    const res = await fetch('/api/devices');
    if (res.ok) {
      setDevices(await res.json());
      showToast('Synced with Firestore');
    }
  }

  async function addDevice(e: React.FormEvent) {
    e.preventDefault();
    if (!devName.trim()) {
      setError('Device name is required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/devices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: devName.trim(),
          platform,
          assigned_scenarios: scenarioLabel.trim()
            ? scenarioLabel.split(',').map((s) => s.trim()).filter(Boolean)
            : [],
        }),
      });
      const data = (await res.json().catch(() => ({}))) as DeviceItem & { error?: string };
      if (!res.ok) {
        setError(data.error || 'Failed to register device.');
        return;
      }
      setDevices((prev) => [data, ...prev]);
      setGeneratedToken(data.pairing_token);
      setDevName('');
      setScenarioLabel('');
      showToast('Device registered in real-time DB!');
    } finally {
      setSaving(false);
    }
  }

  async function pingDevice(d: DeviceItem) {
    const res = await fetch('/api/devices', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: d.id, action: 'ping' }),
    });
    if (res.ok) {
      const updated = (await res.json()) as DeviceItem;
      setDevices((prev) => prev.map((x) => (x.id === d.id ? updated : x)));
      showToast(`Heartbeat verified for "${d.name}"`);
    }
  }

  async function rotateToken(d: DeviceItem) {
    const res = await fetch('/api/devices', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: d.id, action: 'rotate_token' }),
    });
    if (res.ok) {
      const updated = (await res.json()) as DeviceItem;
      setDevices((prev) => prev.map((x) => (x.id === d.id ? updated : x)));
      navigator.clipboard.writeText(updated.pairing_token).catch(() => {});
      showToast('New pairing token copied!');
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    const res = await fetch(`/api/devices?id=${encodeURIComponent(target.id)}`, { method: 'DELETE' });
    if (res.ok) {
      setDevices((prev) => prev.filter((x) => x.id !== target.id));
      showToast(`Removed "${target.name}"`);
    } else {
      showToast('Failed to remove device.');
    }
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <Smartphone className="h-4 w-4 text-indigo-500" /> Devices &amp; Local Agents ({devices.length})
          </h2>
          <p className="text-xs text-slate-500">
            Real-time Firestore pairing &amp; heartbeat tracking · Zero dummy data.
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
            onClick={() => {
              setGeneratedToken(null);
              setError(null);
              setAddOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" /> Register Device
          </button>
        </div>
      </div>

      {toast && (
        <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-600 dark:text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5" /> {toast}
        </div>
      )}

      {/* Search & Platform Filter */}
      <div className="grid gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative sm:col-span-9">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search device name, platform, or assigned scenario..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <div className="sm:col-span-3">
          <CustomSelect
            compact
            value={platformFilter}
            onChange={setPlatformFilter}
            options={[{ value: 'all', label: 'All Platforms' }, ...PLATFORMS.map((p) => ({ value: p, label: p }))]}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-12 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900">
          <Smartphone className="mx-auto mb-2 h-8 w-8 opacity-40" />
          Abhi koi real device register nahi hai. &quot;Register Device&quot; se naya agent jodein.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((d) => (
            <div
              key={d.id}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-2xl ${
                      d.status === 'Online'
                        ? 'bg-emerald-500/15 text-emerald-500'
                        : 'bg-slate-200 text-slate-500 dark:bg-slate-800'
                    }`}
                  >
                    <Smartphone className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold">{d.name}</h3>
                    <p className="text-[11px] text-slate-400">{d.platform} Agent</p>
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                    d.status === 'Online'
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : 'bg-slate-500/15 text-slate-500'
                  }`}
                >
                  {d.status === 'Online' ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                  {d.status}
                </span>
              </div>

              <div className="rounded-xl border border-slate-100 bg-slate-50 p-2.5 text-[11px] dark:border-slate-800 dark:bg-slate-950">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Pairing Token</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(d.pairing_token);
                      showToast('Pairing token copied!');
                    }}
                    className="inline-flex items-center gap-1 font-mono font-semibold text-indigo-600 hover:underline dark:text-indigo-300"
                    title="Copy token"
                  >
                    <span className="max-w-[140px] truncate">{d.pairing_token}</span>
                    <Copy className="h-3 w-3 shrink-0" />
                  </button>
                </div>
                <div className="mt-1 flex items-center justify-between">
                  <span className="text-slate-400">Last Heartbeat</span>
                  <span>
                    {d.last_heartbeat_at
                      ? new Date(d.last_heartbeat_at).toLocaleString('en-IN')
                      : 'Awaiting pairing'}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-1">
                {d.assigned_scenarios.length === 0 ? (
                  <span className="text-[10px] text-slate-400">No assigned scenarios</span>
                ) : (
                  d.assigned_scenarios.map((sc) => (
                    <span
                      key={sc}
                      className="rounded-md bg-indigo-500/10 px-2 py-0.5 text-[10px] font-medium text-indigo-600 dark:text-indigo-300"
                    >
                      {sc}
                    </span>
                  ))
                )}
              </div>

              <div className="flex items-center gap-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => void pingDevice(d)}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-slate-200 py-1.5 text-[11px] font-semibold hover:border-emerald-500 dark:border-slate-700"
                >
                  <RefreshCw className="h-3 w-3" /> Ping
                </button>
                <button
                  type="button"
                  onClick={() => void rotateToken(d)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold hover:border-indigo-500 dark:border-slate-700"
                  title="Rotate pairing token"
                >
                  <KeyRound className="h-3 w-3" /> Token
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(d)}
                  className="rounded-xl border border-slate-200 p-1.5 text-rose-500 hover:bg-rose-50 dark:border-slate-700"
                  title="Delete"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Register Modal */}
      {addOpen && (
        <div
          className="fixed inset-0 z-[105] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setAddOpen(false);
          }}
        >
          <div className="w-full max-w-md space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">Register Device / Agent</h3>
              <button type="button" onClick={() => setAddOpen(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            {generatedToken ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-500">Copy this pairing token into your agent runner:</p>
                <div className="flex gap-2">
                  <input
                    readOnly
                    value={generatedToken}
                    className="flex-1 rounded-xl border border-emerald-500/40 bg-emerald-500/5 px-3 py-2 font-mono text-xs dark:bg-slate-950"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(generatedToken);
                      showToast('Token copied!');
                    }}
                    className="rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="w-full rounded-xl bg-indigo-600 py-2 text-xs font-semibold text-white"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={(e) => void addDevice(e)} className="space-y-3">
                {error && <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-500">{error}</p>}
                <input
                  autoFocus
                  value={devName}
                  onChange={(e) => setDevName(e.target.value)}
                  placeholder="Device name (e.g. Android MacroDroid) *"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <CustomSelect
                  compact
                  value={platform}
                  onChange={(v) => setPlatform(v as DeviceItem['platform'])}
                  options={PLATFORMS}
                />
                <input
                  value={scenarioLabel}
                  onChange={(e) => setScenarioLabel(e.target.value)}
                  placeholder="Assigned scenarios (comma separated, optional)"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setAddOpen(false)}
                    className="rounded-xl border px-3 py-1.5 text-xs dark:border-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                  >
                    {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Register &amp; Generate Token
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {deleteTarget && (
        <ConfirmModal
          title="Remove Device?"
          message={`Unpair "${deleteTarget.name}" permanently from Firestore?`}
          confirmLabel="Remove"
          onConfirm={() => void confirmDelete()}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
