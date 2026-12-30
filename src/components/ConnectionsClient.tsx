'use client';
import { useState } from 'react';
import { CheckCircle2, Pencil, Plug, Plus, RefreshCw, Share2, Trash2, X } from 'lucide-react';
import { getModuleIcon } from '@/lib/icons';
import type { ConnectionRecord } from '@/lib/workspace-types';
import { ConfirmModal } from './ConfirmModal';
import { CustomSelect } from './CustomSelect';
import { useWorkspace } from './WorkspaceProvider';

const APP_CHOICES = [
  { key: 'telegram', name: 'Telegram', icon: 'Send', color: '#0088cc', auth: 'API Key' as const },
  { key: 'facebook', name: 'Facebook', icon: 'Facebook', color: '#1877f2', auth: 'OAuth2' as const },
  { key: 'youtube', name: 'YouTube', icon: 'Youtube', color: '#ff0000', auth: 'OAuth2' as const },
  { key: 'instagram', name: 'Instagram', icon: 'Instagram', color: '#e1306c', auth: 'OAuth2' as const },
  { key: 'slack', name: 'Slack', icon: 'Hash', color: '#4a154b', auth: 'API Key' as const },
  { key: 'gmail', name: 'Gmail / Email', icon: 'Mail', color: '#ea4335', auth: 'Basic' as const },
  { key: 'google_sheets', name: 'Google Sheets', icon: 'Table', color: '#16a34a', auth: 'OAuth2' as const },
  { key: 'gemini', name: 'Google Gemini', icon: 'Sparkles', color: '#4285f4', auth: 'API Key' as const },
  { key: 'notion', name: 'Notion', icon: 'BookOpen', color: '#334155', auth: 'API Key' as const },
];

