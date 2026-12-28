'use client';
import { useEffect, useState } from 'react';
import { Bell, Mail, Save, Send } from 'lucide-react';
import type { AlertChannel, EmailProviderType, ExecutionLog, UserAlertSettings } from '@/lib/types';
import { CustomSelect } from './CustomSelect';

const APPS_SCRIPT_SNIPPET = `function doPost(e) {
  var d = JSON.parse(e.postData.contents);
  GmailApp.sendEmail(d.to, d.subject, d.body);
  return ContentService.createTextOutput(JSON.stringify({ ok: true }))
    .setMimeType(ContentService.MimeType.JSON);
}`;

export function AlertsClient({ userEmail }: { userEmail: string }) {
  const [channel, setChannel] = useState<AlertChannel>('none');
  const [autoPause, setAutoPause] = useState(true);
  const [botToken, setBotToken] = useState('');
  const [chatId, setChatId] = useState('');
  const [threadId, setThreadId] = useState('');
  const [emailProvider, setEmailProvider] = useState<EmailProviderType>('gmail');
  const [gmailUser, setGmailUser] = useState(userEmail);
  const [gmailPass, setGmailPass] = useState('');
  const [relayUrl, setRelayUrl] = useState('');
  const [emailApiKey, setEmailApiKey] = useState('');
  const [emailFrom, setEmailFrom] = useState('');
  const [emailTo, setEmailTo] = useState(userEmail);
  const [alertLogs, setAlertLogs] = useState<ExecutionLog[]>([]);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    fetch('/api/settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { alert_settings?: UserAlertSettings; alert_logs?: ExecutionLog[] } | null) => {
        if (!d) return;
        const a = d.alert_settings;
        if (a) {
          setChannel(a.default_channel ?? 'none');
          setAutoPause(a.auto_pause_default ?? true);
          setBotToken(a.telegram_bot_token || '');
          setChatId(a.telegram_chat_id || '');
          setThreadId(a.telegram_thread_id || '');
          setEmailProvider(a.email_provider || 'gmail');
          if (a.gmail_user) setGmailUser(a.gmail_user);
          setGmailPass(a.gmail_app_password || '');
          setRelayUrl(a.gmail_relay_url || '');
          setEmailApiKey(a.email_api_key || '');
          setEmailFrom(a.email_from || '');
          if (a.email_to) setEmailTo(a.email_to);
        }
        setAlertLogs(d.alert_logs ?? []);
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
        alert_settings: {
          default_channel: channel,
          auto_pause_default: autoPause,
          telegram_bot_token: botToken,
          telegram_chat_id: chatId,
          telegram_thread_id: threadId,
          email_provider: emailProvider,
          gmail_user: gmailUser,
          gmail_app_password: gmailPass,
          gmail_relay_url: relayUrl,
          email_api_key: emailApiKey,
          email_from: emailFrom,
          email_to: emailTo,
        },
      }),
    });
    setSaving(false);
    setMsg(res.ok ? { kind: 'ok', text: 'Alert settings saved & encrypted!' } : { kind: 'err', text: 'Could not save settings.' });
  }

  async function sendTest(target: 'telegram' | 'email') {
    setTesting(target);
    setMsg(null);
    const res = await fetch('/api/alerts/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target }),
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; results?: { telegram?: string; email?: string } };
    setTesting(null);
    const val = target === 'telegram' ? data.results?.telegram : data.results?.email;
    setMsg(res.ok ? { kind: 'ok', text: `Test ${target} alert delivered (${val})!` } : { kind: 'err', text: `Test ${target} failed: ${val || 'Error'}` });
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-xl font-bold flex items-center gap-2"><Bell className="h-5 w-5 text-amber-500" /> Failure Alerts Center</h1>
        <p className="text-xs text-slate-500">Jab bhi koi automation fail hoga, Telegram ya aapke Personal Gmail (App Password) par instant alert jayega.</p>
      </div>

      {msg && (
        <div className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${msg.kind === 'ok' ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300' : 'border-rose-500/40 bg-rose-500/10 text-rose-500'}`}>
          {msg.text}
        </div>
      )}

      <form onSubmit={(e) => void save(e)} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] font-medium">Default Failure Alert Channel</label>
            <CustomSelect
              value={channel}
              onChange={(v) => setChannel(v as AlertChannel)}
              options={[
                { label: 'Disabled (No Alerts)', value: 'none' },
                { label: 'Telegram Only', value: 'telegram' },
                { label: 'Email Only (Personal Gmail / API)', value: 'email' },
                { label: 'Both (Telegram + Email)', value: 'both' },
              ]}
            />
          </div>
          <div className="flex items-center pt-5">
            <button type="button" onClick={() => setAutoPause((v) => !v)} className="flex items-center gap-2 text-xs font-medium">
              <span className={`h-5 w-9 rounded-full p-0.5 transition ${autoPause ? 'bg-rose-500' : 'bg-slate-300 dark:bg-slate-700'}`}>
                <span className={`block h-4 w-4 rounded-full bg-white transition-transform ${autoPause ? 'translate-x-4' : 'translate-x-0'}`} />
              </span>
              Auto-pause failed automation
            </button>
          </div>
        </div>

        {/* Telegram Section */}
        <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-sky-500 flex items-center gap-1.5"><Send className="h-3.5 w-3.5" /> Telegram Failure Alerts</h2>
            <button type="button" disabled={testing === 'telegram'} onClick={() => void sendTest('telegram')} className="rounded-lg border border-sky-500/40 bg-sky-500/10 px-2.5 py-1 text-[11px] font-semibold text-sky-600 dark:text-sky-300">
              {testing === 'telegram' ? 'Sending...' : 'Send Test Telegram'}
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <input type="password" value={botToken} onChange={(e) => setBotToken(e.target.value)} placeholder="Bot Token (Encrypted)" className="rounded-lg border px-3 py-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-950" />
            <input value={chatId} onChange={(e) => setChatId(e.target.value)} placeholder="-100... or t.me/c/ link" className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
            <input value={threadId} onChange={(e) => setThreadId(e.target.value)} placeholder="Topic ID (blank=General)" className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
          </div>
          <p className="text-[10px] text-slate-400">Tip: `https://t.me/c/3736021533/1` paste karne par system khud `-1003736021533` banata hai aur `thread_id=1` ignore kar deta hai.</p>
        </div>

        {/* Personal Gmail / Email Section */}
        <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-rose-500 flex items-center gap-1.5"><Mail className="h-3.5 w-3.5" /> Personal Gmail / Email Failure Alerts</h2>
            <button type="button" disabled={testing === 'email'} onClick={() => void sendTest('email')} className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-600 dark:text-rose-300">
              {testing === 'email' ? 'Sending...' : 'Send Test Email'}
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium">Email Method</label>
              <CustomSelect
                compact
                value={emailProvider}
                onChange={(v) => setEmailProvider(v as EmailProviderType)}
                options={[
                  { label: 'Personal Gmail (16-char App Password)', value: 'gmail', description: 'Connects smtp.gmail.com:465 via Workers socket' },
                  { label: 'Personal Gmail Apps Script Relay (HTTPS)', value: 'gmail_relay', description: 'Free HTTPS fallback using your Google account' },
                  { label: 'Resend API Key', value: 'resend' },
                  { label: 'Brevo API Key', value: 'brevo' },
                  { label: 'Use Admin Global Email Provider', value: 'system' },
                ]}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium">Receive Alerts At Email</label>
              <input type="email" value={emailTo} onChange={(e) => setEmailTo(e.target.value)} placeholder="yourname@gmail.com" className="w-full rounded-lg border px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950" />
            </div>
          </div>

          {emailProvider === 'gmail' && (
            <div className="space-y-2">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium">Your Gmail Address</label>
                  <input type="email" value={gmailUser} onChange={(e) => setGmailUser(e.target.value)} placeholder="you@gmail.com" className="w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium">16-Character Gmail App Password (Encrypted)</label>
                  <input type="password" value={gmailPass} onChange={(e) => setGmailPass(e.target.value)} placeholder="xxxx xxxx xxxx xxxx" className="w-full rounded-lg border px-3 py-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-950" />
                </div>
              </div>
              <p className="rounded-lg bg-slate-100 p-2.5 text-[11px] text-slate-600 dark:bg-slate-950 dark:text-slate-400">
                <b>Gmail App Password kaise banayein:</b> Google Account → Security → 2-Step Verification ON karein → <b>App passwords</b> search karke &ldquo;Sparkflow&rdquo; naam se 16-letter password generate karke upar paste karein (regular login password mat dalein). Agar Cloudflare IP par Gmail block dikhaye to upar dropdown se <b>Apps Script Relay</b> chunein.
              </p>
            </div>
          )}

          {emailProvider === 'gmail_relay' && (
            <div className="space-y-2">
              <input value={relayUrl} onChange={(e) => setRelayUrl(e.target.value)} placeholder="https://script.google.com/macros/s/.../exec" className="w-full rounded-lg border px-3 py-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-950" />
              <p className="text-[11px] text-slate-500">script.google.com par yeh code paste karke Web App (Anyone) deploy karein aur URL upar dalein:</p>
              <pre className="overflow-auto rounded-lg bg-slate-950 p-2.5 text-[10px] text-emerald-300">{APPS_SCRIPT_SNIPPET}</pre>
            </div>
          )}

          {(emailProvider === 'resend' || emailProvider === 'brevo') && (
            <div className="grid gap-3 sm:grid-cols-2">
              <input type="password" value={emailApiKey} onChange={(e) => setEmailApiKey(e.target.value)} placeholder="API Key (Encrypted)" className="rounded-lg border px-3 py-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-950" />
              <input type="email" value={emailFrom} onChange={(e) => setEmailFrom(e.target.value)} placeholder="Verified From Email" className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
            </div>
          )}
        </div>

        <button disabled={saving} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
          <Save className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save Alert Settings'}
        </button>
      </form>

      {/* Recent Alert Delivery Logs */}
      <div className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <h2 className="text-sm font-bold">Recent Failure Alerts History</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 uppercase text-slate-500 dark:bg-slate-800/50">
              <tr><th className="px-4 py-2.5">Workflow</th><th className="px-4 py-2.5">Time</th><th className="px-4 py-2.5">Alerts Sent</th><th className="px-4 py-2.5">Error</th></tr>
            </thead>
            <tbody className="divide-y dark:divide-slate-800">
              {alertLogs.map((l) => {
                const ar = (l.metadata?.alert_result ?? {}) as { telegram?: string; email?: string };
                return (
                  <tr key={l.id}>
                    <td className="px-4 py-2.5 font-medium">{l.workflow_name}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap text-slate-500">{new Date(l.created_at).toLocaleString()}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap">{[ar.telegram ? `TG: ${ar.telegram}` : '', ar.email ? `Email: ${ar.email}` : ''].filter(Boolean).join(' | ') || '—'}</td>
                    <td className="px-4 py-2.5 max-w-xs truncate text-rose-500">{l.error_message || '—'}</td>
                  </tr>
                );
              })}
              {alertLogs.length === 0 && (
                <tr><td colSpan={4} className="px-4 py-6 text-center text-slate-400">No failure alerts triggered yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
