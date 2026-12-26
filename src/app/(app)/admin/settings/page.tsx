'use client';
import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

export default function AdminSettingsPage() {
  const [siteName, setSiteName] = useState('Sparkflow');
  const [allowSignups, setAllowSignups] = useState(true);
  const [maxFileMb, setMaxFileMb] = useState(100);
  const [defaultLimit, setDefaultLimit] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    const supabase = createClient();
    supabase.from('system_settings').select('*').eq('id', 1).single().then(({ data }) => {
      if (!data) return;
      setSiteName(data.site_name);
      setAllowSignups(data.allow_public_signups);
      setMaxFileMb(data.max_file_size_mb);
      setDefaultLimit(data.default_workflow_limit ?? '');
    });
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
      }),
    });
    setMsg(res.ok ? 'System settings updated.' : 'Failed (Admin only).');
  }

  return (
    <form onSubmit={save} className="max-w-xl space-y-4 rounded-xl border bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
      <h1 className="text-xl font-bold">Global System Settings</h1>
      <div>
        <label className="text-xs font-medium">Platform Name</label>
        <input value={siteName} onChange={(e) => setSiteName(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
      </div>
      <div>
        <label className="text-xs font-medium">Max Download File Size (MB)</label>
        <input type="number" value={maxFileMb} onChange={(e) => setMaxFileMb(Number(e.target.value))} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
        <p className="mt-1 text-[11px] text-slate-400">
          Direct uploads without Content-Length cap at 45 MB (Worker RAM guard). Known sizes &gt;15 MB stream in 4 MB resumable chunks.
        </p>
      </div>
      <div>
        <label className="text-xs font-medium">Default Workflow Limit (Blank = Unlimited)</label>
        <input type="number" value={defaultLimit} onChange={(e) => setDefaultLimit(e.target.value)} placeholder="Unlimited" className="mt-1 w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={allowSignups} onChange={(e) => setAllowSignups(e.target.checked)} />
        Allow new user signups
      </label>
      <button className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-white">Save Settings</button>
      {msg && <p className="text-xs text-emerald-500">{msg}</p>}
    </form>
  );
}
