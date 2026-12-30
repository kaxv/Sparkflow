'use client';
import { useState } from 'react';
import { Copy, Eye, EyeOff, KeyRound, Plus, Trash2, X } from 'lucide-react';
import type { WorkspaceVaultKey } from '@/lib/workspace-types';
import { ConfirmModal } from './ConfirmModal';
import { CustomSelect } from './CustomSelect';
import { useWorkspace } from './WorkspaceProvider';

export function VaultClient() {
  const { vaultKeys, updateState, pushToast, canEdit, userRole } = useWorkspace();
  const [revealIds, setRevealIds] = useState<Set<string>>(new Set());
  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState<WorkspaceVaultKey['type']>('API Key');
  const [value, setValue] = useState('');
  const [expiry, setExpiry] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<WorkspaceVaultKey | null>(null);

  const canReveal = userRole === 'owner' || userRole === 'admin';

  function addKey(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !value.trim()) { pushToast('error', 'Name and value are required'); return; }
    const masked = value.length > 8 ? `${value.slice(0, 4)}••••••••${value.slice(-4)}` : '••••••••';
    const rec: WorkspaceVaultKey = {
      id: `vk_${Date.now()}`, name: name.trim().toUpperCase().replace(/\s+/g, '_'), type,
      maskedValue: masked, rawPreview: value, usageCount: 0, expiryDate: expiry || 'Never',
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    updateState((prev) => ({ ...prev, vaultKeys: [rec, ...prev.vaultKeys] }));
    setName(''); setValue(''); setExpiry(''); setAddOpen(false);
    pushToast('success', 'Secret Stored', rec.name);
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-sm font-bold">Keys &amp; Secrets Vault ({vaultKeys.length})</h2>
          <p className="text-xs text-slate-500">Reusable API keys, SSH/SSL certificates, client secrets, and environment variables.</p>
        </div>
        {canEdit && (
          <button type="button" onClick={() => setAddOpen(true)} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"><Plus className="h-3.5 w-3.5" /> Add key</button>
        )}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full min-w-[720px] text-left text-xs">
          <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
            <tr><th className="px-4 py-3">Key Name</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Value</th><th className="px-4 py-3">Usage</th><th className="px-4 py-3">Expiry</th><th className="px-4 py-3">Actions</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {vaultKeys.map((k) => {
              const revealed = revealIds.has(k.id);
              return (
                <tr key={k.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-mono font-bold">{k.name}</td>
                  <td className="px-4 py-3"><span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[10px] font-semibold dark:bg-slate-800">{k.type}</span></td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-500">{revealed && canReveal ? (k.rawPreview || k.maskedValue) : k.maskedValue}</td>
                  <td className="px-4 py-3 text-slate-500">{k.usageCount} scenarios</td>
                  <td className="px-4 py-3 text-slate-500">{k.expiryDate}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={!canReveal}
                        onClick={() => setRevealIds((p) => { const n = new Set(p); if (n.has(k.id)) n.delete(k.id); else n.add(k.id); return n; })}
                        className="rounded-lg border border-slate-200 p-1.5 disabled:opacity-30 dark:border-slate-700"
                        title={canReveal ? 'Reveal / hide' : 'Admin permission required'}
                      >
                        {revealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      </button>
                      <button type="button" onClick={() => { navigator.clipboard.writeText(canReveal && k.rawPreview ? k.rawPreview : k.maskedValue); pushToast('success', 'Copied to clipboard'); }} className="rounded-lg border border-slate-200 p-1.5 dark:border-slate-700"><Copy className="h-3.5 w-3.5" /></button>
                      {canEdit && <button type="button" onClick={() => setDeleteTarget(k)} className="rounded-lg border border-slate-200 p-1.5 text-rose-500 dark:border-slate-700"><Trash2 className="h-3.5 w-3.5" /></button>}
                    </div>
                  </td>
                </tr>
              );
            })}
            {vaultKeys.length === 0 && <tr><td colSpan={6} className="px-4 py-12 text-center text-slate-400"><KeyRound className="mx-auto mb-2 h-8 w-8 opacity-40" />Vault is empty.</td></tr>}
          </tbody>
        </table>
      </div>

      {addOpen && (
        <div className="fixed inset-0 z-[105] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
          <form onSubmit={addKey} className="w-full max-w-md space-y-3 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
            <div className="flex justify-between"><h3 className="text-sm font-bold">Add Key / Secret</h3><button type="button" onClick={() => setAddOpen(false)}><X className="h-4 w-4 text-slate-400" /></button></div>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="KEY_NAME *" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950" />
            <CustomSelect compact value={type} onChange={(v) => setType(v as WorkspaceVaultKey['type'])} options={['API Key', 'Client Secret', 'SSH/SSL Cert', 'Env Variable']} />
            <textarea rows={3} value={value} onChange={(e) => setValue(e.target.value)} placeholder="Secret value *" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950" />
            <input type="date" value={expiry} onChange={(e) => setExpiry(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setAddOpen(false)} className="rounded-xl border px-3 py-1.5 text-xs dark:border-slate-700">Cancel</button><button type="submit" className="rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white">Store Key</button></div>
          </form>
        </div>
      )}

      {deleteTarget && <ConfirmModal title="Delete Secret Key?" message={`Remove "${deleteTarget.name}" from the vault?`} confirmLabel="Delete" onConfirm={() => { updateState((p) => ({ ...p, vaultKeys: p.vaultKeys.filter((x) => x.id !== deleteTarget.id) })); setDeleteTarget(null); pushToast('info', 'Key Deleted'); }} onCancel={() => setDeleteTarget(null)} />}
    </div>
  );
}
