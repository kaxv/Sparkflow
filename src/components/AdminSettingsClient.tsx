'use client';
import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { useAdmin } from './admin/AdminProvider';
import { AdminRazorpayCard } from './admin/AdminRazorpayCard';
import { CustomSelect } from './CustomSelect';

export function AdminSettingsClient() {
  const { recordAudit, pushToast } = useAdmin();
  const [allowSignups, setAllowSignups] = useState(true);
  const [maxUsers, setMaxUsers] = useState('');
  const [currentUserCount, setCurrentUserCount] = useState(0);
  const [inviteReq, setInviteReq] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const [allowedDomains, setAllowedDomains] = useState('');
  const [maxFileMb, setMaxFileMb] = useState(100);
  const [defaultLimit, setDefaultLimit] = useState('');
  const [autoPause, setAutoPause] = useState(true);
  const [emailProvider, setEmailProvider] = useState('none');
  const [gmailUser, setGmailUser] = useState('');
  const [gmailPass, setGmailPass] = useState('');
  const [relayUrl, setRelayUrl] = useState('');
  const [emailApiKey, setEmailApiKey] = useState('');
  const [emailFrom, setEmailFrom] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    fetch('/api/admin/settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        setAllowSignups(Boolean(d.allow_public_signups));
        setMaxUsers(d.max_registered_users ?? '');
        setCurrentUserCount(Number(d.current_user_count || 0));
        setInviteReq(Boolean(d.invite_code_required));
        setInviteCode(d.invite_code || '');
        setAllowedDomains(d.allowed_email_domains || '');
        setMaxFileMb(Number(d.max_file_size_mb ?? 100));
        setDefaultLimit(d.default_workflow_limit ?? '');
        setAutoPause(d.default_auto_pause_on_failure !== false);
        setEmailProvider(d.email_provider ?? 'none');
        setGmailUser(d.gmail_user || '');
        setGmailPass(d.gmail_app_password || '');
        setRelayUrl(d.gmail_relay_url || '');
        setEmailApiKey(d.email_api_key || '');
        setEmailFrom(d.email_from || '');
      })
      .catch(() => {});
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/admin/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        allow_public_signups: allowSignups,
        max_registered_users: maxUsers === '' ? null : Number(maxUsers),
        invite_code_required: inviteReq,
        invite_code: inviteCode,
        allowed_email_domains: allowedDomains,
        max_file_size_mb: maxFileMb,
        default_workflow_limit: defaultLimit === '' ? null : Number(defaultLimit),
        default_auto_pause_on_failure: autoPause,
        email_provider: emailProvider,
        gmail_user: gmailUser,
        gmail_app_password: gmailPass,
        gmail_relay_url: relayUrl,
        email_api_key: emailApiKey,
        email_from: emailFrom,
      }),
    });
    setMsg(res.ok ? 'System & security settings saved!' : 'Failed (Admin only).');
    if (res.ok) {
      recordAudit('system_settings.saved', 'system_settings/global', null, {
        allowSignups,
        maxUsers: maxUsers || 'Unlimited',
        emailProvider,
      });
      pushToast('success', 'System & Security Settings Saved');
    }
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={(e) => void save(e)}
        className="max-w-2xl space-y-5 rounded-2xl border bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <div>
          <h1 className="text-lg font-bold">System, Registration &amp; Email Settings</h1>
          <p className="text-xs text-slate-500">
            Current registered users: <b>{currentUserCount}</b> / <b>{maxUsers || 'Unlimited'}</b>
          </p>
        </div>

        {/* Registration Control */}
        <div className="space-y-3 border-t pt-4 dark:border-slate-800">
          <h2 className="text-xs font-bold uppercase tracking-wider text-amber-500">
            User Registration Controls
          </h2>
          <div className="flex flex-wrap gap-6">
            <button
              type="button"
              onClick={() => setAllowSignups((v) => !v)}
              className="flex items-center gap-2 text-xs"
            >
              <span className={`h-4 w-7 rounded-full p-0.5 ${allowSignups ? 'bg-emerald-500' : 'bg-slate-400'}`}>
                <span
                  className={`block h-3 w-3 rounded-full bg-white transition-transform ${
                    allowSignups ? 'translate-x-3' : 'translate-x-0'
                  }`}
                />
              </span>
              Allow public signups
            </button>
            <button
              type="button"
              onClick={() => setInviteReq((v) => !v)}
              className="flex items-center gap-2 text-xs"
            >
              <span className={`h-4 w-7 rounded-full p-0.5 ${inviteReq ? 'bg-indigo-600' : 'bg-slate-400'}`}>
                <span
                  className={`block h-3 w-3 rounded-full bg-white transition-transform ${
                    inviteReq ? 'translate-x-3' : 'translate-x-0'
                  }`}
                />
              </span>
              Require invite code
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-[11px] font-medium">
                Max Total Registered Users (blank = Unlimited)
              </label>
              <input
                type="number"
                min={1}
                value={maxUsers}
                onChange={(e) => setMaxUsers(e.target.value)}
                placeholder="e.g. 1 (owner only) or 10"
                className="mt-1 w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="text-[11px] font-medium">Default Workflows Limit per User</label>
              <input
                type="number"
                min={1}
                value={defaultLimit}
                onChange={(e) => setDefaultLimit(e.target.value)}
                placeholder="Unlimited"
                className="mt-1 w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            {inviteReq && (
              <div>
                <label className="text-[11px] font-medium">Invite Code Secret</label>
                <input
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  placeholder="SPARK2026"
                  className="mt-1 w-full rounded-lg border px-3 py-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            )}
            <div>
              <label className="text-[11px] font-medium">Allowed Email Domains (optional)</label>
              <input
                value={allowedDomains}
                onChange={(e) => setAllowedDomains(e.target.value)}
                placeholder="gmail.com, mycompany.com"
                className="mt-1 w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>
        </div>

        {/* Execution Limits */}
        <div className="space-y-3 border-t pt-4 dark:border-slate-800">
          <h2 className="text-xs font-bold uppercase tracking-wider text-sky-500">
            Execution Limits
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 items-center">
            <div>
              <label className="text-[11px] font-medium">Max Download File Size (MB)</label>
              <input
                type="number"
                value={maxFileMb}
                onChange={(e) => setMaxFileMb(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <button
              type="button"
              onClick={() => setAutoPause((v) => !v)}
              className="flex items-center gap-2 text-xs pt-4"
            >
              <span className={`h-4 w-7 rounded-full p-0.5 ${autoPause ? 'bg-rose-500' : 'bg-slate-400'}`}>
                <span
                  className={`block h-3 w-3 rounded-full bg-white transition-transform ${
                    autoPause ? 'translate-x-3' : 'translate-x-0'
                  }`}
                />
              </span>
              Default auto-pause on failure
            </button>
          </div>
        </div>

        {/* Global Email Alert Provider */}
        <div className="space-y-3 border-t pt-4 dark:border-slate-800">
          <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-500">
            Global Email Alert Provider
          </h2>
          <CustomSelect
            compact
            value={emailProvider}
            onChange={setEmailProvider}
            options={[
              { label: 'Disabled', value: 'none' },
              { label: 'Personal Gmail (App Password, SMTPS 465)', value: 'gmail' },
              { label: 'Gmail Apps Script Relay (HTTPS)', value: 'gmail_relay' },
              { label: 'Resend API', value: 'resend' },
              { label: 'Brevo API', value: 'brevo' },
            ]}
          />
          {emailProvider === 'gmail' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="email"
                value={gmailUser}
                onChange={(e) => setGmailUser(e.target.value)}
                placeholder="you@gmail.com"
                className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                type="password"
                value={gmailPass}
                onChange={(e) => setGmailPass(e.target.value)}
                placeholder="16-char Gmail App Password"
                className="rounded-lg border px-3 py-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          )}
          {emailProvider === 'gmail_relay' && (
            <input
              value={relayUrl}
              onChange={(e) => setRelayUrl(e.target.value)}
              placeholder="https://script.google.com/macros/s/.../exec"
              className="w-full rounded-lg border px-3 py-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-950"
            />
          )}
          {(emailProvider === 'resend' || emailProvider === 'brevo') && (
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="password"
                value={emailApiKey}
                onChange={(e) => setEmailApiKey(e.target.value)}
                placeholder="API Key (Encrypted)"
                className="rounded-lg border px-3 py-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                type="email"
                value={emailFrom}
                onChange={(e) => setEmailFrom(e.target.value)}
                placeholder="alerts@yourdomain.com"
                className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          )}
        </div>

        <div className="flex items-center gap-3">
          <button className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-5 py-2 text-xs font-semibold text-white hover:bg-amber-600">
            <Save className="h-3.5 w-3.5" /> Save Settings
          </button>
          {msg && <p className="text-xs text-emerald-500">{msg}</p>}
        </div>
      </form>

      {/* Razorpay Payment Gateway Settings (Admin-Controlled) */}
      <AdminRazorpayCard />
    </div>
  );
}
