'use client';
import { useState } from 'react';
import { Plus, Save, Shield, Trash2, UserPlus, Users, X } from 'lucide-react';
import type { TeamMemberRecord, WorkspaceRole } from '@/lib/workspace-types';
import { CustomSelect } from './CustomSelect';
import { useWorkspace } from './WorkspaceProvider';

const ROLE_OPTIONS: { value: WorkspaceRole; label: string; description?: string }[] = [
  { value: 'owner', label: 'Owner', description: 'Full billing, security & admin access' },
  { value: 'admin', label: 'Admin', description: 'Manage scenarios, members & connections' },
  { value: 'member', label: 'Member', description: 'Create & run scenarios (no billing)' },
  { value: 'viewer', label: 'Viewer', description: 'Read-only access to scenarios & logs' },
];

export function TeamClient() {
  const { members, workspaces, orgSettings, updateState, pushToast, addAuditLog, createWorkspace, userRole } = useWorkspace();
  const [tab, setTab] = useState<'members' | 'roles' | 'workspaces' | 'general' | 'sso'>('members');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmails, setInviteEmails] = useState('');
  const [inviteRole, setInviteRole] = useState<WorkspaceRole>('member');
  const [wsName, setWsName] = useState('');
  const [wsType, setWsType] = useState<'Personal' | 'Team'>('Team');
  const [draftOrg, setDraftOrg] = useState(orgSettings);

  const canManage = userRole === 'owner' || userRole === 'admin';

  function sendInvites(e: React.FormEvent) {
    e.preventDefault();
    const list = inviteEmails.split(/[\n,;]+/).map((s) => s.trim()).filter((s) => s.includes('@'));
    if (list.length === 0) { pushToast('error', 'Enter at least one valid email'); return; }
    const newMembers: TeamMemberRecord[] = list.map((email, idx) => ({
      id: `m_${Date.now()}_${idx}`, name: email.split('@')[0], email, role: inviteRole,
      lastActive: 'Invited', status: 'Invited', avatarColor: '#6366f1',
    }));
    updateState((p) => ({ ...p, members: [...p.members, ...newMembers] }));
    setInviteEmails(''); setInviteOpen(false);
    pushToast('success', `${newMembers.length} Invite(s) Sent`);
  }

  function changeRole(m: TeamMemberRecord, nextRole: WorkspaceRole) {
    updateState((p) => ({ ...p, members: p.members.map((x) => (x.id === m.id ? { ...x, role: nextRole } : x)) }));
    addAuditLog('member.role_changed', m.email, `Changed role to ${nextRole}.`);
    pushToast('success', 'Role Updated', `${m.email} is now ${nextRole}.`);
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900">
        {([['members', 'Members'], ['roles', 'Roles & Permissions'], ['workspaces', 'Teams / Workspaces'], ['general', 'General Settings'], ['sso', 'SSO & Security']] as const).map(([k, lbl]) => (
          <button key={k} type="button" onClick={() => setTab(k)} className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${tab === k ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'}`}>{lbl}</button>
        ))}
      </div>

      {tab === 'members' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold">Workspace Members ({members.length})</h2>
            {canManage && <button type="button" onClick={() => setInviteOpen(true)} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"><UserPlus className="h-3.5 w-3.5" /> Invite members</button>}
          </div>
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
                <tr><th className="px-4 py-3">Member</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Last Active</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Actions</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {members.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 items-center justify-center rounded-xl text-xs font-bold text-white" style={{ backgroundColor: m.avatarColor }}>{m.name[0]?.toUpperCase()}</span>
                        <div><p className="font-bold">{m.name}</p><p className="text-[11px] text-slate-400">{m.email}</p></div>
                      </div>
                    </td>
                    <td className="w-40 px-4 py-3">
                      {canManage && m.role !== 'owner' ? (
                        <CustomSelect compact value={m.role} onChange={(r) => changeRole(m, r as WorkspaceRole)} options={ROLE_OPTIONS.filter((r) => r.value !== 'owner')} />
                      ) : <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-indigo-600 dark:text-indigo-300">{m.role}</span>}
                    </td>
                    <td className="px-4 py-3 text-slate-500">{m.lastActive}</td>
                    <td className="px-4 py-3"><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${m.status === 'Active' ? 'bg-emerald-500/15 text-emerald-600' : 'bg-amber-500/15 text-amber-600'}`}>{m.status}</span></td>
                    <td className="px-4 py-3">
                      {canManage && m.role !== 'owner' && (
                        <button type="button" onClick={() => { updateState((p) => ({ ...p, members: p.members.filter((x) => x.id !== m.id) })); pushToast('info', 'Member Revoked', m.email); }} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[10px] font-semibold text-rose-500 dark:border-slate-700"><Trash2 className="h-3 w-3" /> Revoke</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'roles' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-bold"><Shield className="h-4 w-4 text-indigo-500" /> Role-Based Access Control (RBAC) Matrix</h2>
          <table className="w-full min-w-[540px] text-left text-xs">
            <thead className="border-b border-slate-100 text-[10px] uppercase text-slate-400 dark:border-slate-800">
              <tr><th className="py-2">Permission</th><th className="py-2">Owner</th><th className="py-2">Admin</th><th className="py-2">Member</th><th className="py-2">Viewer</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {[
                ['View Scenarios & Logs', 'Yes', 'Yes', 'Yes', 'Yes'],
                ['Create / Edit Scenarios', 'Yes', 'Yes', 'Yes', 'No'],
                ['Manage Webhooks & Data Stores', 'Yes', 'Yes', 'Yes', 'No'],
                ['Reveal Vault Secrets', 'Yes', 'Yes', 'No', 'No'],
                ['Manage Members & Roles', 'Yes', 'Yes', 'No', 'No'],
                ['Subscription, Billing & SSO', 'Yes', 'No', 'No', 'No'],
              ].map(([perm, o, a, m, v]) => (
                <tr key={perm}><td className="py-2.5 font-medium">{perm}</td>{[o, a, m, v].map((val, i) => <td key={i} className={`py-2.5 font-bold ${val === 'Yes' ? 'text-emerald-500' : 'text-slate-400'}`}>{val}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'workspaces' && (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {workspaces.map((w) => (
              <div key={w.id} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between"><div className="flex items-center gap-2.5"><Users className="h-5 w-5 text-indigo-500" /><h3 className="text-sm font-bold">{w.name}</h3></div><span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-[10px] font-bold text-indigo-600">{w.plan}</span></div>
                <p className="mt-2 text-xs text-slate-500">{w.type} · {w.membersCount} member(s) · {w.operationsUsed.toLocaleString()} / {w.operationsLimit.toLocaleString()} ops</p>
              </div>
            ))}
          </div>
          {canManage && (
            <form onSubmit={(e) => { e.preventDefault(); if (!wsName.trim()) return; createWorkspace(wsName, wsType); setWsName(''); }} className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <input value={wsName} onChange={(e) => setWsName(e.target.value)} placeholder="New workspace name..." className="min-w-[200px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
              <div className="w-36"><CustomSelect compact value={wsType} onChange={(v) => setWsType(v as 'Personal' | 'Team')} options={['Personal', 'Team']} /></div>
              <button type="submit" className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"><Plus className="h-3.5 w-3.5" /> Add Workspace</button>
            </form>
          )}
        </div>
      )}

      {tab === 'general' && (
        <div className="max-w-2xl space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div><label className="mb-1 block text-xs font-semibold">Organisation Name</label><input value={draftOrg.orgName} onChange={(e) => setDraftOrg((o) => ({ ...o, orgName: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" /></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="mb-1 block text-xs font-semibold">Default Timezone</label><CustomSelect compact value={draftOrg.timezone} onChange={(v) => setDraftOrg((o) => ({ ...o, timezone: v }))} options={['Asia/Kolkata', 'America/New_York', 'Europe/London', 'UTC']} /></div>
            <div><label className="mb-1 block text-xs font-semibold">Date Format</label><CustomSelect compact value={draftOrg.dateFormat} onChange={(v) => setDraftOrg((o) => ({ ...o, dateFormat: v }))} options={['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD']} /></div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="mb-1 block text-xs font-semibold">Data Residency Region</label><CustomSelect compact value={draftOrg.dataResidency} onChange={(v) => setDraftOrg((o) => ({ ...o, dataResidency: v }))} options={['ap-south-1 (Mumbai, India)', 'us-east-1 (Virginia, US)', 'eu-central-1 (Frankfurt, EU)']} /></div>
            <div><label className="mb-1 block text-xs font-semibold">Billing Currency</label><CustomSelect compact value={draftOrg.currency} onChange={(v) => setDraftOrg((o) => ({ ...o, currency: v as 'INR' | 'USD' }))} options={[{ value: 'INR', label: 'INR (₹) + GST' }, { value: 'USD', label: 'USD ($)' }]} /></div>
          </div>
          <div>
            <label className="mb-1 flex justify-between text-xs font-semibold"><span>Execution Data Retention</span><span>{draftOrg.retentionDays} days</span></label>
            <input type="range" min={7} max={180} value={draftOrg.retentionDays} onChange={(e) => setDraftOrg((o) => ({ ...o, retentionDays: Number(e.target.value) }))} className="w-full accent-indigo-600" />
          </div>
          <button type="button" onClick={() => setDraftOrg((o) => ({ ...o, devicesModuleEnabled: !o.devicesModuleEnabled }))} className="flex items-center gap-2 text-xs">
            <span className={`h-4 w-7 rounded-full p-0.5 ${draftOrg.devicesModuleEnabled ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'}`}><span className={`block h-3 w-3 rounded-full bg-white transition-transform ${draftOrg.devicesModuleEnabled ? 'translate-x-3' : 'translate-x-0'}`} /></span>
            Enable optional Devices / Agents menu in sidebar
          </button>
          <button type="button" onClick={() => { updateState((p) => ({ ...p, orgSettings: draftOrg })); pushToast('success', 'Organisation Settings Saved'); }} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"><Save className="h-3.5 w-3.5" /> Save settings</button>
        </div>
      )}

      {tab === 'sso' && (
        <div className="max-w-2xl space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold">SSO &amp; Workspace Security</h2>
          <button type="button" onClick={() => updateState((p) => ({ ...p, orgSettings: { ...p.orgSettings, enforce2fa: !p.orgSettings.enforce2fa } }))} className="flex items-center gap-2 text-xs">
            <span className={`h-4 w-7 rounded-full p-0.5 ${orgSettings.enforce2fa ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'}`}><span className={`block h-3 w-3 rounded-full bg-white transition-transform ${orgSettings.enforce2fa ? 'translate-x-3' : 'translate-x-0'}`} /></span>
            Enforce 2FA / MFA for all workspace members
          </button>
          <button type="button" onClick={() => updateState((p) => ({ ...p, orgSettings: { ...p.orgSettings, ssoEnabled: !p.orgSettings.ssoEnabled } }))} className="flex items-center gap-2 text-xs">
            <span className={`h-4 w-7 rounded-full p-0.5 ${orgSettings.ssoEnabled ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'}`}><span className={`block h-3 w-3 rounded-full bg-white transition-transform ${orgSettings.ssoEnabled ? 'translate-x-3' : 'translate-x-0'}`} /></span>
            Enable SAML 2.0 / OIDC Single Sign-On (Enterprise)
          </button>
          <p className="text-[11px] text-slate-400">ACS URL: <code className="font-mono">https://sparkflow.app/api/auth/sso/callback</code></p>
        </div>
      )}

      {inviteOpen && (
        <div className="fixed inset-0 z-[105] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
          <form onSubmit={sendInvites} className="w-full max-w-md space-y-3 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
            <div className="flex justify-between"><h3 className="text-sm font-bold">Invite Team Members</h3><button type="button" onClick={() => setInviteOpen(false)}><X className="h-4 w-4 text-slate-400" /></button></div>
            <textarea rows={3} value={inviteEmails} onChange={(e) => setInviteEmails(e.target.value)} placeholder="Enter emails (comma or newline separated)..." className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-700 dark:bg-slate-950" />
            <CustomSelect compact value={inviteRole} onChange={(v) => setInviteRole(v as WorkspaceRole)} options={ROLE_OPTIONS.filter((r) => r.value !== 'owner')} />
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setInviteOpen(false)} className="rounded-xl border px-3 py-1.5 text-xs dark:border-slate-700">Cancel</button><button type="submit" className="rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white">Send Invites</button></div>
          </form>
        </div>
      )}
    </div>
  );
}
