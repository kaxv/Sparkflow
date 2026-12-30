'use client';

import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  Plus,
  Save,
  Shield,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { CustomSelect } from './CustomSelect';

export type WorkspaceRole = 'owner' | 'admin' | 'member' | 'viewer';

export interface TeamMemberItem {
  id: string;
  owner_id: string;
  name: string;
  email: string;
  role: WorkspaceRole;
  status: 'Active' | 'Invited';
  last_active_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface WorkspaceItem {
  id: string;
  owner_id: string;
  name: string;
  type: 'Personal' | 'Team';
  created_at: string;
  updated_at: string;
}

export interface OrgSettingsItem {
  owner_id: string;
  org_name: string;
  timezone: string;
  date_format: string;
  data_residency: string;
  currency: 'INR' | 'USD';
  retention_days: number;
  enforce_2fa: boolean;
  sso_enabled: boolean;
  devices_module_enabled: boolean;
  updated_at: string;
}

const ROLE_OPTIONS: { value: WorkspaceRole; label: string; description?: string }[] = [
  { value: 'admin', label: 'Admin', description: 'Manage scenarios, members & connections' },
  { value: 'member', label: 'Member', description: 'Create & run scenarios (no billing)' },
  { value: 'viewer', label: 'Viewer', description: 'Read-only access to scenarios & logs' },
];

export function TeamClient({
  userId,
  ownerName,
  ownerEmail,
  initialMembers,
  initialWorkspaces,
  initialOrgSettings,
}: {
  userId: string;
  ownerName: string;
  ownerEmail: string;
  initialMembers: TeamMemberItem[];
  initialWorkspaces: WorkspaceItem[];
  initialOrgSettings: OrgSettingsItem;
}) {
  const [tab, setTab] = useState<'members' | 'roles' | 'workspaces' | 'general' | 'sso'>('members');
  const [members, setMembers] = useState<TeamMemberItem[]>(initialMembers);
  const [workspaces, setWorkspaces] = useState<WorkspaceItem[]>(initialWorkspaces);
  const [orgSettings, setOrgSettings] = useState<OrgSettingsItem>(initialOrgSettings);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<WorkspaceRole>('member');

  const [wsName, setWsName] = useState('');
  const [wsType, setWsType] = useState<'Personal' | 'Team'>('Team');

  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const showToast = (kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text });
    setTimeout(() => setToast(null), 2600);
  };

  // Real-time Firestore listeners
  useEffect(() => {
    if (!userId) return;
    let active = true;
    const unsubs: (() => void)[] = [];

    void (async () => {
      try {
        const [{ collection, doc, onSnapshot, query, where }, { getFirebaseDb }] = await Promise.all([
          import('firebase/firestore'),
          import('@/lib/firebase/client'),
        ]);
        if (!active) return;
        const db = getFirebaseDb();

        unsubs.push(
          onSnapshot(
            query(collection(db, 'team_members'), where('owner_id', '==', userId)),
            (snap) => {
              if (!active) return;
              const rows: TeamMemberItem[] = [];
              snap.forEach((d) =>
                rows.push({ ...(d.data() as Omit<TeamMemberItem, 'id'>), id: d.id })
              );
              rows.sort(
                (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
              );
              setMembers(rows);
            },
            () => {}
          )
        );

        unsubs.push(
          onSnapshot(
            query(collection(db, 'workspaces'), where('owner_id', '==', userId)),
            (snap) => {
              if (!active) return;
              const rows: WorkspaceItem[] = [];
              snap.forEach((d) =>
                rows.push({ ...(d.data() as Omit<WorkspaceItem, 'id'>), id: d.id })
              );
              rows.sort(
                (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
              );
              setWorkspaces(rows);
            },
            () => {}
          )
        );

        unsubs.push(
          onSnapshot(
            doc(db, 'org_settings', userId),
            (snap) => {
              if (!active || !snap.exists()) return;
              setOrgSettings(snap.data() as OrgSettingsItem);
            },
            () => {}
          )
        );
      } catch {}
    })();

    return () => {
      active = false;
      for (const u of unsubs) u();
    };
  }, [userId]);

  async function sendInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!inviteEmail.trim() || !inviteEmail.includes('@')) {
      showToast('err', 'Enter a valid email address');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/team', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'member',
          email: inviteEmail.trim(),
          name: inviteName.trim() || inviteEmail.split('@')[0],
          role: inviteRole,
        }),
      });
      if (res.ok) {
        const created = (await res.json()) as TeamMemberItem;
        setMembers((prev) => [created, ...prev]);
        setInviteEmail('');
        setInviteName('');
        setInviteOpen(false);
        showToast('ok', `Invited ${created.email}`);
      } else {
        showToast('err', 'Failed to send invite');
      }
    } finally {
      setSaving(false);
    }
  }

  async function changeRole(m: TeamMemberItem, nextRole: WorkspaceRole) {
    const res = await fetch('/api/team', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'member', id: m.id, role: nextRole }),
    });
    if (res.ok) {
      setMembers((prev) => prev.map((x) => (x.id === m.id ? { ...x, role: nextRole } : x)));
      showToast('ok', `${m.email} updated to ${nextRole}`);
    }
  }

  async function revokeMember(id: string) {
    const res = await fetch(`/api/team?kind=member&id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      setMembers((prev) => prev.filter((x) => x.id !== id));
      showToast('ok', 'Member removed');
    }
  }

  async function createWorkspace(e: React.FormEvent) {
    e.preventDefault();
    if (!wsName.trim()) return;
    setSaving(true);
    try {
      const res = await fetch('/api/team', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'workspace', name: wsName.trim(), type: wsType }),
      });
      if (res.ok) {
        const created = (await res.json()) as WorkspaceItem;
        setWorkspaces((prev) => [created, ...prev]);
        setWsName('');
        showToast('ok', `Created workspace "${created.name}"`);
      }
    } finally {
      setSaving(false);
    }
  }

  async function deleteWorkspace(id: string) {
    const res = await fetch(`/api/team?kind=workspace&id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      setWorkspaces((prev) => prev.filter((x) => x.id !== id));
      showToast('ok', 'Workspace deleted');
    }
  }

  async function saveOrgSettings() {
    setSaving(true);
    try {
      const res = await fetch('/api/team', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'org_settings', orgSettings }),
      });
      if (res.ok) {
        const saved = (await res.json()) as OrgSettingsItem;
        setOrgSettings(saved);
        showToast('ok', 'Organisation settings saved to Firestore!');
      } else {
        showToast('err', 'Failed to save settings');
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap gap-1.5">
          {([
            ['members', 'Members'],
            ['roles', 'Roles & Permissions'],
            ['workspaces', 'Teams / Workspaces'],
            ['general', 'General Settings'],
            ['sso', 'SSO & Security'],
          ] as const).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                tab === k
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
        {toast && (
          <span
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold ${
              toast.kind === 'ok' ? 'bg-emerald-500/10 text-emerald-600' : 'bg-rose-500/10 text-rose-500'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" /> {toast.text}
          </span>
        )}
      </div>

      {/* MEMBERS TAB */}
      {tab === 'members' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold">Workspace Members ({members.length + 1})</h2>
              <p className="text-xs text-slate-500">Real-time Firestore members · Zero dummy users.</p>
            </div>
            <button
              type="button"
              onClick={() => setInviteOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
            >
              <UserPlus className="h-3.5 w-3.5" /> Invite Member
            </button>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
                <tr>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {/* Real logged-in Owner */}
                <tr>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-xs font-bold text-white">
                        {(ownerName || ownerEmail)[0]?.toUpperCase()}
                      </span>
                      <div>
                        <p className="font-bold">{ownerName} (You)</p>
                        <p className="text-[11px] text-slate-400">{ownerEmail}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-indigo-600 dark:text-indigo-300">
                      Owner
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-600">
                      Active
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right text-[11px] text-slate-400">—</td>
                </tr>

                {members.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-700 text-xs font-bold text-white">
                          {(m.name || m.email)[0]?.toUpperCase()}
                        </span>
                        <div>
                          <p className="font-bold">{m.name}</p>
                          <p className="text-[11px] text-slate-400">{m.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="w-44 px-4 py-3">
                      <CustomSelect
                        compact
                        value={m.role}
                        onChange={(r) => void changeRole(m, r as WorkspaceRole)}
                        options={ROLE_OPTIONS}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          m.status === 'Active'
                            ? 'bg-emerald-500/15 text-emerald-600'
                            : 'bg-amber-500/15 text-amber-600'
                        }`}
                      >
                        {m.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => void revokeMember(m.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[10px] font-semibold text-rose-500 dark:border-slate-700"
                      >
                        <Trash2 className="h-3 w-3" /> Revoke
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ROLES MATRIX TAB */}
      {tab === 'roles' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-bold">
            <Shield className="h-4 w-4 text-indigo-500" /> Role-Based Access Control (RBAC) Matrix
          </h2>
          <table className="w-full min-w-[540px] text-left text-xs">
            <thead className="border-b border-slate-100 text-[10px] uppercase text-slate-400 dark:border-slate-800">
              <tr>
                <th className="py-2">Permission</th>
                <th className="py-2">Owner</th>
                <th className="py-2">Admin</th>
                <th className="py-2">Member</th>
                <th className="py-2">Viewer</th>
              </tr>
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
                <tr key={perm}>
                  <td className="py-2.5 font-medium">{perm}</td>
                  {[o, a, m, v].map((val, i) => (
                    <td key={i} className={`py-2.5 font-bold ${val === 'Yes' ? 'text-emerald-500' : 'text-slate-400'}`}>
                      {val}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* WORKSPACES TAB */}
      {tab === 'workspaces' && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => void createWorkspace(e)}
            className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <input
              value={wsName}
              onChange={(e) => setWsName(e.target.value)}
              placeholder="New workspace name..."
              className="min-w-[200px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <div className="w-36">
              <CustomSelect compact value={wsType} onChange={(v) => setWsType(v as 'Personal' | 'Team')} options={['Personal', 'Team']} />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" /> Add Workspace
            </button>
          </form>

          {workspaces.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-400 dark:border-slate-700 dark:bg-slate-900">
              Abhi koi extra workspace create nahi hua hai.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {workspaces.map((w) => (
                <div key={w.id} className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center gap-2.5">
                    <Users className="h-5 w-5 text-indigo-500" />
                    <div>
                      <h3 className="text-sm font-bold">{w.name}</h3>
                      <p className="text-[11px] text-slate-400">{w.type}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void deleteWorkspace(w.id)}
                    className="rounded-lg border border-slate-200 p-1.5 text-rose-500 dark:border-slate-700"
                    title="Delete workspace"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* GENERAL SETTINGS TAB */}
      {tab === 'general' && (
        <div className="max-w-2xl space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <label className="mb-1 block text-xs font-semibold">Organisation Name</label>
            <input
              value={orgSettings.org_name}
              onChange={(e) => setOrgSettings((o) => ({ ...o, org_name: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Default Timezone</label>
              <CustomSelect
                compact
                value={orgSettings.timezone}
                onChange={(v) => setOrgSettings((o) => ({ ...o, timezone: v }))}
                options={['Asia/Kolkata', 'America/New_York', 'Europe/London', 'UTC']}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Date Format</label>
              <CustomSelect
                compact
                value={orgSettings.date_format}
                onChange={(v) => setOrgSettings((o) => ({ ...o, date_format: v }))}
                options={['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD']}
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Data Residency</label>
              <CustomSelect
                compact
                value={orgSettings.data_residency}
                onChange={(v) => setOrgSettings((o) => ({ ...o, data_residency: v }))}
                options={['ap-south-1 (Mumbai, India)', 'us-east-1 (Virginia, US)', 'eu-central-1 (Frankfurt, EU)']}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Billing Currency</label>
              <CustomSelect
                compact
                value={orgSettings.currency}
                onChange={(v) => setOrgSettings((o) => ({ ...o, currency: v as 'INR' | 'USD' }))}
                options={[{ value: 'INR', label: 'INR (₹) + GST' }, { value: 'USD', label: 'USD ($)' }]}
              />
            </div>
          </div>
          <div>
            <label className="mb-1 flex justify-between text-xs font-semibold">
              <span>Execution Data Retention</span>
              <span>{orgSettings.retention_days} days</span>
            </label>
            <input
              type="range"
              min={7}
              max={180}
              value={orgSettings.retention_days}
              onChange={(e) => setOrgSettings((o) => ({ ...o, retention_days: Number(e.target.value) }))}
              className="w-full accent-indigo-600"
            />
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => void saveOrgSettings()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Save Settings
          </button>
        </div>
      )}

      {/* SSO & SECURITY TAB */}
      {tab === 'sso' && (
        <div className="max-w-2xl space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold">SSO &amp; Workspace Security</h2>
          <button
            type="button"
            onClick={() => setOrgSettings((o) => ({ ...o, enforce_2fa: !o.enforce_2fa }))}
            className="flex items-center gap-2 text-xs"
          >
            <span className={`h-4 w-7 rounded-full p-0.5 ${orgSettings.enforce_2fa ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'}`}>
              <span className={`block h-3 w-3 rounded-full bg-white transition-transform ${orgSettings.enforce_2fa ? 'translate-x-3' : 'translate-x-0'}`} />
            </span>
            Enforce 2FA / MFA for all workspace members
          </button>
          <button
            type="button"
            onClick={() => setOrgSettings((o) => ({ ...o, sso_enabled: !o.sso_enabled }))}
            className="flex items-center gap-2 text-xs"
          >
            <span className={`h-4 w-7 rounded-full p-0.5 ${orgSettings.sso_enabled ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'}`}>
              <span className={`block h-3 w-3 rounded-full bg-white transition-transform ${orgSettings.sso_enabled ? 'translate-x-3' : 'translate-x-0'}`} />
            </span>
            Enable SAML 2.0 / OIDC Single Sign-On
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void saveOrgSettings()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Save Security Settings
          </button>
        </div>
      )}

      {/* Invite Member Modal */}
      {inviteOpen && (
        <div
          className="fixed inset-0 z-[105] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setInviteOpen(false);
          }}
        >
          <form
            onSubmit={(e) => void sendInvite(e)}
            className="w-full max-w-md space-y-3 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">Invite Team Member</h3>
              <button type="button" onClick={() => setInviteOpen(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            <input
              autoFocus
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="member@example.com *"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
              placeholder="Display name (optional)"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <CustomSelect
              compact
              value={inviteRole}
              onChange={(v) => setInviteRole(v as WorkspaceRole)}
              options={ROLE_OPTIONS}
            />
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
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
                Send Invite
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
