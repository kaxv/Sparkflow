'use client';
import { useEffect, useState } from 'react';
import { CustomSelect } from './CustomSelect';

export function AdminSettingsClient() {
  const [siteName, setSiteName] = useState('Sparkflow');
  const [allowSignups, setAllowSignups] = useState(true);
  const [maxFileMb, setMaxFileMb] = useState(100);
  const [defaultLimit, setDefaultLimit] = useState('');
  const [emailProvider, setEmailProvider] = useState('none');
  const [emailApiKey, setEmailApiKey] = useState('');
  const [emailFrom, setEmailFrom] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    fetch('/api/admin/settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        setSiteName(data.site_name ?? 'Sparkflow');
        setAllowSignups(Boolean(data.allow_public_signups));
        setMaxFileMb(Number(data.max_file_size_mb ?? 100));
        setDefaultLimit(data.default_workflow_limit ?? '');
        setEmailProvider(data.email_provider ?? 'none');
        setEmailApiKey(data.email_api_key ?? '');
        setEmailFrom(data.email_from ?? '');
      })
      .catch(() => {});
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/admin/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        site_name: siteName,
        allow_public_signups: allowSignups,
        max_file_size_mb: maxFileMb,
        default_workflow_limit: defaultLimit === '' ? null : Number(defaultLimit),
        email_provider: emailProvider,
        email_api_key: emailApiKey,
        email_from: emailFrom,
      }),
    });
    setMsg(res.ok ? 'System settings updated!' : 'Failed (Admin only).');
  }

  return (
    <form onSubmit={(e) => void save(e)} className="max-w-xl space-y-4 rounded-xl border bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <h1 className="text-lg font-bold">Global System Settings</h1>
      <div>
        <label className="text-[11px] font-medium">Platform Name</label>
        <input value={siteName} onChange={(e) => setSiteName(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
      </div>
      <div>
        <label className="text-[11px] font-medium">Max Download File Size (MB)</label>
        <input type="number" value={maxFileMb} onChange={(e) => setMaxFileMb(Number(e.target.value))} className="mt-1 w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
        <p className="mt-1 text-[10px] text-slate-400">
          Files &le;15 MB cached safely in Worker RAM for Router fan-out. Larger known-length videos stream in 4 MB chunks.
        </p>
      </div>
      <div>
        <label className="text-[11px] font-medium">Default Workflow Limit (Blank = Unlimited)</label>
        <input type="number" value={defaultLimit} onChange={(e) => setDefaultLimit(e.target.value)} placeholder="Unlimited" className="mt-1 w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
      </div>

      <div className="space-y-3 border-t border-slate-200 pt-3 dark:border-slate-800">
        <h2 className="text-xs font-bold uppercase tracking-wider text-amber-500">Global Email Alert Provider (HTTPS REST)</h2>
        <div>
          <label className="mb-1 block text-[11px] font-medium">Provider</label>
          <CustomSelect
            compact
            value={emailProvider}
            onChange={setEmailProvider}
            options={[
              { label: 'Disabled', value: 'none' },
              { label: 'Resend API (Recommended)', value: 'resend' },
              { label: 'Brevo (Sendinblue) API', value: 'brevo' },
            ]}
          />
        </div>
        {emailProvider !== 'none' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-[11px] font-medium">API Key (Encrypted)</label>
              <input type="password" value={emailApiKey} onChange={(e) => setEmailApiKey(e.target.value)} className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs font-mono dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <div>
              <label className="text-[11px] font-medium">Verified From Email</label>
              <input type="email" value={emailFrom} onChange={(e) => setEmailFrom(e.target.value)} placeholder="alerts@yourdomain.com" className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950" />
            </div>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={() => setAllowSignups((v) => !v)}
        className="flex items-center gap-2 text-xs"
      >
        <span className={`h-4 w-7 rounded-full p-0.5 transition ${allowSignups ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'}`}>
          <span className={`block h-3 w-3 rounded-full bg-white transition-transform ${allowSignups ? 'translate-x-3' : 'translate-x-0'}`} />
        </span>
        Allow new user signups
      </button>

      <div className="flex items-center gap-3">
        <button className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-600">Save Settings</button>
        {msg && <p className="text-xs text-emerald-500">{msg}</p>}
      </div>
    </form>
  );
}
