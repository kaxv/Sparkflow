'use client';

import { useCallback, useEffect, useState } from 'react';
import { BookmarkCheck, Check, Copy, Eye, Mail, Plus, Radio, Settings2, Trash2, Webhook, X, } from 'lucide-react';
import type { ManagedWebhook, WebhookCaptureRecord } from '@/lib/types';
import { ConfirmModal } from './ConfirmModal';
import { CustomSelect } from './CustomSelect';
import { useWorkspace } from './WorkspaceProvider';

export function WebhooksClient() {
  const { pushToast, addAuditLog, canEdit } = useWorkspace();
  const [tab, setTab] = useState<'webhook' | 'mailhook'>('webhook');
  const [hooks, setHooks] = useState<ManagedWebhook[]>([]);
  const [loading, setLoading] = useState(true);
  const [origin, setOrigin] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState('custom_json');

  const [settingsTarget, setSettingsTarget] = useState<ManagedWebhook | null>(null);
  const [ipAllowlist, setIpAllowlist] = useState('');
  const [jsonPass, setJsonPass] = useState(false);
  const [authHeaderName, setAuthHeaderName] = useState('');
  const [authHeaderValue, setAuthHeaderValue] = useState('');

  const [queueTarget, setQueueTarget] = useState<ManagedWebhook | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ManagedWebhook | null>(null);

  const loadHooks = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch('/api/webhooks');
      if (res.ok) {
        const list = (await res.json()) as ManagedWebhook[];
        const safeList = Array.isArray(list) ? list : [];
        setHooks(safeList);
        setQueueTarget((prev) => (prev ? safeList.find((x) => x.id === prev.id) ?? prev : null));
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    setOrigin(window.location.origin);
    void loadHooks();
    // Auto-refresh every 3 seconds without reloading the page
    const t = setInterval(() => void loadHooks(true), 3000);
    return () => clearInterval(t);
  }, [loadHooks]);

  const shown = hooks.filter((h) => h.kind === tab);

  async function createHook(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) {
      pushToast('error', 'Name is required');
      return;
    }
    const res = await fetch('/api/webhooks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: newName.trim(),
        kind: tab,
        webhook_type: tab === 'mailhook' ? 'mailhook' : newType,
      }),
    });
    if (res.ok) {
      const created = (await res.json()) as ManagedWebhook;
      setHooks((prev) => [created, ...prev]);
      setCreateOpen(false);
      setNewName('');
      pushToast('success', `${tab === 'mailhook' ? 'Mailhook' : 'Webhook'} Created`, created.name);
    }
  }

  async function toggleDetect(h: ManagedWebhook) {
    const next = !h.is_detecting;
    const res = await fetch(`/api/webhooks/${h.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_detecting: next }),
    });
    if (res.ok) {
      setHooks((prev) => prev.map((x) => (x.id === h.id ? { ...x, is_detecting: next } : x)));
      pushToast('info', next ? 'Detecting New Data...' : 'Detection Stopped', h.name);
    }
  }

  async function toggleSaveData(h: ManagedWebhook) {
    const hookLabel = h.name || h.webhook_id || h.id;

    if (h.saved_pinned) {
      await fetch(`/api/webhooks/${h.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clear_saved_payload: true }),
      });
      setHooks((prev) =>
        prev.map((x) => (x.id === h.id ? { ...x, saved_pinned: false, saved_payload: null } : x))
      );
      pushToast('info', 'Saved Data Unpinned', hookLabel);
    } else if (h.last_payload) {
      await fetch(`/api/webhooks/${h.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ save_current_payload: true }),
      });
      setHooks((prev) =>
        prev.map((x) =>
          x.id === h.id ? { ...x, saved_pinned: true, saved_payload: x.last_payload } : x
        )
      );
      addAuditLog('webhook.saved', hookLabel, 'Pinned latest detected webhook payload.');
      pushToast('success', 'Data Saved & Pinned!', `${hookLabel} sample payload locked.`);
    } else {
      pushToast('warning', 'No detected data yet', 'Send a request first while detecting.');
    }
  }

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!settingsTarget) return;
    const res = await fetch(`/api/webhooks/${settingsTarget.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ip_allowlist: ipAllowlist,
        json_passthrough: jsonPass,
        auth_header_name: authHeaderName,
        auth_header_value: authHeaderValue,
      }),
    });
    if (res.ok) {
      const updated = (await res.json()) as ManagedWebhook;
      setHooks((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
      setSettingsTarget(null);
      pushToast('success', 'Webhook Settings Saved');
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    await fetch(`/api/webhooks/${deleteTarget.id}`, { method: 'DELETE' });
    setHooks((prev) => prev.filter((x) => x.id !== deleteTarget.id));
    setDeleteTarget(null);
    pushToast('info', 'Webhook Deleted');
  }

  const endpointAddr = (h: ManagedWebhook) =>
    h.kind === 'mailhook'
      ? `${h.endpoint_token.slice(0, 14)}@inbound.sparkflow.app`
      : `${origin || ''}/api/webhook/${h.endpoint_token}`;

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('webhook')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
              tab === 'webhook'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            <Webhook className="h-3.5 w-3.5" /> Custom Webhooks ({hooks.filter((h) => h.kind === 'webhook').length})
          </button>
          <button
            type="button"
            onClick={() => setTab('mailhook')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
              tab === 'mailhook'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            <Mail className="h-3.5 w-3.5" /> Custom Mailhooks ({hooks.filter((h) => h.kind === 'mailhook').length})
          </button>
          <span className="hidden items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[10px] font-semibold text-emerald-600 sm:inline-flex dark:text-emerald-400">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" /> Auto-updating live
          </span>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" /> Create {tab === 'mailhook' ? 'Mailhook' : 'Webhook'}
          </button>
        )}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full min-w-[820px] text-left text-xs">
          <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-950">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">{tab === 'mailhook' ? 'Email Address' : 'Webhook URL'}</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Queue</th>
              <th className="px-4 py-3">Linked Scenario</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                  Loading webhooks...
                </td>
              </tr>
            ) : shown.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                  <Webhook className="mx-auto mb-2 h-8 w-8 opacity-40" />
                  No {tab}s created yet. Click Create {tab === 'mailhook' ? 'Mailhook' : 'Webhook'} to get started.
                </td>
              </tr>
            ) : (
              shown.map((h) => {
                const addr = endpointAddr(h);
                return (
                  <tr key={h.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <p className="font-bold">{h.name}</p>
                      <p className="text-[10px] text-slate-400">{h.webhook_type}</p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex max-w-xs items-center gap-1.5">
                        <span className="truncate font-mono text-[11px] text-slate-500">{addr}</span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(addr);
                            setCopiedId(h.id);
                            pushToast('success', 'Address Copied');
                            setTimeout(() => setCopiedId(null), 1200);
                          }}
                          className="shrink-0 rounded-lg border border-slate-200 p-1 hover:border-indigo-500 dark:border-slate-700"
                        >
                          {copiedId === h.id ? (
                            <Check className="h-3 w-3 text-emerald-500" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            h.is_detecting
                              ? 'animate-pulse bg-amber-500/20 text-amber-600'
                              : 'bg-slate-500/15 text-slate-500'
                          }`}
                        >
                          {h.is_detecting ? 'Detecting' : 'Idle'}
                        </span>
                        {h.saved_pinned && (
                          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[9px] font-bold text-emerald-600">
                            Saved
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px]">{h.captured_count || 0}</td>
                    <td className="px-4 py-3 text-[11px] text-slate-500">
                      {h.linked_workflow_name || 'Unlinked'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void toggleDetect(h)}
                          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold ${
                            h.is_detecting
                              ? 'bg-amber-500 text-white'
                              : 'bg-indigo-600/10 text-indigo-600 dark:text-indigo-300'
                          }`}
                          title="Detect New Data"
                        >
                          <Radio className="h-3 w-3" /> {h.is_detecting ? 'Stop' : 'Detect New Data'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleSaveData(h)}
                          className={`rounded-lg border p-1.5 ${
                            h.saved_pinned
                              ? 'border-emerald-500 bg-emerald-500/10 text-emerald-600'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                          title={h.saved_pinned ? 'Unpin saved data' : 'Save detected data'}
                        >
                          <BookmarkCheck className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setQueueTarget(h)}
                          className="rounded-lg border border-slate-200 p-1.5 hover:border-indigo-500 dark:border-slate-700"
                          title="Show payload queue"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSettingsTarget(h);
                            setIpAllowlist(h.ip_allowlist || '');
                            setJsonPass(Boolean(h.json_passthrough));
                            setAuthHeaderName(h.auth_header_name || '');
                            setAuthHeaderValue(h.auth_header_value || '');
                          }}
                          className="rounded-lg border border-slate-200 p-1.5 hover:border-indigo-500 dark:border-slate-700"
                          title="Settings"
                        >
                          <Settings2 className="h-3.5 w-3.5" />
                        </button>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(h)}
                            className="rounded-lg border border-slate-200 p-1.5 text-rose-500 hover:bg-rose-50 dark:border-slate-700"
                            title="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Create Webhook Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-[105] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={(e) => void createHook(e)}
            className="w-full max-w-md space-y-3 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex justify-between">
              <h3 className="text-sm font-bold">
                Create {tab === 'mailhook' ? 'Mailhook' : 'Webhook'}
              </h3>
              <button type="button" onClick={() => setCreateOpen(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Name *</label>
              <input
                autoFocus
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g., Shopify Order Webhook"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            {tab === 'webhook' && (
              <div>
                <label className="mb-1 block text-xs font-semibold">Payload Format</label>
                <CustomSelect
                  compact
                  value={newType}
                  onChange={setNewType}
                  options={[
                    { value: 'custom_json', label: 'Custom JSON' },
                    { value: 'form_data', label: 'Form Data' },
                    { value: 'query_params', label: 'Query Params' },
                    { value: 'raw_body', label: 'Raw Body' },
                  ]}
                />
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-xl border px-3 py-1.5 text-xs dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white"
              >
                Create
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Webhook Settings Modal */}
      {settingsTarget && (
        <div className="fixed inset-0 z-[105] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={(e) => void saveSettings(e)}
            className="w-full max-w-md space-y-3 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex justify-between">
              <h3 className="text-sm font-bold">Settings — {settingsTarget.name}</h3>
              <button type="button" onClick={() => setSettingsTarget(null)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                IP Restriction Allowlist (comma-separated)
              </label>
              <input
                value={ipAllowlist}
                onChange={(e) => setIpAllowlist(e.target.value)}
                placeholder="203.0.113.10, 198.51.100.5"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">Auth Header Name</label>
                <input
                  value={authHeaderName}
                  onChange={(e) => setAuthHeaderName(e.target.value)}
                  placeholder="x-api-key"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Auth Header Value</label>
                <input
                  value={authHeaderValue}
                  onChange={(e) => setAuthHeaderValue(e.target.value)}
                  placeholder="secret..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() => setJsonPass((v) => !v)}
              className="flex items-center gap-2 text-xs"
            >
              <span
                className={`h-4 w-7 rounded-full p-0.5 ${
                  jsonPass ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`block h-3 w-3 rounded-full bg-white transition-transform ${
                    jsonPass ? 'translate-x-3' : 'translate-x-0'
                  }`}
                />
              </span>
              JSON pass-through (preserve raw structure)
            </button>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSettingsTarget(null)}
                className="rounded-xl border px-3 py-1.5 text-xs dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white"
              >
                Save Settings
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Live Payload Queue Drawer */}
      {queueTarget && (
        <div
          className="fixed inset-0 z-[105] flex justify-end bg-black/50"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setQueueTarget(null);
          }}
        >
          <div className="flex h-full w-full max-w-lg flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-bold">{queueTarget.name} — Live Queue</h3>
                <p className="text-[11px] text-slate-400">
                  Auto-refreshes every 3 seconds without reloading page
                </p>
              </div>
              <button type="button" onClick={() => setQueueTarget(null)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
              {queueTarget.saved_payload && (
                <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/5 p-3">
                  <p className="mb-1 text-[10px] font-bold uppercase text-emerald-600">
                    Saved / Pinned Sample Data
                  </p>
                  <pre className="max-h-40 overflow-auto rounded-lg bg-slate-950 p-2 font-mono text-[10px] text-emerald-300">
                    {JSON.stringify(queueTarget.saved_payload, null, 2)}
                  </pre>
                </div>
              )}
              {(queueTarget.queue ?? []).length === 0 ? (
                <p className="py-10 text-center text-slate-400">
                  No payloads received yet. Send a POST request to see it appear live here.
                </p>
              ) : (
                (queueTarget.queue ?? []).map((q: WebhookCaptureRecord) => (
                  <div
                    key={q.id}
                    className="rounded-2xl border border-slate-200 p-3 dark:border-slate-800"
                  >
                    <div className="mb-1 flex items-center justify-between text-[10px]">
                      <span className="font-bold">
                        {q.method} · {q.mode}
                      </span>
                      <span className="text-slate-400">
                        {new Date(q.received_at).toLocaleString()}
                      </span>
                    </div>
                    <pre className="max-h-40 overflow-auto rounded-lg bg-slate-950 p-2 font-mono text-[10px] text-sky-300">
                      {JSON.stringify(q.payload, null, 2)}
                    </pre>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <ConfirmModal
          title="Delete Webhook?"
          message={`Permanently delete "${deleteTarget.name}"?`}
          confirmLabel="Delete"
          onConfirm={() => void confirmDelete()}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
