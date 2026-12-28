'use client';
import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import type { AlertChannel, Profile, UserAlertSettings } from '@/lib/types';
import { CustomSelect } from './CustomSelect';

export function SettingsClient({ initialProfile }: { initialProfile: Profile }) {
  const [fullName, setFullName] = useState(initialProfile.full_name || '');
  const [channel, setChannel] = useState<AlertChannel>(
    initialProfile.alert_settings?.default_channel ?? 'none'
  );
  const [botToken, setBotToken] = useState(
    initialProfile.alert_settings?.telegram_bot_token ?? ''
  );
  const [chatId, setChatId] = useState(initialProfile.alert_settings?.telegram_chat_id ?? '');
  const [threadId, setThreadId] = useState(initialProfile.alert_settings?.telegram_thread_id ?? '');
  const [emailTo, setEmailTo] = useState(initialProfile.alert_settings?.email_to || initialProfile.email);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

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

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    const res = await fetch('/api/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        full_name: fullName,
        alert_settings: {
          default_channel: channel,
          telegram_bot_token: botToken,
          telegram_chat_id: chatId,
          telegram_thread_id: threadId,
          email_to: emailTo,
        },
      }),
    });
    setSaving(false);
    setMsg(res.ok ? 'Settings & alert preferences saved!' : 'Failed to save settings.');
  }

  return (
    <form onSubmit={(e) => void save(e)} className="max-w-2xl space-y-5">
      <h1 className="text-xl font-bold">Account &amp; Failure Alert Settings</h1>

      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 text-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="text-[11px] font-medium text-slate-500">Display Name</label>
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1 w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="text-[11px] font-medium text-slate-500">Email</label>
            <input
              disabled
              value={initialProfile.email}
              className="mt-1 w-full rounded-lg border px-3 py-2 text-xs opacity-60 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        </div>
        <div className="flex gap-6 pt-1 text-slate-500">
          <span>Role: <b className="uppercase text-slate-800 dark:text-slate-100">{initialProfile.role}</b></span>
          <span>Workflow Limit: <b className="text-slate-800 dark:text-slate-100">{initialProfile.max_workflows ?? 'Unlimited'}</b></span>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-sm font-bold">Default Failure Alert System</h2>
          <p className="text-xs text-slate-500">
            Jab koi automation fail hoga aur auto-pause hoga, tab in details par alert bheja jayega (Telegram token AES-256-GCM encrypted).
          </p>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium">Default Alert Channel</label>
          <CustomSelect
            value={channel}
            onChange={(v) => setChannel(v as AlertChannel)}
            options={[
              { label: 'Disabled (No Alerts)', value: 'none' },
              { label: 'Telegram Only', value: 'telegram' },
              { label: 'Email Only (Admin provider required)', value: 'email' },
              { label: 'Both (Telegram + Email)', value: 'both' },
            ]}
          />
        </div>

        {(channel === 'telegram' || channel === 'both') && (
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="text-[11px] font-medium">Bot Token (Encrypted)</label>
              <input
                type="password"
                value={botToken}
                onChange={(e) => setBotToken(e.target.value)}
                placeholder="123456:ABC..."
                className="mt-1 w-full rounded-lg border px-2.5 py-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="text-[11px] font-medium">Chat ID</label>
              <input
                value={chatId}
                onChange={(e) => setChatId(e.target.value)}
                placeholder="-1001234567890"
                className="mt-1 w-full rounded-lg border px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="text-[11px] font-medium">Thread/Topic ID</label>
              <input
                value={threadId}
                onChange={(e) => setThreadId(e.target.value)}
                placeholder="Optional (e.g. 2)"
                className="mt-1 w-full rounded-lg border px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>
        )}

        {(channel === 'email' || channel === 'both') && (
          <div>
            <label className="text-[11px] font-medium">Failure Alert Email</label>
            <input
              type="email"
              value={emailTo}
              onChange={(e) => setEmailTo(e.target.value)}
              className="mt-1 w-full rounded-lg border px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        )}

        <div className="flex items-center gap-3 pt-2">
          <button
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Saving…' : 'Save Settings'}
          </button>
          {msg && <span className="text-xs text-emerald-500">{msg}</span>}
        </div>
      </div>
    </form>
  );
}
