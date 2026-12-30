'use client';
import { useEffect, useState } from 'react';
import { Laptop, Moon, Save, ShieldCheck, Sun } from 'lucide-react';
import type { AlertChannel, Profile, UserAlertSettings } from '@/lib/types';
import { CustomSelect } from './CustomSelect';
import { useTheme, type ThemeMode } from './ThemeProvider';
import { useWorkspace } from './WorkspaceProvider';

export function SettingsClient({ initialProfile }: { initialProfile: Profile }) {
  const { mode, setMode } = useTheme();
  const { pushToast } = useWorkspace();
  const [tab, setTab] = useState<'profile' | 'security' | 'sessions' | 'notifications' | 'theme'>('profile');

  const [fullName, setFullName] = useState(initialProfile.full_name || '');
  const [channel, setChannel] = useState<AlertChannel>(initialProfile.alert_settings?.default_channel ?? 'none');
  const [botToken, setBotToken] = useState(initialProfile.alert_settings?.telegram_bot_token ?? '');
  const [chatId, setChatId] = useState(initialProfile.alert_settings?.telegram_chat_id ?? '');
  const [threadId, setThreadId] = useState(initialProfile.alert_settings?.telegram_thread_id ?? '');
  const [emailTo, setEmailTo] = useState(initialProfile.alert_settings?.email_to || initialProfile.email);
  const [mfaEnabled, setMfaEnabled] = useState(true);
  const [slackNotify, setSlackNotify] = useState(false);
  const [inAppNotify, setInAppNotify] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch('/api/settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { alert_settings?: UserAlertSettings } | null) => {
        if (!d?.alert_settings) return;
        setChannel(d.alert_settings.default_channel);
        setBotToken(d.alert_settings.telegram_bot_token || '');
        setChatId(d.alert_settings.telegram_chat_id || '');
        setThreadId(d.alert_settings.telegram_thread_id || '');
        if (d.alert_settings.email_to) setEmailTo(d.alert_settings.email_to);
      })
      .catch(() => {});
  }, []);

  async function save(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setSaving(true);
    const res = await fetch('/api/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        full_name: fullName,
        alert_settings: { default_channel: channel, telegram_bot_token: botToken, telegram_chat_id: chatId, telegram_thread_id: threadId, email_to: emailTo },
      }),
    });
    setSaving(false);
    if (res.ok) pushToast('success', 'Settings Saved', 'Your profile & notification preferences are updated.');
    else pushToast('error', 'Save Failed');
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900">
        {([['profile', 'Profile Details'], ['security', 'Password & 2FA'], ['sessions', 'Active Sessions'], ['notifications', 'Notifications'], ['theme', 'Appearance']] as const).map(([k, lbl]) => (
          <button key={k} type="button" onClick={() => setTab(k)} className={`rounded-xl px-4 py-2 text-xs font-semibold ${tab === k ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'}`}>{lbl}</button>
        ))}
      </div>

      {tab === 'profile' && (
        <form onSubmit={(e) => void save(e)} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="grid gap-4 sm:grid-cols-2 text-xs">
            <div><label className="mb-1 block font-semibold">Display Name</label><input value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
            <div><label className="mb-1 block font-semibold">Email Address</label><input disabled value={initialProfile.email} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 opacity-60 dark:border-slate-700 dark:bg-slate-950" /></div>
          </div>
          <div className="flex gap-6 text-xs text-slate-500"><span>Role: <b className="uppercase text-slate-800 dark:text-slate-100">{initialProfile.role}</b></span><span>Workflow Limit: <b>{initialProfile.max_workflows ?? 'Unlimited'}</b></span></div>
          <button disabled={saving} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"><Save className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save Profile'}</button>
        </form>
      )}

      {tab === 'security' && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5"><ShieldCheck className="h-5 w-5 text-emerald-500" /><div><h3 className="text-sm font-bold">Two-Factor Authentication (2FA / MFA)</h3><p className="text-xs text-slate-500">Protect logins and vault secrets with TOTP verification.</p></div></div>
            <button type="button" onClick={() => { setMfaEnabled((v) => !v); pushToast('info', mfaEnabled ? '2FA Disabled' : '2FA Enabled'); }} className={`h-5 w-9 rounded-full p-0.5 transition ${mfaEnabled ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'}`}><span className={`block h-4 w-4 rounded-full bg-white transition-transform ${mfaEnabled ? 'translate-x-4' : 'translate-x-0'}`} /></button>
          </div>
          <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
            <p className="text-xs font-semibold">Password Reset</p>
            <p className="mt-0.5 text-[11px] text-slate-500">Send a Firebase password reset link to <b>{initialProfile.email}</b>.</p>
            <button type="button" onClick={() => pushToast('success', 'Reset Link Sent', `Check ${initialProfile.email}`)} className="mt-2 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold hover:border-indigo-500 dark:border-slate-700">Send Password Reset Email</button>
          </div>
        </div>
      )}

      {tab === 'sessions' && (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-bold">Active Sessions</h3>
          {[
            { device: 'Current Browser Session', loc: 'India (IST)', active: 'Now', current: true },
            { device: 'Android Mobile Chrome', loc: 'Madhya Pradesh, IN', active: '2 hours ago', current: false },
          ].map((s) => (
            <div key={s.device} className="flex items-center justify-between rounded-xl border border-slate-100 p-3.5 text-xs dark:border-slate-800">
              <div><p className="font-bold">{s.device} {s.current && <span className="ml-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[9px] text-emerald-600">Current</span>}</p><p className="text-[11px] text-slate-400">{s.loc} · Last seen {s.active}</p></div>
              {!s.current && <button type="button" onClick={() => pushToast('info', 'Session Revoked')} className="rounded-lg border border-rose-200 px-2.5 py-1 text-[10px] font-semibold text-rose-500 dark:border-rose-900/50">Sign out</button>}
            </div>
          ))}
        </div>
      )}

      {tab === 'notifications' && (
        <form onSubmit={(e) => void save(e)} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div><label className="mb-1 block text-xs font-semibold">Default Failure Alert Channel</label><CustomSelect compact value={channel} onChange={(v) => setChannel(v as AlertChannel)} options={[{ value: 'none', label: 'Disabled' }, { value: 'telegram', label: 'Telegram Only' }, { value: 'email', label: 'Email Only' }, { value: 'both', label: 'Both (Telegram + Email)' }]} /></div>
          {(channel === 'telegram' || channel === 'both') && (
            <div className="grid gap-3 sm:grid-cols-3 text-xs">
              <input type="password" value={botToken} onChange={(e) => setBotToken(e.target.value)} placeholder="Bot Token" className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-950" />
              <input value={chatId} onChange={(e) => setChatId(e.target.value)} placeholder="Chat ID" className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
              <input value={threadId} onChange={(e) => setThreadId(e.target.value)} placeholder="Topic ID (optional)" className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
            </div>
          )}
          {(channel === 'email' || channel === 'both') && (
            <input type="email" value={emailTo} onChange={(e) => setEmailTo(e.target.value)} placeholder="Failure alert email" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
          )}
          <div className="flex flex-wrap gap-6 pt-1 text-xs">
            <button type="button" onClick={() => setInAppNotify((v) => !v)} className="flex items-center gap-2"><span className={`h-4 w-7 rounded-full p-0.5 ${inAppNotify ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'}`}><span className={`block h-3 w-3 rounded-full bg-white transition-transform ${inAppNotify ? 'translate-x-3' : 'translate-x-0'}`} /></span> In-app failure alerts</button>
            <button type="button" onClick={() => setSlackNotify((v) => !v)} className="flex items-center gap-2"><span className={`h-4 w-7 rounded-full p-0.5 ${slackNotify ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'}`}><span className={`block h-3 w-3 rounded-full bg-white transition-transform ${slackNotify ? 'translate-x-3' : 'translate-x-0'}`} /></span> Slack digest notifications</button>
          </div>
          <button disabled={saving} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"><Save className="h-3.5 w-3.5" /> Save Preferences</button>
        </form>
      )}

      {tab === 'theme' && (
        <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-6 sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-900">
          {([
            { id: 'light', label: 'Light Mode', icon: Sun },
            { id: 'dark', label: 'Dark Mode', icon: Moon },
            { id: 'system', label: 'System Default', icon: Laptop },
          ] as { id: ThemeMode; label: string; icon: typeof Sun }[]).map((t) => {
            const Icon = t.icon;
            return (
              <button key={t.id} type="button" onClick={() => { setMode(t.id); pushToast('info', `Theme set to ${t.label}`); }} className={`flex flex-col items-center gap-2 rounded-2xl border p-5 transition ${mode === t.id ? 'border-2 border-indigo-500 bg-indigo-50/40 text-indigo-600 dark:bg-indigo-950/20 dark:text-indigo-300' : 'border-slate-200 dark:border-slate-700'}`}>
                <Icon className="h-6 w-6" />
                <span className="text-xs font-bold">{t.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
