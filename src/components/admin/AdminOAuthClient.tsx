'use client';

import { useCallback, useEffect, useState } from 'react';
import { Edit3, KeyRound, Loader2, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useAdmin } from './AdminProvider';
import { AdminModal, CollectionBadge, strField } from './AdminUiHelpers';

const EMPTY = { provider: '', clientId: '', clientSecret: '', redirectUri: '', scopes: '', status: 'Connected', expiresAt: '', webhookSigningSecret: '' };

export function AdminOAuthClient() {
  const { pushToast } = useAdmin();
  const [items, setItems] = useState<Record<string, unknown>[]>([]);
  const [autoCreated, setAutoCreated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/oauth', { cache: 'no-store' });
      if (!res.ok) return;
      const d = (await res.json()) as { items?: Record<string, unknown>[]; collectionStatus?: { autoCreated?: boolean } };
      setItems(Array.isArray(d.items) ? d.items : []);
      setAutoCreated(Boolean(d.collectionStatus?.autoCreated));
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  function openNew() { setEditId(null); setForm(EMPTY); setModalOpen(true); }
  function openEdit(item: Record<string, unknown>) {
    setEditId(strField(item, 'id'));
    setForm({
      provider: strField(item, 'provider'),
      clientId: strField(item, 'clientId'),
      clientSecret: '',
      redirectUri: strField(item, 'redirectUri'),
      scopes: Array.isArray(item.scopes) ? (item.scopes as string[]).join(', ') : strField(item, 'scopes'),
      status: strField(item, 'status', 'Connected'),
      expiresAt: strField(item, 'expiresAt'),
      webhookSigningSecret: '',
    });
    setModalOpen(true);
  }

  async function save() {
    if (!form.provider.trim()) { pushToast('error', 'Provider name required'); return; }
    const res = await fetch('/api/admin/oauth', {
      method: editId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...(editId ? { id: editId } : {}), ...form }),
    });
    if (!res.ok) { pushToast('error', 'Save failed'); return; }
    pushToast('success', editId ? 'OAuth provider updated' : 'OAuth provider added');
    setModalOpen(false);
    void load();
  }

  async function remove(id: string) {
    await fetch(`/api/admin/oauth?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    setItems((prev) => prev.filter((x) => strField(x, 'id') !== id));
    pushToast('success', 'OAuth provider removed');
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="space-y-1">
          <h1 className="flex items-center gap-2 text-base font-extrabold"><KeyRound className="h-5 w-5 text-amber-500" /> Global OAuth &amp; Credentials ({items.length})</h1>
          <CollectionBadge name="admin_oauth_providers" autoCreated={autoCreated} />
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={openNew} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white"><Plus className="h-3.5 w-3.5" /> Add Provider</button>
          <button type="button" onClick={() => void load()} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700"><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {loading ? <div className="flex justify-center p-10 text-sm text-slate-500"><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading providers...</div> : (
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
              <tr><th className="px-4 py-2.5">Provider</th><th className="px-4 py-2.5">Client ID</th><th className="px-4 py-2.5">Secret (Masked)</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((p) => {
                const id = strField(p, 'id');
                return (
                  <tr key={id}>
                    <td className="px-4 py-2.5 font-semibold">{strField(p, 'provider')}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px]">{strField(p, 'clientId', '—')}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-slate-400">{strField(p, 'clientSecretMasked', 'Not set')}</td>
                    <td className="px-4 py-2.5"><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${strField(p, 'status') === 'Connected' ? 'bg-emerald-500/15 text-emerald-600' : 'bg-amber-500/15 text-amber-600'}`}>{strField(p, 'status', 'Missing')}</span></td>
                    <td className="px-4 py-2.5"><div className="flex gap-1.5"><button type="button" onClick={() => openEdit(p)} className="rounded-lg border border-slate-200 p-1.5 dark:border-slate-700"><Edit3 className="h-3 w-3" /></button><button type="button" onClick={() => void remove(id)} className="rounded-lg border border-rose-500/30 p-1.5 text-rose-500"><Trash2 className="h-3 w-3" /></button></div></td>
                  </tr>
                );
              })}
              {items.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">No OAuth providers configured yet.</td></tr>}
            </tbody>
          </table>
        )}
      </div>

      <AdminModal open={modalOpen} title={editId ? 'Edit OAuth Provider' : 'Add OAuth Provider'} onClose={() => setModalOpen(false)}>
        <div className="grid gap-3 text-xs sm:grid-cols-2">
          <div><label className="mb-1 block font-semibold">Provider *</label><input value={form.provider} onChange={(e) => setForm((f) => ({ ...f, provider: e.target.value }))} placeholder="Google, Meta, Slack..." className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Status</label><select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"><option>Connected</option><option>Expiring</option><option>Missing</option></select></div>
          <div><label className="mb-1 block font-semibold">Client ID</label><input value={form.clientId} onChange={(e) => setForm((f) => ({ ...f, clientId: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Client Secret {editId ? '(blank keeps existing)' : ''}</label><input type="password" value={form.clientSecret} onChange={(e) => setForm((f) => ({ ...f, clientSecret: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-950" /></div>
          <div className="sm:col-span-2"><label className="mb-1 block font-semibold">Redirect URI</label><input value={form.redirectUri} onChange={(e) => setForm((f) => ({ ...f, redirectUri: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Scopes (comma-separated)</label><input value={form.scopes} onChange={(e) => setForm((f) => ({ ...f, scopes: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Webhook Signing Secret</label><input type="password" value={form.webhookSigningSecret} onChange={(e) => setForm((f) => ({ ...f, webhookSigningSecret: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-950" /></div>
        </div>
        <div className="mt-4 flex justify-end gap-2"><button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700">Cancel</button><button type="button" onClick={() => void save()} className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white">Save Provider</button></div>
      </AdminModal>
    </div>
  );
}
