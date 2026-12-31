'use client';

import { useCallback, useEffect, useState } from 'react';
import { Globe, Loader2, Save } from 'lucide-react';
import { useAdmin } from './AdminProvider';
import { CollectionBadge } from './AdminUiHelpers';

export function AdminCmsClient() {
  const { pushToast } = useAdmin();
  const [config, setConfig] = useState<Record<string, unknown>>({
    heroTitle: 'Sparkflow', heroSubtitle: '', docsUrl: '', changelogUrl: '', termsUrl: '', privacyUrl: '',
    metaTitle: '', metaDescription: '', ogImageUrl: '', sitemapEnabled: true, allowIndexing: true,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/cms', { cache: 'no-store' });
      if (!res.ok) return;
      const d = (await res.json()) as { config?: Record<string, unknown> };
      if (d.config) setConfig(d.config);
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function save() {
    setSaving(true);
    try {
      const res = await fetch('/api/admin/cms', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      if (!res.ok) { pushToast('error', 'Failed to save CMS settings'); return; }
      pushToast('success', 'CMS & SEO settings saved');
    } finally { setSaving(false); }
  }

  if (loading) return <div className="flex min-h-[40vh] items-center justify-center text-sm text-slate-500"><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading CMS config...</div>;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="flex items-center gap-2 text-base font-extrabold"><Globe className="h-5 w-5 text-sky-500" /> CMS &amp; SEO Settings</h1>
          <CollectionBadge name="admin_cms/config" />
        </div>
        <div className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
          <div className="sm:col-span-2"><label className="mb-1 block font-semibold">Hero Title</label><input value={String(config.heroTitle ?? '')} onChange={(e) => setConfig((c) => ({ ...c, heroTitle: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div className="sm:col-span-2"><label className="mb-1 block font-semibold">Hero Subtitle</label><input value={String(config.heroSubtitle ?? '')} onChange={(e) => setConfig((c) => ({ ...c, heroSubtitle: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Docs URL</label><input value={String(config.docsUrl ?? '')} onChange={(e) => setConfig((c) => ({ ...c, docsUrl: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Changelog URL</label><input value={String(config.changelogUrl ?? '')} onChange={(e) => setConfig((c) => ({ ...c, changelogUrl: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Terms URL</label><input value={String(config.termsUrl ?? '')} onChange={(e) => setConfig((c) => ({ ...c, termsUrl: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Privacy URL</label><input value={String(config.privacyUrl ?? '')} onChange={(e) => setConfig((c) => ({ ...c, privacyUrl: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div className="sm:col-span-2"><label className="mb-1 block font-semibold">SEO Meta Title</label><input value={String(config.metaTitle ?? '')} onChange={(e) => setConfig((c) => ({ ...c, metaTitle: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div className="sm:col-span-2"><label className="mb-1 block font-semibold">SEO Meta Description</label><textarea rows={2} value={String(config.metaDescription ?? '')} onChange={(e) => setConfig((c) => ({ ...c, metaDescription: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div className="sm:col-span-2"><label className="mb-1 block font-semibold">OG Image URL</label><input value={String(config.ogImageUrl ?? '')} onChange={(e) => setConfig((c) => ({ ...c, ogImageUrl: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
        </div>
        <div className="mt-3 flex gap-4 text-xs font-semibold">
          <label className="inline-flex items-center gap-2"><input type="checkbox" checked={Boolean(config.sitemapEnabled)} onChange={(e) => setConfig((c) => ({ ...c, sitemapEnabled: e.target.checked }))} /> Enable Sitemap</label>
          <label className="inline-flex items-center gap-2"><input type="checkbox" checked={Boolean(config.allowIndexing)} onChange={(e) => setConfig((c) => ({ ...c, allowIndexing: e.target.checked }))} /> Allow Search Indexing</label>
        </div>
        <div className="mt-4 flex justify-end"><button type="button" disabled={saving} onClick={() => void save()} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"><Save className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save CMS & SEO'}</button></div>
      </div>
    </div>
  );
}
