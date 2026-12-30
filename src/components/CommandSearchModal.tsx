'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Blocks, History, Layers, LayoutDashboard, Plug, Search, Sparkles, Webhook, X } from 'lucide-react';
import { SEED_TEMPLATES } from '@/lib/workspace-seed';
import { useWorkspace } from './WorkspaceProvider';

interface SearchResult {
  group: string;
  label: string;
  subtitle: string;
  href: string;
  icon: 'scenario' | 'page' | 'template' | 'webhook' | 'connection';
}

const STATIC_PAGES: SearchResult[] = [
  { group: 'Navigation', label: 'Dashboard', subtitle: 'Operations KPIs & activity', href: '/dashboard', icon: 'page' },
  { group: 'Navigation', label: 'Scenarios', subtitle: 'Manage automations & folders', href: '/scenarios', icon: 'scenario' },
  { group: 'Navigation', label: 'Templates', subtitle: 'Pre-built workflow blueprints', href: '/templates', icon: 'template' },
  { group: 'Navigation', label: 'Apps & Integrations', subtitle: 'Browse 76+ modules & custom apps', href: '/apps', icon: 'page' },
  { group: 'Navigation', label: 'Connections', subtitle: 'OAuth2, API keys & auth tokens', href: '/connections', icon: 'connection' },
  { group: 'Navigation', label: 'Webhooks & Mailhooks', subtitle: 'Live detection & saved payloads', href: '/webhooks', icon: 'webhook' },
  { group: 'Navigation', label: 'Keys & Secrets Vault', subtitle: 'Encrypted workspace variables', href: '/vault', icon: 'page' },
  { group: 'Navigation', label: 'Data Stores', subtitle: 'Built-in spreadsheet tables', href: '/data-stores', icon: 'page' },
  { group: 'Navigation', label: 'Data Structures', subtitle: 'Reusable JSON/XML/CSV schemas', href: '/data-structures', icon: 'page' },
  { group: 'Navigation', label: 'Devices / Agents', subtitle: 'Local runners & Android devices', href: '/devices', icon: 'page' },
  { group: 'Navigation', label: 'Execution History', subtitle: 'Inspect JSON run logs', href: '/history', icon: 'page' },
  { group: 'Navigation', label: 'Incomplete Executions', subtitle: 'Retry failed runs', href: '/incomplete-executions', icon: 'page' },
  { group: 'Navigation', label: 'Audit / Activity Logs', subtitle: 'Chronological user activity', href: '/audit-logs', icon: 'page' },
  { group: 'Navigation', label: 'Team & Organisation', subtitle: 'Members, roles, SSO & retention', href: '/team', icon: 'page' },
  { group: 'Navigation', label: 'Subscription & Billing', subtitle: 'Plans, quotas, UPI/Cards & invoices', href: '/billing', icon: 'page' },
  { group: 'Navigation', label: 'API & Developer Tools', subtitle: 'API tokens & rate limits', href: '/developers', icon: 'page' },
];

export function CommandSearchModal() {
  const router = useRouter();
  const { commandOpen, setCommandOpen, connections, openCreateScenarioModal } = useWorkspace();
  const [query, setQuery] = useState('');
  const [scenarios, setScenarios] = useState<{ id: string; name: string; purpose?: string }[]>([]);
  const [webhooks, setWebhooks] = useState<{ id: string; name: string; kind: string }[]>([]);

  useEffect(() => {
    if (!commandOpen) return;
    setQuery('');
    void (async () => {
      try {
        const [wfRes, whRes] = await Promise.all([
          fetch('/api/workflows?limit=30').then((r) => (r.ok ? r.json() : { items: [] })),
          fetch('/api/webhooks').then((r) => (r.ok ? r.json() : [])),
        ]);
        setScenarios(Array.isArray(wfRes.items) ? wfRes.items : []);
        setWebhooks(Array.isArray(whRes) ? whRes : []);
      } catch { /* ignore */ }
    })();
  }, [commandOpen]);

  const results = useMemo<SearchResult[]>(() => {
    const q = query.trim().toLowerCase();
    const all: SearchResult[] = [
      ...scenarios.map((s) => ({
        group: 'Scenarios', label: s.name, subtitle: s.purpose || 'Open visual scenario builder',
        href: `/scenarios/${s.id}/edit`, icon: 'scenario' as const,
      })),
      ...webhooks.map((w) => ({
        group: 'Webhooks', label: w.name, subtitle: `${w.kind} endpoint`,
        href: '/webhooks', icon: 'webhook' as const,
      })),
      ...SEED_TEMPLATES.map((t) => ({
        group: 'Templates', label: t.title, subtitle: `${t.category} · ${t.difficulty}`,
        href: '/templates', icon: 'template' as const,
      })),
      ...connections.map((c) => ({
        group: 'Connections', label: c.name, subtitle: `${c.appName} · ${c.status}`,
        href: '/connections', icon: 'connection' as const,
      })),
      ...STATIC_PAGES,
    ];
    if (!q) return all.slice(0, 14);
    return all.filter(
      (r) =>
        r.label.toLowerCase().includes(q) ||
        r.subtitle.toLowerCase().includes(q) ||
        r.group.toLowerCase().includes(q)
    ).slice(0, 20);
  }, [query, scenarios, webhooks, connections]);

  if (!commandOpen) return null;

  const iconFor = (k: SearchResult['icon']) => {
    if (k === 'scenario') return Layers;
    if (k === 'template') return Sparkles;
    if (k === 'webhook') return Webhook;
    if (k === 'connection') return Plug;
    return LayoutDashboard;
  };

  return (
    <div
      className="fixed inset-0 z-[115] flex items-start justify-center bg-black/60 px-4 pt-[12vh] backdrop-blur-[2px]"
      onMouseDown={(e) => { if (e.target === e.currentTarget) setCommandOpen(false); }}
    >
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center gap-2.5 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search scenarios, apps, templates, webhooks, logs..."
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"
          />
          <kbd className="hidden rounded border border-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-400 sm:inline dark:border-slate-700">ESC</kbd>
          <button type="button" onClick={() => setCommandOpen(false)} className="text-slate-400 hover:text-slate-600">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2">
          <button
            type="button"
            onClick={() => { setCommandOpen(false); openCreateScenarioModal(); }}
            className="mb-1 flex w-full items-center gap-3 rounded-xl bg-indigo-50 px-3 py-2.5 text-left text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:text-indigo-300"
          >
            <Blocks className="h-4 w-4" />
            <span>+ Create a new scenario (Name &amp; Purpose)</span>
          </button>

          {results.map((r, i) => {
            const Icon = iconFor(r.icon);
            return (
              <button
                key={`${r.group}-${r.label}-${i}`}
                type="button"
                onClick={() => { setCommandOpen(false); router.push(r.href); }}
                className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0 text-slate-400" />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">{r.label}</p>
                    <p className="truncate text-[10px] text-slate-400">{r.subtitle}</p>
                  </div>
                </div>
                <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                  {r.group}
                </span>
              </button>
            );
          })}

          {results.length === 0 && (
            <div className="py-10 text-center text-xs text-slate-400">
              <History className="mx-auto mb-2 h-6 w-6 opacity-40" />
              No matching scenarios, templates, or pages found.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
