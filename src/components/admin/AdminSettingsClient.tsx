'use client';

import { useCallback, useEffect, useState } from 'react';
import { CreditCard, Database, Loader2, Save, Settings, ShieldCheck, Wrench } from 'lucide-react';
import { useAdmin } from './AdminProvider';
import { asRec, CollectionBadge } from './AdminUiHelpers';

export function AdminSettingsClient() {
  const adminCtx = useAdmin();
  const [settings, setSettings] = useState<Record<string, unknown>>({
    site_name: 'Sparkflow',
    site_tagline: 'Visual Workflow Automation Platform',
    logo_url: '',
    favicon_url: '',
    support_email: '',
    allow_public_signups: true,
    registration_cap: 0,
    max_file_size_mb: 100,
    default_workflow_limit: 20,
    maintenance_mode: false,
    maintenance_message: '',
    global_cron_paused: false,
    email_provider: 'none',
    email_from: '',
    razorpay_enabled: false,
    razorpay_key_id: '',
  });
  const [emailApiKeyInput, setEmailApiKeyInput] = useState('');
  const [rzpSecretInput, setRzpSecretInput] = useState('');
  const [rzpWebhookInput, setRzpWebhookInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [initBusy, setInitBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/settings', { cache: 'no-store' });
      if (!res.ok) return;
      const d = asRec(await res.json());
      if (d.settings && typeof d.settings === 'object') {
        setSettings(asRec(d.settings));
      }
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function save() {
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        site_name: String(settings.site_name ?? 'Sparkflow').trim() || 'Sparkflow',
        site_tagline: String(settings.site_tagline ?? '').trim(),
        logo_url: String(settings.logo_url ?? '').trim(),
        favicon_url: String(settings.favicon_url ?? '').trim(),
        support_email: String(settings.support_email ?? '').trim(),
        allow_public_signups: Boolean(settings.allow_public_signups),
        registration_cap: Number(settings.registration_cap ?? 0) || 0,
        max_file_size_mb: Number(settings.max_file_size_mb ?? 100) || 100,
        default_workflow_limit: Number(settings.default_workflow_limit ?? 20) || 20,
        maintenance_mode: Boolean(settings.maintenance_mode),
        maintenance_message: String(settings.maintenance_message ?? '').trim(),
        global_cron_paused: Boolean(settings.global_cron_paused),
        email_provider: String(settings.email_provider ?? 'none'),
        email_from: String(settings.email_from ?? '').trim(),
        razorpay_enabled: Boolean(settings.razorpay_enabled),
        razorpay_key_id: String(settings.razorpay_key_id ?? '').trim(),
      };
      if (emailApiKeyInput.trim()) payload.email_api_key = emailApiKeyInput.trim();
      if (rzpSecretInput.trim()) payload.razorpay_key_secret = rzpSecretInput.trim();
      if (rzpWebhookInput.trim()) payload.razorpay_webhook_secret = rzpWebhookInput.trim();

      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) { adminCtx.pushToast('error', 'Failed to save settings'); return; }
      const d = asRec(await res.json());
      if (d.settings) setSettings(asRec(d.settings));
      setEmailApiKeyInput('');
      setRzpSecretInput('');
      setRzpWebhookInput('');
      adminCtx.setSiteName(String(payload.site_name));
      adminCtx.setMaintenanceMode(Boolean(payload.maintenance_mode));
      adminCtx.setGlobalCronPaused(Boolean(payload.global_cron_paused));
      adminCtx.pushToast('success', 'General Settings Saved');
    } finally { setSaving(false); }
  }

  async function initCollections() {
    setInitBusy(true);
    try {
      const res = await fetch('/api/admin/init-collections', { method: 'POST' });
      const d = asRec(await res.json().catch(() => ({})));
      if (!res.ok) { adminCtx.pushToast('error', 'Collection Sync Failed'); return; }
      const created = Array.isArray(d.created) ? d.created.length : 0;
      adminCtx.pushToast('success', 'Firestore Synced', created > 0 ? `${created} missing collection(s) created.` : 'All collections exist.');
    } finally { setInitBusy(false); }
  }

  if (loading) {
    return <div className="flex min-h-[45vh] items-center justify-center text-sm text-slate-500"><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading General Settings...</div>;
  }

  const faviconPreview = String(settings.favicon_url ?? '').trim();
  const logoPreview = String(settings.logo_url ?? '').trim();

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="space-y-1">
          <h1 className="flex items-center gap-2 text-base font-extrabold"><Settings className="h-5 w-5 text-indigo-500" /> General Settings &amp; Branding</h1>
          <CollectionBadge name="system_settings/global" />
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={initBusy} onClick={() => void initCollections()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            <Database className={`h-3.5 w-3.5 ${initBusy ? 'animate-pulse' : ''}`} />
            Init Missing Collections
          </button>
          <button type="button" disabled={saving} onClick={() => void save()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white">
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Save All Settings
          </button>
        </div>
      </div>

      {/* Branding & Favicon Live Preview */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="flex items-center gap-2 text-sm font-bold"><ShieldCheck className="h-4 w-4 text-amber-500" /> Branding &amp; Favicon Live Preview</h2>
        <div className="grid gap-3 text-xs sm:grid-cols-2">
          <div><label className="mb-1 block font-semibold">Site Name</label><input value={String(settings.site_name ?? '')} onChange={(e) => setSettings((s) => ({ ...s, site_name: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Support Email</label><input value={String(settings.support_email ?? '')} onChange={(e) => setSettings((s) => ({ ...s, support_email: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div className="sm:col-span-2"><label className="mb-1 block font-semibold">Site Tagline</label><input value={String(settings.site_tagline ?? '')} onChange={(e) => setSettings((s) => ({ ...s, site_tagline: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div>
            <label className="mb-1 block font-semibold">Favicon URL</label>
            <input value={faviconPreview} onChange={(e) => setSettings((s) => ({ ...s, favicon_url: e.target.value }))} placeholder="https://..." className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
            {faviconPreview && (
              <div className="mt-2 inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] dark:border-slate-700 dark:bg-slate-950">
                <img src={faviconPreview} alt="Favicon preview" className="h-4 w-4 rounded object-contain" />
                <span>{String(settings.site_name || 'Sparkflow')} — Browser Tab Preview</span>
              </div>
            )}
          </div>
          <div>
            <label className="mb-1 block font-semibold">Logo URL</label>
            <input value={logoPreview} onChange={(e) => setSettings((s) => ({ ...s, logo_url: e.target.value }))} placeholder="https://..." className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
            {logoPreview && <img src={logoPreview} alt="Logo preview" className="mt-2 h-8 max-w-[160px] object-contain" />}
          </div>
        </div>
      </div>

      {/* Platform Controls, Maintenance & Registration */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="flex items-center gap-2 text-sm font-bold"><Wrench className="h-4 w-4 text-rose-500" /> Access, Limits &amp; Maintenance Mode</h2>
        <div className="grid gap-3 text-xs sm:grid-cols-3">
          <div><label className="mb-1 block font-semibold">Max File Size (MB)</label><input type="number" value={String(settings.max_file_size_mb ?? 100)} onChange={(e) => setSettings((s) => ({ ...s, max_file_size_mb: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Default Workflow Limit</label><input type="number" value={String(settings.default_workflow_limit ?? 20)} onChange={(e) => setSettings((s) => ({ ...s, default_workflow_limit: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Registration Cap (0 = unlimited)</label><input type="number" value={String(settings.registration_cap ?? 0)} onChange={(e) => setSettings((s) => ({ ...s, registration_cap: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
        </div>
        <div className="flex flex-wrap gap-4 text-xs font-semibold">
          <label className="inline-flex items-center gap-2"><input type="checkbox" checked={Boolean(settings.allow_public_signups)} onChange={(e) => setSettings((s) => ({ ...s, allow_public_signups: e.target.checked }))} /> Allow Public Signups</label>
          <label className="inline-flex items-center gap-2"><input type="checkbox" checked={Boolean(settings.maintenance_mode)} onChange={(e) => setSettings((s) => ({ ...s, maintenance_mode: e.target.checked }))} /> Maintenance Mode</label>
          <label className="inline-flex items-center gap-2"><input type="checkbox" checked={Boolean(settings.global_cron_paused)} onChange={(e) => setSettings((s) => ({ ...s, global_cron_paused: e.target.checked }))} /> Pause Global Cron</label>
        </div>
        <div className="text-xs"><label className="mb-1 block font-semibold">Maintenance Message</label><input value={String(settings.maintenance_message ?? '')} onChange={(e) => setSettings((s) => ({ ...s, maintenance_message: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
      </div>

      {/* Email Alerts (Resend / Brevo) & Razorpay */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 text-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold">Global Email Alert Provider</h2>
          <div><label className="mb-1 block font-semibold">Provider</label><select value={String(settings.email_provider ?? 'none')} onChange={(e) => setSettings((s) => ({ ...s, email_provider: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"><option value="none">None</option><option value="resend">Resend (HTTPS API)</option><option value="brevo">Brevo (HTTPS API)</option></select></div>
          <div><label className="mb-1 block font-semibold">From Email</label><input value={String(settings.email_from ?? '')} onChange={(e) => setSettings((s) => ({ ...s, email_from: e.target.value }))} placeholder="alerts@yourdomain.com" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">API Key {Boolean(settings.has_email_api_key) ? `(Saved: ${String(settings.email_api_key_masked)})` : ''}</label><input type="password" value={emailApiKeyInput} onChange={(e) => setEmailApiKeyInput(e.target.value)} placeholder="Leave blank to keep existing key" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-950" /></div>
        </div>

        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 text-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-sm font-bold"><CreditCard className="h-4 w-4 text-emerald-500" /> Razorpay Payment Gateway</h2>
          <label className="inline-flex items-center gap-2 font-semibold"><input type="checkbox" checked={Boolean(settings.razorpay_enabled)} onChange={(e) => setSettings((s) => ({ ...s, razorpay_enabled: e.target.checked }))} /> Enable Razorpay Checkout</label>
          <div><label className="mb-1 block font-semibold">Razorpay Key ID</label><input value={String(settings.razorpay_key_id ?? '')} onChange={(e) => setSettings((s) => ({ ...s, razorpay_key_id: e.target.value }))} placeholder="rzp_live_..." className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Key Secret {Boolean(settings.has_razorpay_secret) ? `(Saved: ${String(settings.razorpay_key_secret_masked)})` : ''}</label><input type="password" value={rzpSecretInput} onChange={(e) => setRzpSecretInput(e.target.value)} placeholder="Leave blank to keep existing" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Webhook Secret {Boolean(settings.has_razorpay_webhook_secret) ? `(Saved: ${String(settings.razorpay_webhook_secret_masked)})` : ''}</label><input type="password" value={rzpWebhookInput} onChange={(e) => setRzpWebhookInput(e.target.value)} placeholder="Leave blank to keep existing" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-950" /></div>
        </div>
      </div>
    </div>
  );
}
