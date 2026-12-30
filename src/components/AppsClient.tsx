'use client';
import { useMemo, useState } from 'react';
import { Blocks, CheckCircle2, Code2, Plus, Search, X } from 'lucide-react';
import { getModuleIcon } from '@/lib/icons';
import type { ModuleDefinition } from '@/lib/types';
import { CustomSelect } from './CustomSelect';
import { useWorkspace } from './WorkspaceProvider';

const CATS = [
  { value: 'all', label: 'All Categories' },
  { value: 'trigger', label: 'Triggers & Webhooks' },
  { value: 'social', label: 'Social Media' },
  { value: 'video', label: 'Video & YouTube' },
  { value: 'telegram', label: 'Telegram' },
  { value: 'http', label: 'HTTP, RSS & Files' },
  { value: 'flow', label: 'Flow & Routers' },
  { value: 'email', label: 'Email / Gmail' },
  { value: 'ai', label: 'AI Models' },
  { value: 'utility', label: 'Apps & Utilities' },
];

export function AppsClient({ modules }: { modules: ModuleDefinition[] }) {
  const { connections, customApps, updateState, pushToast, canEdit } = useWorkspace();
  const [tab, setTab] = useState<'browse' | 'custom'>('browse');
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState('all');

  const [showCreateApp, setShowCreateApp] = useState(false);
  const [appName, setAppName] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [authType, setAuthType] = useState<'OAuth2' | 'API Key' | 'Bearer Token' | 'Basic'>('API Key');
  const [appDesc, setAppDesc] = useState('');
  const [jsonSpec, setJsonSpec] = useState(JSON.stringify({ slug: 'custom_action', name: 'Send Item', method: 'POST', endpoint: '/items' }, null, 2));

  const [showRequest, setShowRequest] = useState(false);
  const [reqApp, setReqApp] = useState('');
  const [reqUseCase, setReqUseCase] = useState('');

  const grouped = useMemo(() => {
    const map = new Map<string, { key: string; name: string; color: string; icon: string; categories: Set<string>; items: ModuleDefinition[] }>();
    for (const m of modules) {
      const key = (m.app_key || m.category).toLowerCase();
      if (!map.has(key)) map.set(key, { key, name: m.app_name || m.category, color: m.app_color || m.color, icon: m.app_icon || m.icon, categories: new Set([m.category]), items: [] });
      const g = map.get(key)!;
      g.categories.add(m.category);
      g.items.push(m);
    }
    const q = search.trim().toLowerCase();
    return Array.from(map.values()).filter((g) => {
      if (cat !== 'all' && !g.categories.has(cat)) return false;
      if (q && !g.name.toLowerCase().includes(q) && !g.items.some((x) => x.name.toLowerCase().includes(q))) return false;
      return true;
    });
  }, [modules, search, cat]);

  const connectedKeys = useMemo(() => new Set(connections.map((c) => c.appKey.toLowerCase())), [connections]);

  function saveCustomApp(e: React.FormEvent) {
    e.preventDefault();
    if (!appName.trim() || !baseUrl.trim()) { pushToast('error', 'Name and Base URL are required'); return; }
    updateState((prev) => ({
      ...prev,
      customApps: [
        {
          id: `capp_${Date.now()}`, name: appName.trim(), baseUrl: baseUrl.trim(), authType, status: 'Private',
          modulesCount: 1, description: appDesc.trim(), jsonSpec, updatedAt: new Date().toISOString().slice(0, 10),
        },
        ...prev.customApps,
      ],
    }));
    setShowCreateApp(false);
    setAppName(''); setBaseUrl(''); setAppDesc('');
    pushToast('success', 'Custom App Created', 'Available in your private workspace directory.');
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex gap-1.5">
          <button type="button" onClick={() => setTab('browse')} className={`rounded-xl px-4 py-2 text-xs font-semibold ${tab === 'browse' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>Browse Apps ({grouped.length})</button>
          <button type="button" onClick={() => setTab('custom')} className={`rounded-xl px-4 py-2 text-xs font-semibold ${tab === 'custom' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>Custom Apps ({customApps.length})</button>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setShowRequest(true)} className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold hover:border-indigo-400 dark:border-slate-700">Request an app</button>
          {tab === 'custom' && canEdit && (
            <button type="button" onClick={() => setShowCreateApp(true)} className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white"><Plus className="h-3.5 w-3.5" /> New Custom App</button>
          )}
        </div>
      </div>

      {tab === 'browse' ? (
        <>
          <div className="grid gap-3 sm:grid-cols-12">
            <div className="relative sm:col-span-8">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={`Search ${modules.length} modules across ${grouped.length} apps...`} className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs outline-none focus:border-indigo-500 dark:border-slate-800 dark:bg-slate-900" />
            </div>
            <div className="sm:col-span-4">
              <CustomSelect value={cat} onChange={setCat} options={CATS} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {grouped.map((g) => {
              const Icon = getModuleIcon(g.icon);
              const isConnected = connectedKeys.has(g.key);
              const trigCount = g.items.filter((x) => x.category === 'trigger').length;
              const actCount = g.items.length - trigCount;
              return (
                <div key={g.key} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-indigo-400 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-start justify-between gap-2">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl text-white shadow" style={{ backgroundColor: g.color || '#6366f1' }}><Icon className="h-5 w-5" /></span>
                    {isConnected && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400"><CheckCircle2 className="h-3 w-3" /> Connected</span>}
                  </div>
                  <h3 className="mt-3 text-sm font-bold">{g.name}</h3>
                  <p className="mt-0.5 text-[11px] text-slate-400">{trigCount} triggers · {actCount} actions</p>
                  <ul className="mt-2.5 space-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {g.items.slice(0, 3).map((a) => <li key={a.slug} className="truncate">• {a.name}</li>)}
                    {g.items.length > 3 && <li className="text-[10px] font-semibold text-indigo-500">+{g.items.length - 3} more</li>}
                  </ul>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {customApps.map((app) => (
            <div key={app.id} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-600 text-white"><Code2 className="h-5 w-5" /></span>
                  <div><h3 className="text-sm font-bold">{app.name}</h3><p className="font-mono text-[10px] text-slate-400">{app.baseUrl}</p></div>
                </div>
                <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${app.status === 'Published' ? 'bg-emerald-500/15 text-emerald-600' : 'bg-amber-500/15 text-amber-600'}`}>{app.status}</span>
              </div>
              <p className="text-xs text-slate-500">{app.description}</p>
              <div className="flex items-center gap-3 text-[11px] text-slate-400"><span>Auth: <b>{app.authType}</b></span><span>Modules: <b>{app.modulesCount}</b></span><span>Updated: {app.updatedAt}</span></div>
              <pre className="max-h-32 overflow-auto rounded-xl bg-slate-950 p-3 font-mono text-[10px] text-emerald-300">{app.jsonSpec}</pre>
            </div>
          ))}
          {customApps.length === 0 && (
            <div className="col-span-full rounded-3xl border-2 border-dashed border-slate-300 p-12 text-center text-xs text-slate-400 dark:border-slate-700"><Blocks className="mx-auto mb-2 h-8 w-8 opacity-40" />No custom apps yet.</div>
          )}
        </div>
      )}

      {showCreateApp && (
        <div className="fixed inset-0 z-[105] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
          <form onSubmit={saveCustomApp} className="w-full max-w-lg space-y-3 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
            <div className="flex justify-between"><h3 className="text-sm font-bold">Create Private Custom App</h3><button type="button" onClick={() => setShowCreateApp(false)}><X className="h-4 w-4 text-slate-400" /></button></div>
            <input value={appName} onChange={(e) => setAppName(e.target.value)} placeholder="App Name *" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
            <input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="Base URL (https://api.example.com) *" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950" />
            <CustomSelect compact value={authType} onChange={(v) => setAuthType(v as typeof authType)} options={['OAuth2', 'API Key', 'Bearer Token', 'Basic']} />
            <input value={appDesc} onChange={(e) => setAppDesc(e.target.value)} placeholder="Short description" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
            <textarea rows={4} value={jsonSpec} onChange={(e) => setJsonSpec(e.target.value)} className="w-full rounded-xl bg-slate-950 p-3 font-mono text-[11px] text-emerald-300" />
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setShowCreateApp(false)} className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700">Cancel</button><button type="submit" className="rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white">Save Custom App</button></div>
          </form>
        </div>
      )}

      {showRequest && (
        <div className="fixed inset-0 z-[105] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
          <form onSubmit={(e) => { e.preventDefault(); if (!reqApp.trim()) return; pushToast('success', 'App Request Sent', `We logged your request for ${reqApp}.`); setReqApp(''); setReqUseCase(''); setShowRequest(false); }} className="w-full max-w-md space-y-3 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
            <div className="flex justify-between"><h3 className="text-sm font-bold">Request an Integration</h3><button type="button" onClick={() => setShowRequest(false)}><X className="h-4 w-4 text-slate-400" /></button></div>
            <input value={reqApp} onChange={(e) => setReqApp(e.target.value)} placeholder="App name (e.g., HubSpot, Tally, Zoho)" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
            <textarea rows={3} value={reqUseCase} onChange={(e) => setReqUseCase(e.target.value)} placeholder="Which triggers or actions do you need?" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setShowRequest(false)} className="rounded-xl border px-3 py-1.5 text-xs dark:border-slate-700">Cancel</button><button type="submit" className="rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white">Submit Request</button></div>
          </form>
        </div>
      )}
    </div>
  );
}
