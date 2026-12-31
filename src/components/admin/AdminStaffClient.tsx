'use client';

import { useCallback, useEffect, useState } from 'react';
import { Edit3, Loader2, Plus, RefreshCw, Shield, Trash2, UserCog } from 'lucide-react';
import { ROLE_PERMISSIONS } from '@/lib/admin-seed';
import type { InternalAdminRole } from '@/lib/admin-types';
import { useAdmin } from './AdminProvider';
import { AdminModal, CollectionBadge, strField } from './AdminUiHelpers';

const EMPTY = { name: '', email: '', role: 'support' as InternalAdminRole, status: 'Invited' };

export function AdminStaffClient() {
  const { pushToast, activeRolePreview, setActiveRolePreview } = useAdmin();
  const [items, setItems] = useState<Record<string, unknown>[]>([]);
  const [autoCreated, setAutoCreated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/staff', { cache: 'no-store' });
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
    setForm({ name: strField(item, 'name'), email: strField(item, 'email'), role: (strField(item, 'role', 'support') as InternalAdminRole), status: strField(item, 'status', 'Active') });
    setModalOpen(true);
  }

  async function save() {
    if (!form.email.trim()) { pushToast('error', 'Email required'); return; }
    const res = await fetch('/api/admin/staff', {
      method: editId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...(editId ? { id: editId } : {}), ...form }),
    });
    if (!res.ok) { pushToast('error', 'Save failed'); return; }
    pushToast('success', editId ? 'Staff member updated' : 'Staff member added');
    setModalOpen(false);
    void load();
  }

  async function remove(id: string) {
    await fetch(`/api/admin/staff?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    setItems((prev) => prev.filter((x) => strField(x, 'id') !== id));
    pushToast('success', 'Removed');
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="space-y-1">
          <h1 className="flex items-center gap-2 text-base font-extrabold"><UserCog className="h-5 w-5 text-indigo-500" /> Staff &amp; RBAC ({items.length})</h1>
          <CollectionBadge name="admin_staff" autoCreated={autoCreated} />
        </div>
        <div className="flex flex-wrap gap-2">
          <select value={activeRolePreview} onChange={(e) => setActiveRolePreview(e.target.value as InternalAdminRole)} className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-700 dark:text-amber-300">
            <option value="super_admin">Preview: super_admin</option>
            <option value="support">Preview: support</option>
            <option value="billing">Preview: billing</option>
            <option value="content">Preview: content</option>
          </select>
          <button type="button" onClick={openNew} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white"><Plus className="h-3.5 w-3.5" /> Add Staff</button>
          <button type="button" onClick={() => void load()} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700"><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {loading ? <div className="flex justify-center p-10 text-sm text-slate-500"><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading staff...</div> : (
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
              <tr><th className="px-4 py-2.5">Name / Email</th><th className="px-4 py-2.5">Role</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((s) => {
                const id = strField(s, 'id');
                return (
                  <tr key={id}>
                    <td className="px-4 py-2.5"><p className="font-semibold">{strField(s, 'name', '—')}</p><p className="text-[10px] text-slate-400">{strField(s, 'email')}</p></td>
                    <td className="px-4 py-2.5"><span className="inline-flex items-center gap-1 font-mono text-[11px]"><Shield className="h-3 w-3 text-amber-500" /> {strField(s, 'role', 'support')}</span></td>
                    <td className="px-4 py-2.5 text-[11px]">{strField(s, 'status', 'Active')}</td>
                    <td className="px-4 py-2.5"><div className="flex gap-1.5"><button type="button" onClick={() => openEdit(s)} className="rounded-lg border border-slate-200 p-1.5 dark:border-slate-700"><Edit3 className="h-3 w-3" /></button><button type="button" onClick={() => void remove(id)} className="rounded-lg border border-rose-500/30 p-1.5 text-rose-500"><Trash2 className="h-3 w-3" /></button></div></td>
                  </tr>
                );
              })}
              {items.length === 0 && <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-400">No extra staff accounts added yet.</td></tr>}
            </tbody>
          </table>
        )}
      </div>

      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
        {(Object.entries(ROLE_PERMISSIONS) as [InternalAdminRole, string[]][]).map(([role, perms]) => (
          <div key={role} className="rounded-2xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900">
            <p className="font-mono font-bold uppercase text-indigo-500">{role}</p>
            <p className="mb-2 text-[10px] text-slate-400">{perms.length} permission(s)</p>
            <div className="flex flex-wrap gap-1">{perms.slice(0, 10).map((p) => <span key={p} className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[9px] dark:bg-slate-800">{p}</span>)}{perms.length > 10 && <span className="text-[9px] text-slate-400">+{perms.length - 10} more</span>}</div>
          </div>
        ))}
      </div>

      <AdminModal open={modalOpen} title={editId ? 'Edit Staff Member' : 'Invite Staff Member'} onClose={() => setModalOpen(false)}>
        <div className="grid gap-3 text-xs sm:grid-cols-2">
          <div><label className="mb-1 block font-semibold">Full Name</label><input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Email *</label><input value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Role</label><select value={form.role} onChange={(e) => setForm((f) => ({ ...f, role: e.target.value as InternalAdminRole }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"><option value="super_admin">super_admin</option><option value="support">support</option><option value="billing">billing</option><option value="content">content</option></select></div>
          <div><label className="mb-1 block font-semibold">Status</label><select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"><option>Active</option><option>Invited</option><option>Suspended</option></select></div>
        </div>
        <div className="mt-4 flex justify-end gap-2"><button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700">Cancel</button><button type="button" onClick={() => void save()} className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white">Save</button></div>
      </AdminModal>
    </div>
  );
}
