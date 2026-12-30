'use client';
import { useState } from 'react';
import { Globe, Save } from 'lucide-react';
import { useAdmin } from './AdminProvider';

export function AdminCmsClient() {
  const { cmsConfig, updateAdminState, recordAudit, pushToast } = useAdmin();
  const [draft, setDraft] = useState(cmsConfig);

  function save(e: React.FormEvent) {
    e.preventDefault();
    updateAdminState((p) => ({ ...p, cmsConfig: draft }));
    recordAudit('cms.seo_updated', 'cms_config', null, { metaTitle: draft.metaTitle, allowIndexing: draft.allowIndexing });
    pushToast('success', 'CMS & SEO Settings Saved');
  }

  return (
    <form onSubmit={save} className="max-w-3xl space-y-5 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center gap-2"><Globe className="h-5 w-5 text-amber-500" /><h2 className="text-base font-bold">Landing Content, Legal Links &amp; SEO Controls</h2></div>
      <div className="space-y-3 text-xs">
        <div><label className="text-[11px] font-semibold">Hero Headline</label><input value={draft.heroTitle} onChange={(e) => setDraft({ ...draft, heroTitle: e.target.value })} className="mt-1 w-full rounded-xl border px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
        <div><label className="text-[11px] font-semibold">Hero Subtitle</label><textarea rows={2} value={draft.heroSubtitle} onChange={(e) => setDraft({ ...draft, heroSubtitle: e.target.value })} className="mt-1 w-full rounded-xl border px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="text-[11px] font-semibold">Docs URL</label><input value={draft.docsUrl} onChange={(e) => setDraft({ ...draft, docsUrl: e.target.value })} className="mt-1 w-full rounded-xl border px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="text-[11px] font-semibold">Changelog URL</label><input value={draft.changelogUrl} onChange={(e) => setDraft({ ...draft, changelogUrl: e.target.value })} className="mt-1 w-full rounded-xl border px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="text-[11px] font-semibold">Terms of Service URL</label><input value={draft.termsUrl} onChange={(e) => setDraft({ ...draft, termsUrl: e.target.value })} className="mt-1 w-full rounded-xl border px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="text-[11px] font-semibold">Privacy Policy URL</label><input value={draft.privacyUrl} onChange={(e) => setDraft({ ...draft, privacyUrl: e.target.value })} className="mt-1 w-full rounded-xl border px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-950" /></div>
        </div>
        <div className="border-t pt-3 space-y-3 dark:border-slate-800">
          <div><label className="text-[11px] font-semibold">SEO Meta Title ({draft.metaTitle.length}/60)</label><input value={draft.metaTitle} onChange={(e) => setDraft({ ...draft, metaTitle: e.target.value })} className="mt-1 w-full rounded-xl border px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="text-[11px] font-semibold">SEO Meta Description ({draft.metaDescription.length}/160)</label><textarea rows={2} value={draft.metaDescription} onChange={(e) => setDraft({ ...draft, metaDescription: e.target.value })} className="mt-1 w-full rounded-xl border px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="text-[11px] font-semibold">Open Graph Image URL</label><input value={draft.ogImageUrl} onChange={(e) => setDraft({ ...draft, ogImageUrl: e.target.value })} placeholder="https://example.com/og-banner.png" className="mt-1 w-full rounded-xl border px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-950" /></div>
          <div className="flex flex-wrap gap-6 pt-1">
            <button type="button" onClick={() => setDraft({ ...draft, sitemapEnabled: !draft.sitemapEnabled })} className="flex items-center gap-2"><span className={`h-4 w-7 rounded-full p-0.5 ${draft.sitemapEnabled ? 'bg-emerald-500' : 'bg-slate-400'}`}><span className={`block h-3 w-3 rounded-full bg-white transition-transform ${draft.sitemapEnabled ? 'translate-x-3' : 'translate-x-0'}`} /></span> Auto Sitemap XML</button>
            <button type="button" onClick={() => setDraft({ ...draft, allowIndexing: !draft.allowIndexing })} className="flex items-center gap-2"><span className={`h-4 w-7 rounded-full p-0.5 ${draft.allowIndexing ? 'bg-indigo-600' : 'bg-slate-400'}`}><span className={`block h-3 w-3 rounded-full bg-white transition-transform ${draft.allowIndexing ? 'translate-x-3' : 'translate-x-0'}`} /></span> Search Engine Indexing</button>
          </div>
        </div>
      </div>
      <button type="submit" className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-5 py-2 text-xs font-bold text-slate-950"><Save className="h-3.5 w-3.5" /> Save CMS &amp; SEO</button>
    </form>
  );
}