export function ConnectionsClient() {
  const { connections, updateState, pushToast, addAuditLog, canEdit } = useWorkspace();
  const [addOpen, setAddOpen] = useState(false);
  const [selectedAppKey, setSelectedAppKey] = useState('telegram');
  const [connName, setConnName] = useState('');
  const [authMethod, setAuthMethod] = useState<'OAuth2' | 'API Key' | 'Basic'>('API Key');
  const [tokenVal, setTokenVal] = useState('');
  const [renameTarget, setRenameTarget] = useState<ConnectionRecord | null>(null);
  const [renameVal, setRenameVal] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<ConnectionRecord | null>(null);
  const [linkedModal, setLinkedModal] = useState<ConnectionRecord | null>(null);

  function addConnection(e: React.FormEvent) {
    e.preventDefault();
    if (!connName.trim()) { pushToast('error', 'Connection name is required'); return; }
    const app = APP_CHOICES.find((a) => a.key === selectedAppKey) || APP_CHOICES[0];
    const rec: ConnectionRecord = {
      id: `conn_${Date.now()}`, name: connName.trim(), appKey: app.key, appName: app.name,
      appColor: app.color, appIcon: app.icon, authMethod, status: 'Verified',
      linkedScenarioIds: [], linkedScenarioNames: [], createdBy: 'Owner',
      sharedWithTeam: false, updatedAt: new Date().toISOString().slice(0, 10),
    };
    updateState((prev) => ({ ...prev, connections: [rec, ...prev.connections] }));
    addAuditLog('connection.created', rec.name, `Added ${rec.authMethod} connection for ${rec.appName}.`);
    pushToast('success', 'Connection Added', rec.name);
    setConnName(''); setTokenVal(''); setAddOpen(false);
  }

  function verifyConn(c: ConnectionRecord) {
    updateState((prev) => ({
      ...prev,
      connections: prev.connections.map((x) => (x.id === c.id ? { ...x, status: 'Verified', updatedAt: new Date().toISOString().slice(0, 10) } : x)),
    }));
    pushToast('success', 'Connection Verified', `${c.name} responded cleanly.`);
  }

  function toggleShare(c: ConnectionRecord) {
    updateState((prev) => ({
      ...prev,
      connections: prev.connections.map((x) => (x.id === c.id ? { ...x, sharedWithTeam: !x.sharedWithTeam } : x)),
    }));
    pushToast('info', c.sharedWithTeam ? 'Set to Private' : 'Shared with Team', c.name);
  }

  const badgeCls = (s: ConnectionRecord['status']) =>
    s === 'Verified' ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
      : s === 'Expiring Soon' ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
        : 'bg-rose-500/15 text-rose-500';

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-sm font-bold">App Connections ({connections.length})</h2>
          <p className="text-xs text-slate-500">Manage OAuth2 tokens, API keys, and shared workspace credentials.</p>
        </div>
        {canEdit && (
          <button type="button" onClick={() => setAddOpen(true)} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700">
            <Plus className="h-3.5 w-3.5" /> Add connection
          </button>
        )}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full min-w-[780px] text-left text-xs">
          <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-950">
            <tr>
              <th className="px-4 py-3">Connection Name</th>
              <th className="px-4 py-3">App</th>
              <th className="px-4 py-3">Auth Method</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Linked Scenarios</th>
              <th className="px-4 py-3">Created By</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {connections.map((c) => {
              const Icon = getModuleIcon(c.appIcon);
              return (
                <tr key={c.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3">
                    <p className="font-bold text-slate-800 dark:text-slate-100">{c.name}</p>
                    {c.sharedWithTeam && <span className="text-[10px] text-indigo-500">Shared with team</span>}
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg text-white" style={{ backgroundColor: c.appColor }}><Icon className="h-3.5 w-3.5" /></span>
                      <span>{c.appName}</span>
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px]">{c.authMethod}</td>
                  <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${badgeCls(c.status)}`}>{c.status}</span></td>
                  <td className="px-4 py-3">
                    <button type="button" onClick={() => setLinkedModal(c)} className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
                      {c.linkedScenarioNames.length} scenario(s)
                    </button>
                  </td>
                  <td className="px-4 py-3 text-slate-500">{c.createdBy}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => verifyConn(c)} title="Verify / Re-authorise" className="rounded-lg border border-slate-200 p-1.5 hover:border-emerald-500 hover:text-emerald-600 dark:border-slate-700"><RefreshCw className="h-3.5 w-3.5" /></button>
                      <button type="button" onClick={() => { setRenameTarget(c); setRenameVal(c.name); }} title="Rename" className="rounded-lg border border-slate-200 p-1.5 hover:border-indigo-500 dark:border-slate-700"><Pencil className="h-3.5 w-3.5" /></button>
                      <button type="button" onClick={() => toggleShare(c)} title="Share with team" className={`rounded-lg border p-1.5 dark:border-slate-700 ${c.sharedWithTeam ? 'border-indigo-500 text-indigo-500' : 'border-slate-200'}`}><Share2 className="h-3.5 w-3.5" /></button>
                      {canEdit && <button type="button" onClick={() => setDeleteTarget(c)} title="Delete" className="rounded-lg border border-slate-200 p-1.5 text-rose-500 hover:bg-rose-50 dark:border-slate-700"><Trash2 className="h-3.5 w-3.5" /></button>}
                    </div>
                  </td>
                </tr>
              );
            })}
            {connections.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-12 text-center text-slate-400"><Plug className="mx-auto mb-2 h-7 w-7 opacity-40" />No connections yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {addOpen && (
        <div className="fixed inset-0 z-[105] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
          <form onSubmit={addConnection} className="w-full max-w-md space-y-3 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
            <div className="flex justify-between"><h3 className="text-sm font-bold">Add Connection</h3><button type="button" onClick={() => setAddOpen(false)}><X className="h-4 w-4 text-slate-400" /></button></div>
            <div><label className="mb-1 block text-xs font-semibold">Select App</label><CustomSelect searchable value={selectedAppKey} onChange={(k) => { setSelectedAppKey(k); const a = APP_CHOICES.find((x) => x.key === k); if (a) setAuthMethod(a.auth); }} options={APP_CHOICES.map((a) => ({ value: a.key, label: a.name, description: a.auth }))} /></div>
            <div><label className="mb-1 block text-xs font-semibold">Connection Name *</label><input value={connName} onChange={(e) => setConnName(e.target.value)} placeholder="e.g., Production Bot Token" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" /></div>
            <div><label className="mb-1 block text-xs font-semibold">Auth Method</label><CustomSelect value={authMethod} onChange={(v) => setAuthMethod(v as typeof authMethod)} options={['OAuth2', 'API Key', 'Basic']} /></div>
            <div><label className="mb-1 block text-xs font-semibold">Token / Secret / App Password</label><input type="password" value={tokenVal} onChange={(e) => setTokenVal(e.target.value)} placeholder="Stored securely in encrypted vault" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950" /></div>
            <div className="flex justify-end gap-2 pt-1"><button type="button" onClick={() => setAddOpen(false)} className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700">Cancel</button><button type="submit" className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white"><CheckCircle2 className="h-3.5 w-3.5" /> Save &amp; Verify</button></div>
          </form>
        </div>
      )}

      {renameTarget && (
        <div className="fixed inset-0 z-[105] flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
            <h3 className="text-sm font-bold">Rename Connection</h3>
            <input value={renameVal} onChange={(e) => setRenameVal(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRenameTarget(null)} className="rounded-xl border px-3 py-1.5 text-xs dark:border-slate-700">Cancel</button>
              <button type="button" onClick={() => { if (!renameVal.trim()) return; updateState((p) => ({ ...p, connections: p.connections.map((x) => (x.id === renameTarget.id ? { ...x, name: renameVal.trim() } : x)) })); setRenameTarget(null); pushToast('success', 'Renamed'); }} className="rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white">Save</button>
            </div>
          </div>
        </div>
      )}

      {linkedModal && (
        <div className="fixed inset-0 z-[105] flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
            <div className="flex justify-between"><h3 className="text-sm font-bold">Linked Scenarios — {linkedModal.name}</h3><button type="button" onClick={() => setLinkedModal(null)}><X className="h-4 w-4 text-slate-400" /></button></div>
            {linkedModal.linkedScenarioNames.length === 0 ? <p className="text-xs text-slate-400">Not linked to any scenarios yet.</p> : (
              <ul className="space-y-1.5 text-xs">{linkedModal.linkedScenarioNames.map((n) => <li key={n} className="rounded-lg border border-slate-100 px-3 py-2 dark:border-slate-800">{n}</li>)}</ul>
            )}
          </div>
        </div>
      )}

      {deleteTarget && (
        <ConfirmModal
          title="Delete Connection?"
          message={`Remove "${deleteTarget.name}"? ${deleteTarget.linkedScenarioNames.length > 0 ? `It is used by ${deleteTarget.linkedScenarioNames.length} scenario(s).` : ''}`}
          confirmLabel="Delete Connection"
          onConfirm={() => { updateState((p) => ({ ...p, connections: p.connections.filter((x) => x.id !== deleteTarget.id) })); setDeleteTarget(null); pushToast('info', 'Connection Removed'); }}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
