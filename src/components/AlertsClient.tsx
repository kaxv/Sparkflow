'use client';

import { useEffect, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  RefreshCw,
  Save,
  Send,
  XCircle,
} from 'lucide-react';
import type { AlertChannel, EmailProviderType, ExecutionLog, UserAlertSettings } from '@/lib/types';
import { CustomSelect } from './CustomSelect';

const CHANNEL_OPTIONS = [
  { value: 'none', label: 'Disabled (No Alerts)' },
  { value: 'telegram', label: 'Telegram Bot Only' },
  { value: 'email', label: 'Email Only' },
  { value: 'both', label: 'Both (Telegram + Email)' },
];

const EMAIL_PROVIDER_OPTIONS = [
  { value: 'gmail', label: 'Gmail App Password (SMTPS 465)' },
  { value: 'gmail_relay', label: 'Gmail Apps Script Relay (HTTPS)' },
  { value: 'resend', label: 'Resend API' },
  { value: 'brevo', label: 'Brevo API' },
  { value: 'system', label: 'Use Admin Global Provider' },
];

export function AlertsClient({
  userId,
  initialSettings,
  initialLogs,
}: {
  userId: string;
  initialSettings: UserAlertSettings;
  initialLogs: ExecutionLog[];
}) {
  const [settings, setSettings] = useState<UserAlertSettings>(initialSettings);
  const [logs, setLogs] = useState<ExecutionLog[]>(initialLogs);
  const [showSecrets, setShowSecrets] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState<'telegram' | 'email' | 'both' | null>(null);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const showToast = (kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text });
    setTimeout(() => setToast(null), 3200);
  };

  // Real-time Firestore listener for alert settings & failure logs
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
            doc(db, 'profiles', userId),
            (snap) => {
              if (!active || !snap.exists()) return;
              const data = snap.data() as { alert_settings?: UserAlertSettings; email?: string };
              if (data.alert_settings) {
                setSettings((prev) => ({
                  ...prev,
                  ...data.alert_settings,
                  email_to: data.alert_settings?.email_to || prev.email_to || data.email || '',
                }));
              }
            },
            () => {}
          )
        );

        unsubs.push(
          onSnapshot(
            query(collection(db, 'execution_logs'), where('user_id', '==', userId)),
            (snap) => {
              if (!active) return;
              const rows: ExecutionLog[] = [];
snap.forEach((d) => {
  const raw = (d.data() || {}) as Partial<ExecutionLog>;
  rows.push({
    ...raw,
    id: d.id,
    workflow_id: raw.workflow_id ?? null,
    user_id: raw.user_id ?? '',
    workflow_name: raw.workflow_name ?? 'Unknown Workflow',
    status: raw.status ?? 'failed',
    file_size_bytes: Number(raw.file_size_bytes ?? 0) || 0,
    error_message: raw.error_message ?? null,
    fb_video_id: raw.fb_video_id ?? null,
    duration_ms: raw.duration_ms ?? null,
    created_at: raw.created_at ?? new Date(0).toISOString(),
  });
});
              setLogs(
                rows.filter((l) => l.status === 'failed' || Boolean(l.metadata?.alert_result)).slice(0, 20)
              );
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

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/alerts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (res.ok && data.ok) {
        showToast('ok', 'Alert channels saved in Firestore!');
      } else {
        showToast('err', data.error || 'Failed to save alert settings.');
      }
    } finally {
      setSaving(false);
    }
  }

  async function sendTest(target: 'telegram' | 'email' | 'both') {
    setTesting(target);
    try {
      const res = await fetch('/api/alerts/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        results?: { telegram?: string; email?: string };
      };
      if (res.ok && data.ok) {
        showToast('ok', `Test alert sent (${target})!`);
      } else {
        const msg = [data.results?.telegram, data.results?.email].filter(Boolean).join(' | ');
        showToast('err', msg || 'Test alert failed.');
      }
    } finally {
      setTesting(null);
    }
  }

  async function refresh() {
    const res = await fetch('/api/alerts');
    if (res.ok) {
      const data = (await res.json()) as {
        alert_settings: UserAlertSettings;
        alert_logs: ExecutionLog[];
      };
      setSettings(data.alert_settings);
      setLogs(data.alert_logs);
      showToast('ok', 'Synced with Firestore');
    }
  }

  const tgActive = settings.default_channel === 'telegram' || settings.default_channel === 'both';
  const emailActive = settings.default_channel === 'email' || settings.default_channel === 'both';

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <Bell className="h-4 w-4 text-indigo-500" /> Alert Channels
          </h2>
          <p className="text-xs text-slate-500">
            Real-time failure alerts via Telegram &amp; Email · Zero dummy data.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSecrets((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold hover:border-indigo-500 dark:border-slate-700"
          >
            {showSecrets ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {showSecrets ? 'Hide Tokens' : 'Show Tokens'}
          </button>
          <button
            type="button"
            onClick={() => void refresh()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold hover:border-indigo-500 dark:border-slate-700"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        </div>
      </div>

      {toast && (
        <div
          className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold ${
            toast.kind === 'ok'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-500'
          }`}
        >
          {toast.kind === 'ok' ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
          {toast.text}
        </div>
      )}

      <form
        onSubmit={(e) => void saveSettings(e)}
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="grid gap-4 sm:grid-cols-2 items-center">
          <div>
            <label className="mb-1 block text-xs font-semibold">Default Alert Channel</label>
            <CustomSelect
              compact
              value={settings.default_channel}
              onChange={(v) => setSettings((s) => ({ ...s, default_channel: v as AlertChannel }))}
              options={CHANNEL_OPTIONS}
            />
          </div>
          <label className="flex items-center gap-2 pt-4 text-xs font-medium">
            <input
              type="checkbox"
              checked={settings.auto_pause_default !== false}
              onChange={(e) => setSettings((s) => ({ ...s, auto_pause_default: e.target.checked }))}
              className="h-4 w-4 accent-indigo-600"
            />
            Auto-pause failing scenarios by default
          </label>
        </div>

        {/* Telegram Section */}
        {tgActive && (
          <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-500">
                <Send className="h-3.5 w-3.5" /> Telegram Bot Alerts
              </h3>
              <button
                type="button"
                disabled={testing !== null}
                onClick={() => void sendTest('telegram')}
                className="rounded-lg border border-sky-500/40 px-2.5 py-1 text-[11px] font-semibold text-sky-500 hover:bg-sky-500/10 disabled:opacity-40"
              >
                {testing === 'telegram' ? 'Sending...' : 'Send Test'}
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-3 text-xs">
              <div>
                <label className="mb-1 block text-[11px] font-medium">Bot Token</label>
                <input
                  type={showSecrets ? 'text' : 'password'}
                  value={settings.telegram_bot_token || ''}
                  onChange={(e) => setSettings((s) => ({ ...s, telegram_bot_token: e.target.value }))}
                  placeholder="123456:ABC-DEF..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium">Chat ID / Group Link</label>
                <input
                  value={settings.telegram_chat_id || ''}
                  onChange={(e) => setSettings((s) => ({ ...s, telegram_chat_id: e.target.value }))}
                  placeholder="-1001234567890"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium">Topic / Thread ID (optional)</label>
                <input
                  value={settings.telegram_thread_id || ''}
                  onChange={(e) => setSettings((s) => ({ ...s, telegram_thread_id: e.target.value }))}
                  placeholder="e.g. 42"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>
          </div>
        )}

        {/* Email Section */}
        {emailActive && (
          <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-500">
                <Mail className="h-3.5 w-3.5" /> Email Alerts
              </h3>
              <button
                type="button"
                disabled={testing !== null}
                onClick={() => void sendTest('email')}
                className="rounded-lg border border-emerald-500/40 px-2.5 py-1 text-[11px] font-semibold text-emerald-500 hover:bg-emerald-500/10 disabled:opacity-40"
              >
                {testing === 'email' ? 'Sending...' : 'Send Test'}
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 text-xs">
              <div>
                <label className="mb-1 block text-[11px] font-medium">Provider</label>
                <CustomSelect
                  compact
                  value={settings.email_provider || 'gmail'}
                  onChange={(v) => setSettings((s) => ({ ...s, email_provider: v as EmailProviderType }))}
                  options={EMAIL_PROVIDER_OPTIONS}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium">Recipient Email</label>
                <input
                  type="email"
                  value={settings.email_to || ''}
                  onChange={(e) => setSettings((s) => ({ ...s, email_to: e.target.value }))}
                  placeholder="alerts@yourdomain.com"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>

            {settings.email_provider === 'gmail' && (
              <div className="grid gap-3 sm:grid-cols-2 text-xs">
                <input
                  type="email"
                  value={settings.gmail_user || ''}
                  onChange={(e) => setSettings((s) => ({ ...s, gmail_user: e.target.value }))}
                  placeholder="you@gmail.com"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type={showSecrets ? 'text' : 'password'}
                  value={settings.gmail_app_password || ''}
                  onChange={(e) => setSettings((s) => ({ ...s, gmail_app_password: e.target.value }))}
                  placeholder="16-char Gmail App Password"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            )}

            {settings.email_provider === 'gmail_relay' && (
              <input
                value={settings.gmail_relay_url || ''}
                onChange={(e) => setSettings((s) => ({ ...s, gmail_relay_url: e.target.value }))}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            )}

            {(settings.email_provider === 'resend' || settings.email_provider === 'brevo') && (
              <div className="grid gap-3 sm:grid-cols-2 text-xs">
                <input
                  type={showSecrets ? 'text' : 'password'}
                  value={settings.email_api_key || ''}
                  onChange={(e) => setSettings((s) => ({ ...s, email_api_key: e.target.value }))}
                  placeholder="API Key"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="email"
                  value={settings.email_from || ''}
                  onChange={(e) => setSettings((s) => ({ ...s, email_from: e.target.value }))}
                  placeholder="from@yourdomain.com"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Save Alert Channels
          </button>
        </div>
      </form>

      {/* Real Failure / Alert History */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 px-5 py-3 dark:border-slate-800">
          <h3 className="text-sm font-bold">Recent Failure &amp; Alert Logs ({logs.length})</h3>
        </div>
        <table className="w-full min-w-[680px] text-left text-xs">
          <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
            <tr>
              <th className="px-4 py-3">Time</th>
              <th className="px-4 py-3">Scenario</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Error / Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-3 whitespace-nowrap text-[11px] text-slate-500">
                  {l.created_at ? new Date(l.created_at).toLocaleString('en-IN') : '—'}
                </td>
                <td className="px-4 py-3 font-semibold">{l.workflow_name}</td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-rose-500">
                    {l.status}
                  </span>
                </td>
                <td className="max-w-md truncate px-4 py-3 text-[11px] text-slate-500">
                  {l.error_message || '—'}
                </td>
              </tr>
            ))}
            {logs.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-10 text-center text-slate-400">
                  Abhi koi failure ya alert log record nahi hua hai.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
