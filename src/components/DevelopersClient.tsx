'use client';

import { useEffect, useState } from 'react';
import {
  Activity,
  Ban,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmModal } from './ConfirmModal';
import { CustomMultiSelect } from './CustomSelect';

export interface ApiTokenItem {
  id: string;
  user_id: string;
  label: string;
  token: string;
  scopes: string[];
  expiry: string;
  last_used_at: string | null;
  status: 'Active' | 'Revoked';
  created_at: string;
  updated_at: string;
}

export interface DeveloperMetrics {
  runsLastMin: number;
  totalLogsSampled: number;
  activeScenarios: number;
  totalScenarios: number;
}

const SCOPE_OPTIONS = [
  { value: 'scenarios:read', label: 'scenarios:read' },
  { value: 'scenarios:write', label: 'scenarios:write' },
  { value: 'scenarios:run', label: 'scenarios:run' },
  { value: 'webhooks:read', label: 'webhooks:read' },
  { value: 'webhooks:manage', label: 'webhooks:manage' },
  { value: 'logs:read', label: 'logs:read' },
];

export function DevelopersClient({
  userId,
  initialTokens,
  initialWebhookUrl,
  initialMetrics,
}: {
  userId: string;
  initialTokens: ApiTokenItem[];
  initialWebhookUrl: string;
  initialMetrics: DeveloperMetrics;
}) {
  const [tokens, setTokens] = useState<ApiTokenItem[]>(initialTokens);
  const [metrics, setMetrics] = useState<DeveloperMetrics>(initialMetrics);
  const [webhookUrl, setWebhookUrl] = useState(initialWebhookUrl);
  const [revealIds, setRevealIds] = useState<Set<string>>(new Set());

  const [createOpen, setCreateOpen] = useState(false);
  const [label, setLabel] = useState('');
  const [scopes, setScopes] = useState<string[]>(['scenarios:read', 'scenarios:run']);
  const [expiry, setExpiry] = useState('');
  const [justCreated, setJustCreated] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ApiTokenItem | null>(null);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const showToast = (kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text });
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
        const q = query(collection(db, 'api_tokens'), where('user_id', '==', userId));
        unsub = onSnapshot(
          q,
          (snap) => {
            if (!active) return;
            const rows: ApiTokenItem[] = [];
            snap.forEach((d) =>
              rows.push({ ...(d.data() as Omit<ApiTokenItem, 'id'>), id: d.id })
            );
            rows.sort(
              (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
            );
            setTokens(rows);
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

  async function refreshAll() {
    const res = await fetch('/api/developers');
    if (res.ok) {
      const data = (await res.json()) as {
        tokens: ApiTokenItem[];
        webhookNotifyUrl: string;
        metrics: DeveloperMetrics;
      };
      setTokens(data.tokens);
      setWebhookUrl(data.webhookNotifyUrl);
      setMetrics(data.metrics);
      showToast('ok', 'Synced with Firestore');
    }
  }

  async function createToken(e: React.FormEvent) {
    e.preventDefault();
    if (!label.trim() || scopes.length === 0) {
      showToast('err', 'Label and at least 1 scope are required.');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/developers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          label: label.trim(),
          scopes,
          expiry: expiry || 'Never',
        }),
      });
      const data = (await res.json().catch(() => ({}))) as ApiTokenItem & { error?: string };
      if (!res.ok) {
        showToast('err', data.error || 'Failed to create token');
        return;
      }
      setTokens((prev) => [data, ...prev]);
      setJustCreated(data.token);
      setLabel('');
      showToast('ok', 'API token saved in Firestore!');
    } finally {
      setSaving(false);
    }
  }

  async function revokeToken(t: ApiTokenItem) {
    const res = await fetch('/api/developers', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'revoke', id: t.id }),
    });
    if (res.ok) {
      setTokens((prev) => prev.map((x) => (x.id === t.id ? { ...x, status: 'Revoked' } : x)));
      showToast('ok', `Revoked "${t.label}"`);
    }
  }

  async function deleteToken() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    const res = await fetch(`/api/developers?id=${encodeURIComponent(target.id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      setTokens((prev) => prev.filter((x) => x.id !== target.id));
      showToast('ok', `Deleted "${target.label}"`);
    }
  }

  async function saveWebhookUrl() {
    setSaving(true);
    try {
      const res = await fetch('/api/developers', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'webhook_url', webhookNotifyUrl: webhookUrl }),
      });
      if (res.ok) showToast('ok', 'Notification endpoint saved!');
      else showToast('err', 'Failed to save endpoint');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      {/* Real Metrics (zero dummy values) */}
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          {
            label: 'Executions (last 1m)',
            val: `${metrics.runsLastMin}`,
            sub: 'Live from execution_logs',
            cls: 'bg-emerald-500',
            pct: Math.min(100, metrics.runsLastMin * 5),
          },
          {
            label: 'Active Scenarios',
            val: `${metrics.activeScenarios} / ${metrics.totalScenarios}`,
            sub: 'Live from workflows',
            cls: 'bg-indigo-500',
            pct:
              metrics.totalScenarios > 0
                ? Math.round((metrics.activeScenarios / metrics.totalScenarios) * 100)
                : 0,
          },
          {
            label: 'Active API Tokens',
            val: `${tokens.filter((t) => t.status === 'Active').length} / ${tokens.length}`,
            sub: 'Live from api_tokens',
            cls: 'bg-sky-500',
            pct:
              tokens.length > 0
                ? Math.round(
                    (tokens.filter((t) => t.status === 'Active').length / tokens.length) * 100
                  )
                : 0,
          },
        ].map((r) => (
          <div
            key={r.label}
            className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>{r.label}</span>
              <Activity className="h-3.5 w-3.5 text-emerald-500" />
            </div>
            <p className="mt-1 font-mono text-lg font-bold">{r.val}</p>
            <p className="text-[10px] text-slate-400">{r.sub}</p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div className={`h-full rounded-full ${r.cls}`} style={{ width: `${r.pct}%` }} />
            </div>
          </div>
        ))}
      </div>

      {toast && (
        <div
          className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold ${
            toast.kind === 'ok'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-500'
          }`}
        >
          <CheckCircle2 className="h-3.5 w-3.5" /> {toast.text}
        </div>
      )}

      {/* API Tokens Table */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold">Personal &amp; Organisation API Tokens ({tokens.length})</h2>
            <p className="text-xs text-slate-500">
              Real-time Firestore tokens · Zero dummy data.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void refreshAll()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold hover:border-indigo-500 dark:border-slate-700"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
            <button
              type="button"
              onClick={() => {
                setJustCreated(null);
                setCreateOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" /> Generate Token
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="border-b border-slate-100 text-[10px] uppercase text-slate-400 dark:border-slate-800">
              <tr>
                <th className="py-2.5 pr-4">Label</th>
                <th className="py-2.5 pr-4">Token</th>
                <th className="py-2.5 pr-4">Scopes</th>
                <th className="py-2.5 pr-4">Expiry</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {tokens.map((t) => {
                const revealed = revealIds.has(t.id);
                const masked =
                  t.token.length > 12
                    ? `${t.token.slice(0, 10)}••••••••${t.token.slice(-4)}`
                    : '••••••••';
                return (
                  <tr key={t.id}>
                    <td className="py-3 pr-4 font-bold">{t.label}</td>
                    <td className="py-3 pr-4 font-mono text-[11px] text-slate-500">
                      {revealed ? t.token : masked}
                    </td>
                    <td className="py-3 pr-4">
                      <div className="flex flex-wrap gap-1">
                        {t.scopes.map((s) => (
                          <span
                            key={s}
                            className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[9px] dark:bg-slate-800"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-slate-500">{t.expiry}</td>
                    <td className="py-3 pr-4">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          t.status === 'Active'
                            ? 'bg-emerald-500/15 text-emerald-600'
                            : 'bg-rose-500/15 text-rose-500'
                        }`}
                      >
                        {t.status}
                      </span>
                    </td>
                    <td className="py-3 text-right whitespace-nowrap space-x-1">
                      <button
                        type="button"
                        onClick={() =>
                          setRevealIds((p) => {
                            const n = new Set(p);
                            if (n.has(t.id)) n.delete(t.id);
                            else n.add(t.id);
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
                          navigator.clipboard.writeText(t.token);
                          showToast('ok', 'Token copied!');
                        }}
                        className="rounded-lg border border-slate-200 p-1.5 dark:border-slate-700"
                        title="Copy"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      {t.status === 'Active' && (
                        <button
                          type="button"
                          onClick={() => void revokeToken(t)}
                          className="rounded-lg border border-slate-200 p-1.5 text-amber-500 dark:border-slate-700"
                          title="Revoke"
                        >
                          <Ban className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(t)}
                        className="rounded-lg border border-slate-200 p-1.5 text-rose-500 dark:border-slate-700"
                        title="Delete"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {tokens.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    <KeyRound className="mx-auto mb-2 h-6 w-6 opacity-40" />
                    Abhi koi real API token create nahi hua hai.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Platform-Level Webhook Notifications */}
      <div className="max-w-2xl space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-sm font-bold">Platform Webhook Notifications</h3>
        <p className="text-xs text-slate-500">
          Receive JSON events when scenarios auto-pause, connections expire, or quota runs low.
        </p>
        <div className="flex flex-wrap gap-2">
          <input
            value={webhookUrl}
            onChange={(e) => setWebhookUrl(e.target.value)}
            placeholder="https://your-server.com/sparkflow-events"
            className="min-w-[220px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
          />
          <button
            type="button"
            disabled={saving}
            onClick={() => void saveWebhookUrl()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Save
          </button>
        </div>
      </div>

      {/* Create Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-[105] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setCreateOpen(false);
          }}
        >
          <div className="w-full max-w-md space-y-4 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">Generate API Token</h3>
              <button type="button" onClick={() => setCreateOpen(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            {justCreated ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-500">Your new API token is saved in Firestore:</p>
                <div className="flex gap-2">
                  <input
                    readOnly
                    value={justCreated}
                    className="flex-1 rounded-xl border border-emerald-500/40 bg-emerald-500/5 px-3 py-2 font-mono text-xs dark:bg-slate-950"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(justCreated);
                      showToast('ok', 'Copied!');
                    }}
                    className="rounded-xl bg-emerald-600 px-3 py-2 text-white"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="w-full rounded-xl bg-indigo-600 py-2 text-xs font-semibold text-white"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={(e) => void createToken(e)} className="space-y-3">
                <input
                  autoFocus
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Token Label (e.g., CI Runner) *"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <div>
                  <label className="mb-1 block text-xs font-semibold">Scopes</label>
                  <CustomMultiSelect values={scopes} onChange={setScopes} options={SCOPE_OPTIONS} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Expiry Date (optional)</label>
                  <input
                    type="date"
                    value={expiry}
                    onChange={(e) => setExpiry(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setCreateOpen(false)}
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
                    Generate
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {deleteTarget && (
        <ConfirmModal
          title="Delete API Token?"
          message={`Permanently delete "${deleteTarget.label}" from Firestore?`}
          confirmLabel="Delete"
          onConfirm={() => void deleteToken()}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
