'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2, Save, Settings } from 'lucide-react';
import type { SystemSettings } from '@/lib/types';
import { useAdmin } from './AdminProvider';

export function AdminSettingsClient() {
  const adminCtx = useAdmin();
  const [settings, setSettings] = useState<Partial<SystemSettings>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/settings', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { settings?: Partial<SystemSettings> };
      setSettings(data.settings ?? {});
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function save() {
    setSaving(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      if (!res.ok) { adminCtx?.pushToast?.('error', 'Failed to save settings'); return; }
      adminCtx?.recordAudit?.('settings.updated', 'system_settings/global', null, settings);
      adminCtx?.pushToast?.('success', 'Settings saved');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="flex min-h-[40vh] items-center justify-center text-sm text-slate-500"><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading settings...</div>;
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h1 className="flex items-center gap-2 text-base font-extrabold"><Settings className="h-5 w-5 text-indigo-500" /> System &amp; Razorpay Settings</h1>
        <div className="mt-4 space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-semibold">Site Name</label>
            <input value={String(settings.site_name ?? '')} onChange={(e) => setSettings((s) => ({ ...s, site_name: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
          </div>
          <div>
            <label className="mb-1 block font-semibold">Razorpay Key ID</label>
            <input value={String(settings.razorpay_key_id ?? '')} onChange={(e) => setSettings((s) => ({ ...s, razorpay_key_id: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-950" />
          </div>
          <button type="button" onClick={() => setSettings((s) => ({ ...s, razorpay_enabled: !s.razorpay_enabled }))}
            className="rounded-xl border border-slate-200 px-3 py-2 font-semibold dark:border-slate-700">
            Razorpay: {settings.razorpay_enabled ? 'Enabled' : 'Disabled'}
          </button>
          <div className="pt-2">
            <button type="button" disabled={saving} onClick={() => void save()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white">
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Save Settings
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
