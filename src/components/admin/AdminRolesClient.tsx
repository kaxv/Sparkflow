'use client';
import { useState } from 'react';
import { Plus, Shield, Trash2 } from 'lucide-react';
import { ROLE_LABELS, ROLE_PERMISSIONS } from '@/lib/admin-seed';
import type { AdminPermission, InternalAdminRole } from '@/lib/admin-types';
import { useAdmin } from './AdminProvider';
import { CustomSelect } from '@/components/CustomSelect';

const MATRIX_ROWS: { label: string; perm: AdminPermission }[] = [
  { label: 'View Admin Overview', perm: 'overview.view' },
  { label: 'View System Health & Secrets Checklist', perm: 'health.view' },
  { label: 'Pause Global Cron / Control Incidents', perm: 'health.control' },
  { label: 'View Global Execution Logs', perm: 'logs.view' },
  { label: 'Purge Execution Logs', perm: 'logs.delete' },
  { label: 'Edit / Verify Users & Credits', perm: 'users.edit' },
  { label: 'Suspend / Ban / Delete Users', perm: 'users.ban' },
  { label: 'Audited Impersonation (Login as User)', perm: 'users.impersonate' },
  { label: 'Manage Modules & Connectors', perm: 'modules.manage' },
  { label: 'Manage Templates & CMS/SEO', perm: 'templates.manage' },
  { label: 'View Transactions & Issue Refunds', perm: 'transactions.refund' },
  { label: 'Manage Plans, Coupons & Quotas', perm: 'plans.manage' },
  { label: 'General Settings, Security & RBAC', perm: 'rbac.manage' },
];

export function AdminRolesClient() {
  const { staff, updateAdminState, recordAudit, pushToast } = useAdmin();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<InternalAdminRole>('support');

  function inviteStaff(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    updateAdminState((p) => ({
      ...p,
      staff: [...p.staff, { id: `st_${Date.now()}`, name: name.trim(), email: email.trim(), role, status: 'Invited', lastLogin: 'Never' }],
    }));
    recordAudit('rbac.staff_invited', email.trim(), null, { role });
    pushToast('success', `Staff invite added for ${email}`);
    setName(''); setEmail('');
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-6">
      <form onSubmit={inviteStaff} className="grid gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Staff Name" className="rounded-xl border px-3 py-1.5 text-xs sm:col-span-3 dark:border-slate-700 dark:bg-slate-950" />
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="staff@sparkflow.app" className="rounded-xl border px-3 py-1.5 text-xs sm:col-span-4 dark:border-slate-700 dark:bg-slate-950" />
        <div className="sm:col-span-3"><CustomSelect compact value={role} onChange={(v) => setRole(v as InternalAdminRole)} options={[{ value: 'super_admin', label: 'Super Admin' }, { value: 'support', label: 'Support Agent' }, { value: 'billing', label: 'Billing Manager' }, { value: 'content', label: 'Content Manager' }]} /></div>
        <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 sm:col-span-2"><Plus className="h-3.5 w-3.5" /> Add Staff</button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full min-w-[640px] text-left text-xs">
          <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
            <tr><th className="px-4 py-3">Staff Member</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Last Login</th><th className="px-4 py-3 text-right">Action</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {staff.map((s) => (
              <tr key={s.id}>
                <td className="px-4 py-2.5"><p className="font-bold">{s.name}</p><p className="text-[10px] text-slate-400">{s.email}</p></td>
                <td className="px-4 py-2.5 w-44">
                  <CustomSelect compact value={s.role} onChange={(v) => {
                    updateAdminState((p) => ({ ...p, staff: p.staff.map((x) => (x.id === s.id ? { ...x, role: v as InternalAdminRole } : x)) }));
                    recordAudit('rbac.role_changed', s.email, { role: s.role }, { role: v });
                  }} options={[{ value: 'super_admin', label: 'Super Admin' }, { value: 'support', label: 'Support Agent' }, { value: 'billing', label: 'Billing Manager' }, { value: 'content', label: 'Content Manager' }]} />
                </td>
                <td className="px-4 py-2.5"><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${s.status === 'Active' ? 'bg-emerald-500/15 text-emerald-600' : 'bg-amber-500/15 text-amber-600'}`}>{s.status}</span></td>
                <td className="px-4 py-2.5 text-slate-400">{s.lastLogin}</td>
                <td className="px-4 py-2.5 text-right">{s.role !== 'super_admin' && <button type="button" onClick={() => updateAdminState((p) => ({ ...p, staff: p.staff.filter((x) => x.id !== s.id) }))} className="text-rose-500"><Trash2 className="h-3.5 w-3.5" /></button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-bold"><Shield className="h-4 w-4 text-amber-500" /> Internal RBAC Permission Matrix</h3>
        <table className="w-full min-w-[600px] text-left text-xs">
          <thead className="border-b border-slate-100 text-[10px] uppercase text-slate-400 dark:border-slate-800">
            <tr><th className="py-2">Permission</th>{(['super_admin', 'support', 'billing', 'content'] as InternalAdminRole[]).map((r) => <th key={r} className="py-2 text-center">{ROLE_LABELS[r]}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {MATRIX_ROWS.map((row) => (
              <tr key={row.perm}>
                <td className="py-2 font-medium">{row.label}</td>
                {(['super_admin', 'support', 'billing', 'content'] as InternalAdminRole[]).map((r) => {
                  const ok = ROLE_PERMISSIONS[r].includes(row.perm);
                  return <td key={r} className={`py-2 text-center font-bold ${ok ? 'text-emerald-500' : 'text-slate-300 dark:text-slate-700'}`}>{ok ? 'Yes' : '—'}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
