'use client';
import { useEffect, useState } from 'react';
import { Globe, Palette, Save } from 'lucide-react';
import { CustomSelect } from './CustomSelect';

export function AdminGeneralClient() {
  const [siteName, setSiteName] = useState('Sparkflow');
  const [siteTagline, setSiteTagline] = useState('Codeless Workflow Automation Platform');
  const [faviconUrl, setFaviconUrl] = useState('');
  const [faviconBroken, setFaviconBroken] = useState(false);
  const [logoUrl, setLogoUrl] = useState('');
  const [logoBroken, setLogoBroken] = useState(false);
  const [accentColor, setAccentColor] = useState('indigo');
  const [defaultTheme, setDefaultTheme] = useState('dark');
  const [supportEmail, setSupportEmail] = useState('');
  const [footerText, setFooterText] = useState('Powered by Sparkflow');
  const [maintenance, setMaintenance] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    fetch('/api/admin/settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        setSiteName(d.site_name || 'Sparkflow');
        setSiteTagline(d.site_tagline || '');
        setFaviconUrl(d.favicon_url || '');
        setLogoUrl(d.logo_url || '');
        setAccentColor(d.accent_color || 'indigo');
        setDefaultTheme(d.default_theme || 'dark');
        setSupportEmail(d.support_email || '');
        setFooterText(d.footer_text || '');
        setMaintenance(Boolean(d.maintenance_mode));
      })
      .catch(() => {});
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setMsg(null);
    const res = await fetch('/api/admin/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        site_name: siteName,
        site_tagline: siteTagline,
        favicon_url: faviconUrl,
        logo_url: logoUrl,
        accent_color: accentColor,
        default_theme: defaultTheme,
        support_email: supportEmail,
        footer_text: footerText,
        maintenance_mode: maintenance,
      }),
    });
    setSaving(false);
    if (res.ok) {
      setMsg({ kind: 'ok', text: 'General settings saved! Refresh page to see updated favicon & branding in browser tab.' });
      // Update live favicon immediately in current browser tab
      if (faviconUrl.trim()) {
        let link = document.querySelector("link[rel~='icon']") as HTMLLinkElement | null;
        if (!link) { link = document.createElement('link'); link.rel = 'icon'; document.head.appendChild(link); }
        link.href = faviconUrl.trim();
      }
      if (siteName.trim()) document.title = siteName.trim();
    } else {
      setMsg({ kind: 'err', text: 'Failed to save (Admin only).' });
    }
  }

  return (
    <form onSubmit={(e) => void save(e)} className="max-w-3xl space-y-5">
      <div>
        <h1 className="text-xl font-bold flex items-center gap-2"><Palette className="h-5 w-5 text-amber-500" /> Admin · General Settings &amp; Branding</h1>
        <p className="text-xs text-slate-500">Website naam, favicon URL + live preview, logo, theme aur maintenance mode yahan se control karein.</p>
      </div>

      {msg && (
        <div className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${msg.kind === 'ok' ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300' : 'border-rose-500/40 bg-rose-500/10 text-rose-500'}`}>{msg.text}</div>
      )}

      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="text-[11px] font-medium">Website / Platform Name</label>
            <input value={siteName} onChange={(e) => setSiteName(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
          </div>
          <div>
            <label className="text-[11px] font-medium">Support Email</label>
            <input type="email" value={supportEmail} onChange={(e) => setSupportEmail(e.target.value)} placeholder="support@yourdomain.com" className="mt-1 w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
          </div>
        </div>

        <div>
          <label className="text-[11px] font-medium">Website Tagline / SEO Description</label>
          <input value={siteTagline} onChange={(e) => setSiteTagline(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
        </div>

        {/* FAVICON URL + LIVE PREVIEW */}
        <div className="space-y-3 rounded-xl border border-dashed border-indigo-400/50 bg-indigo-50/40 p-4 dark:bg-indigo-950/20">
          <div>
            <label className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300">Favicon URL (PNG / ICO / SVG / WebP)</label>
            <input
              type="url"
              value={faviconUrl}
              onChange={(e) => { setFaviconUrl(e.target.value); setFaviconBroken(false); }}
              placeholder="https://example.com/favicon.png"
              className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {/* Live Browser Tab Mockup */}
            <div className="inline-flex items-center gap-2 rounded-t-lg border border-b-0 border-slate-300 bg-white px-3 py-1.5 text-xs shadow-sm dark:border-slate-700 dark:bg-slate-900">
              {faviconUrl && !faviconBroken ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={faviconUrl} alt="favicon tab" onError={() => setFaviconBroken(true)} className="h-4 w-4 rounded-sm object-contain" />
              ) : (
                <Globe className="h-4 w-4 text-slate-400" />
              )}
              <span className="max-w-[140px] truncate font-medium">{siteName || 'Sparkflow'}</span>
            </div>

            {/* 16px / 32px / 48px Sizes Preview */}
            <div className="flex items-center gap-3">
              {[16, 32, 48].map((sz) => (
                <div key={sz} className="flex flex-col items-center gap-1">
                  <div className="flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 dark:border-slate-700 dark:bg-slate-950">
                    {faviconUrl && !faviconBroken ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={faviconUrl} alt={`favicon ${sz}`} style={{ width: sz, height: sz }} className="object-contain" />
                    ) : (
                      <div style={{ width: sz, height: sz }} className="rounded bg-slate-200 dark:bg-slate-800" />
                    )}
                  </div>
                  <span className="text-[9px] text-slate-400">{sz}px</span>
                </div>
              ))}
            </div>
          </div>
          {faviconBroken && <p className="text-[11px] text-rose-500">Favicon URL load nahi ho paya — public HTTPS image link check karein.</p>}
        </div>

        {/* LOGO URL + LIVE PREVIEW */}
        <div className="grid gap-4 sm:grid-cols-3 items-end">
          <div className="sm:col-span-2">
            <label className="text-[11px] font-medium">Sidebar &amp; Login Logo URL (optional)</label>
            <input
              type="url"
              value={logoUrl}
              onChange={(e) => { setLogoUrl(e.target.value); setLogoBroken(false); }}
              placeholder="https://example.com/logo.png"
              className="mt-1 w-full rounded-lg border px-3 py-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950">
            {logoUrl && !logoBroken ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt="logo preview" onError={() => setLogoBroken(true)} className="h-8 w-8 rounded-lg object-cover" />
            ) : (
              <div className="h-8 w-8 rounded-lg bg-slate-200 dark:bg-slate-800" />
            )}
            <span className="text-[10px] text-slate-400">{logoBroken ? 'Invalid URL' : 'Logo Preview'}</span>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] font-medium">Accent Color Preset</label>
            <CustomSelect
              compact
              value={accentColor}
              onChange={setAccentColor}
              options={[
                { label: 'Indigo (Default)', value: 'indigo' },
                { label: 'Violet', value: 'violet' },
                { label: 'Emerald', value: 'emerald' },
                { label: 'Sky Blue', value: 'sky' },
                { label: 'Amber', value: 'amber' },
                { label: 'Rose', value: 'rose' },
              ]}
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium">Default Theme</label>
            <CustomSelect
              compact
              value={defaultTheme}
              onChange={setDefaultTheme}
              options={[{ label: 'Dark Mode', value: 'dark' }, { label: 'Light Mode', value: 'light' }]}
            />
          </div>
        </div>

        <div>
          <label className="text-[11px] font-medium">Footer Text</label>
          <input value={footerText} onChange={(e) => setFooterText(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
        </div>

        <button type="button" onClick={() => setMaintenance((v) => !v)} className="flex items-center gap-2 text-xs">
          <span className={`h-5 w-9 rounded-full p-0.5 transition ${maintenance ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-700'}`}>
            <span className={`block h-4 w-4 rounded-full bg-white transition-transform ${maintenance ? 'translate-x-4' : 'translate-x-0'}`} />
          </span>
          Maintenance Mode (shows maintenance banner to regular users)
        </button>

        <button disabled={saving} className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-5 py-2 text-xs font-semibold text-white hover:bg-amber-600 disabled:opacity-50">
          <Save className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save General Settings'}
        </button>
      </div>
    </form>
  );
}
