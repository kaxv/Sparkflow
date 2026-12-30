'use client';
import { useMemo, useState } from 'react';
import { Code, Download, Edit3, Plus, Save, Search, Trash2, X } from 'lucide-react';
import type { ConnectorHealthStatus } from '@/lib/admin-types';
import { getModuleIcon, ICON_NAMES } from '@/lib/icons';
import type { FieldType, ModuleCategory, ModuleDefinition, ModuleFieldSchema } from '@/lib/types';
import { AdminConfirmDialog } from './admin/AdminConfirmDialog';
import { useAdmin } from './admin/AdminProvider';
import { CustomSelect } from './CustomSelect';

const EXAMPLE_JSON = JSON.stringify({
  slug: 'telegram_custom_alert',
  name: 'Custom Telegram Alert',
  app_key: 'telegram',
  app_name: 'Telegram',
  description: 'Send alert to Telegram using custom JSON module.',
  category: 'telegram',
  icon: 'Bell',
  color: '#0088cc',
  endpoint_template: 'https://api.telegram.org/bot{bot_token}/sendMessage',
  http_method: 'POST',
  body_template: '{"chat_id":"{{chat_id}}","text":"{{message}}","parse_mode":"HTML"}',
  config_schema: [
    { key: 'bot_token', label: 'Bot Token', type: 'password_encrypted', required: true },
    { key: 'chat_id', label: 'Chat ID', type: 'text', required: true, default_value: '' },
    { key: 'message', label: 'Message', type: 'textarea', required: true, default_value: '{{title}}' },
  ],
  output_fields: [{ key: 'ok', label: 'ok', type: 'boolean' }],
}, null, 2);

const EMPTY_MODULE: Partial<ModuleDefinition> = {
  slug: '', name: '', app_key: '', app_name: '', description: '', category: 'utility',
  icon: 'Blocks', color: '#6366f1', endpoint_template: '', http_method: 'POST', body_template: '',
  config_schema: [], is_active: true, sort_order: 100,
};

const CATEGORY_OPTIONS: { label: string; value: ModuleCategory }[] = [
  { label: 'Trigger', value: 'trigger' }, { label: 'Social Media', value: 'social' },
  { label: 'YouTube / Video', value: 'video' }, { label: 'Telegram', value: 'telegram' },
  { label: 'HTTP & Files', value: 'http' }, { label: 'Flow / Router', value: 'flow' },
  { label: 'Email / Gmail', value: 'email' }, { label: 'AI', value: 'ai' }, { label: 'Utility', value: 'utility' },
];

const FIELD_TYPE_OPTIONS: { label: string; value: FieldType }[] = [
  { label: 'Text', value: 'text' }, { label: 'Textarea', value: 'textarea' }, { label: 'Number', value: 'number' },
  { label: 'Secret (Encrypted)', value: 'password_encrypted' }, { label: 'URL', value: 'url' },
  { label: 'Variable Mapper', value: 'variable_mapper' }, { label: 'Custom Dropdown', value: 'select' },
  { label: 'Multi-Select', value: 'multi_select' }, { label: 'Toggle', value: 'toggle' },
  { label: 'Key:Value', value: 'key_value' }, { label: 'JSON', value: 'json' },
];

export function AdminModulesClient({ initialModules }: { initialModules: ModuleDefinition[] }) {
  const { connectors, updateAdminState, recordAudit, pushToast, hasPerm } = useAdmin();
  const [modules, setModules] = useState<ModuleDefinition[]>(initialModules);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [editing, setEditing] = useState<Partial<ModuleDefinition> | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showJson, setShowJson] = useState(false);
  const [jsonCode, setJsonCode] = useState(EXAMPLE_JSON);
  const [overwrite, setOverwrite] = useState(true);
  const [jsonResult, setJsonResult] = useState<string | null>(null);
  const [runningJson, setRunningJson] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState<{ kind: 'disable' | 'delete'; mod: ModuleDefinition } | null>(null);

  const canManage = hasPerm('modules.manage');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return modules.filter((m) => {
      if (catFilter !== 'all' && m.category !== catFilter) return false;
      if (!q) return true;
      return m.name.toLowerCase().includes(q) || m.slug.toLowerCase().includes(q) || (m.app_name || '').toLowerCase().includes(q);
    });
  }, [modules, search, catFilter]);

  async function refresh() {
    const res = await fetch('/api/admin/modules');
    if (res.ok) setModules(await res.json());
  }

  async function applyToggleActive(mod: ModuleDefinition) {
    const res = await fetch(`/api/admin/modules/${mod.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active: !mod.is_active }),
    });
    if (res.ok) {
      recordAudit('module.toggled', mod.slug, { is_active: mod.is_active }, { is_active: !mod.is_active });
      pushToast('success', `${mod.name} ${mod.is_active ? 'Disabled' : 'Enabled'}`);
      void refresh();
    }
  }

  async function executeDelete(mod: ModuleDefinition) {
    const res = await fetch(`/api/admin/modules/${mod.id}${mod.is_system ? '?force=true' : ''}`, { method: 'DELETE' });
    if (res.ok) {
      recordAudit('module.deleted', mod.slug, { name: mod.name, is_system: mod.is_system }, { deleted: true });
      pushToast('info', 'Module Deleted', mod.name);
      void refresh();
    }
  }

  async function runJsonImport() {
    setRunningJson(true); setJsonResult(null);
    const res = await fetch('/api/admin/modules/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ json: jsonCode, overwrite }),
    });
    const data = (await res.json().catch(() => ({}))) as { created?: string[]; updated?: string[]; errors?: string[]; error?: string };
    setRunningJson(false);
    if (!res.ok) { setJsonResult(`Error: ${data.error || 'Import failed'}`); return; }
    setJsonResult([data.created?.length ? `Created: ${data.created.join(', ')}` : '', data.updated?.length ? `Updated: ${data.updated.join(', ')}` : '', data.errors?.length ? `Errors: ${data.errors.join(' | ')}` : ''].filter(Boolean).join('\n') || 'Done.');
    recordAudit('module.json_imported', 'module_definitions', null, { created: data.created?.length ?? 0, updated: data.updated?.length ?? 0 });
    void refresh();
  }

  async function save() {
    if (!editing) return;
    setSaving(true); setError(null);
    const isUpdate = Boolean(editing.id);
    const res = await fetch(isUpdate ? `/api/admin/modules/${editing.id}` : '/api/admin/modules', {
      method: isUpdate ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(editing),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    setSaving(false);
    if (!res.ok) { setError(data.error || 'Save failed'); return; }
    recordAudit(isUpdate ? 'module.updated' : 'module.created', editing.slug || editing.name || 'module', null, { name: editing.name });
    setEditing(null);
    void refresh();
  }

  function setConnectorBadge(slug: string, nextStatus: ConnectorHealthStatus) {
    updateAdminState((p) => {
      const exists = p.connectors.some((c) => c.slug === slug);
      if (!exists) return p;
      return { ...p, connectors: p.connectors.map((c) => (c.slug === slug ? { ...c, status: nextStatus } : c)) };
    });
    recordAudit('connector.stage_changed', slug, null, { status: nextStatus });
    pushToast('info', `${slug} marked ${nextStatus}`);
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Apps &amp; Module Registry ({modules.length})</h2>
          <p className="text-xs text-slate-500">Global connectors, Beta/Maintenance toggles, version diagnostics &amp; JSON Code auto-creator.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={!canManage} onClick={() => { setJsonResult(null); setShowJson(true); }} className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-500/10 px-3.5 py-2 text-xs font-semibold text-indigo-600 disabled:opacity-40 dark:text-indigo-300"><Code className="h-3.5 w-3.5" /> Create via JSON</button>
          <button type="button" disabled={!canManage} onClick={() => setEditing({ ...EMPTY_MODULE, config_schema: [] })} className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 disabled:opacity-40"><Plus className="h-3.5 w-3.5" /> Add Module</button>
        </div>
      </div>

      {/* Connector Diagnostics Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {connectors.slice(0, 4).map((c) => (
          <div key={c.slug} className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-xs font-bold">{c.name}</p>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[9px] dark:bg-slate-800">{c.version}</span>
            </div>
            <div className="mt-2 flex items-center justify-between text-[10px]">
              <span className="text-slate-400">{c.rateLimitPerMin} req/m · {c.runs24h} runs</span>
              <span className={`font-bold ${c.errorRate24h >= 3 ? 'text-rose-500' : 'text-emerald-600'}`}>{c.errorRate24h}% err</span>
            </div>
            <div className="mt-2">
              <CustomSelect compact value={c.status} onChange={(v) => setConnectorBadge(c.slug, v as ConnectorHealthStatus)} options={['Active', 'Beta', 'Maintenance', 'Disabled']} />
            </div>
          </div>
        ))}
      </div>

      {showJson && (
        <div className="space-y-3 rounded-2xl border border-indigo-400/40 bg-white p-4 dark:bg-slate-900">
          <div className="flex items-center justify-between"><h3 className="text-sm font-bold">Run JSON Code → Auto Create Module</h3><button type="button" onClick={() => setShowJson(false)}><X className="h-4 w-4" /></button></div>
          <textarea rows={12} value={jsonCode} onChange={(e) => setJsonCode(e.target.value)} className="w-full rounded-xl border bg-slate-950 p-3 font-mono text-xs text-emerald-300 dark:border-slate-700" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button type="button" onClick={() => setOverwrite((v) => !v)} className="inline-flex items-center gap-2 text-xs">
              <span className={`h-4 w-7 rounded-full p-0.5 ${overwrite ? 'bg-indigo-600' : 'bg-slate-400'}`}><span className={`block h-3 w-3 rounded-full bg-white transition-transform ${overwrite ? 'translate-x-3' : 'translate-x-0'}`} /></span>
              Overwrite existing slug
            </button>
            <div className="flex gap-2">
              <button type="button" onClick={() => setJsonCode(EXAMPLE_JSON)} className="rounded-lg border px-3 py-1.5 text-xs dark:border-slate-700">Example</button>
              <button type="button" disabled={runningJson} onClick={() => void runJsonImport()} className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white">{runningJson ? 'Running...' : 'Run JSON & Create'}</button>
            </div>
          </div>
          {jsonResult && <pre className="whitespace-pre-wrap rounded-lg bg-slate-100 p-2.5 text-xs dark:bg-slate-950 dark:text-emerald-300">{jsonResult}</pre>}
        </div>
      )}

      {/* Search & Category Bar */}
      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search module name, slug, or app..." className="w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900" />
        </div>
        <CustomSelect compact className="w-44" value={catFilter} onChange={setCatFilter} options={[{ label: 'All Categories', value: 'all' }, ...CATEGORY_OPTIONS]} />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full min-w-[700px] text-left text-xs">
          <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
            <tr><th className="px-4 py-2.5">Module</th><th className="px-4 py-2.5">App Group</th><th className="px-4 py-2.5">Category</th><th className="px-4 py-2.5">Type</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5 text-right">Actions</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((m) => {
              const Icon = getModuleIcon(m.icon);
              return (
                <tr key={m.id}>
                  <td className="px-4 py-2.5 font-medium"><div className="flex items-center gap-2"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white" style={{ backgroundColor: m.color || '#6366f1' }}><Icon className="h-3.5 w-3.5" /></span><div className="min-w-0"><p className="truncate font-semibold">{m.name}</p><p className="truncate font-mono text-[10px] text-slate-400">{m.slug}</p></div></div></td>
                  <td className="px-4 py-2.5 text-slate-500">{m.app_name || '—'}</td>
                  <td className="px-4 py-2.5 capitalize">{m.category}</td>
                  <td className="px-4 py-2.5"><span className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${m.is_system ? 'bg-indigo-500/15 text-indigo-500' : 'bg-slate-100 text-slate-500 dark:bg-slate-800'}`}>{m.is_system ? 'Core' : 'Custom'}</span></td>
                  <td className="px-4 py-2.5">
                    <button
                      type="button"
                      disabled={!canManage}
                      onClick={() => m.is_active ? setConfirmTarget({ kind: 'disable', mod: m }) : void applyToggleActive(m)}
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold disabled:opacity-40 ${m.is_active ? 'bg-emerald-500/15 text-emerald-600' : 'bg-slate-500/15 text-slate-400'}`}
                    >
                      {m.is_active ? 'Active' : 'Disabled'}
                    </button>
                  </td>
                  <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-1">
                    <button type="button" onClick={() => { setJsonCode(JSON.stringify(m, null, 2)); setShowJson(true); }} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800" title="Export JSON"><Download className="h-3.5 w-3.5" /></button>
                    <button type="button" disabled={!canManage} onClick={() => setEditing(JSON.parse(JSON.stringify(m)))} className="rounded p-1 hover:bg-slate-100 disabled:opacity-40 dark:hover:bg-slate-800" title="Edit"><Edit3 className="h-3.5 w-3.5" /></button>
                    <button type="button" disabled={!canManage} onClick={() => setConfirmTarget({ kind: 'delete', mod: m })} className="rounded p-1 text-rose-500 disabled:opacity-40" title="Delete"><Trash2 className="h-3.5 w-3.5" /></button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/60 p-3">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between"><h3 className="text-base font-bold">{editing.id ? 'Edit Module' : 'Create Module'}</h3><button type="button" onClick={() => setEditing(null)}><X className="h-4 w-4" /></button></div>
            {error && <p className="rounded bg-rose-500/15 p-2 text-xs text-rose-500">{error}</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              <input value={editing.name || ''} onChange={(e) => setEditing({ ...editing, name: e.target.value, slug: editing.id ? editing.slug : e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '_') })} placeholder="Module Name" className="rounded-lg border px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950" />
              <input disabled={Boolean(editing.id)} value={editing.slug || ''} onChange={(e) => setEditing({ ...editing, slug: e.target.value })} placeholder="slug_key" className="rounded-lg border px-2.5 py-1.5 text-xs font-mono disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950" />
              <input value={editing.app_name || ''} onChange={(e) => setEditing({ ...editing, app_name: e.target.value, app_key: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '_') })} placeholder="App Group Name (e.g. Telegram)" className="rounded-lg border px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950" />
              <CustomSelect compact value={editing.category || 'utility'} onChange={(v) => setEditing({ ...editing, category: v as ModuleCategory })} options={CATEGORY_OPTIONS} />
              <CustomSelect compact searchable value={editing.icon || 'Blocks'} onChange={(v) => setEditing({ ...editing, icon: v })} options={ICON_NAMES} />
              <div className="flex items-center gap-2"><input type="color" value={editing.color || '#6366f1'} onChange={(e) => setEditing({ ...editing, color: e.target.value })} className="h-8 w-12 rounded border" /><input value={editing.endpoint_template || ''} onChange={(e) => setEditing({ ...editing, endpoint_template: e.target.value })} placeholder="Endpoint URL template" className="flex-1 rounded-lg border px-2.5 py-1.5 text-xs font-mono dark:border-slate-700 dark:bg-slate-950" /></div>
            </div>
            <input value={editing.description || ''} onChange={(e) => setEditing({ ...editing, description: e.target.value })} placeholder="Description" className="w-full rounded-lg border px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950" />
            <div className="space-y-2 border-t pt-3 dark:border-slate-800">
              <div className="flex items-center justify-between"><span className="text-xs font-semibold">Input Value Boxes</span><button type="button" onClick={() => setEditing({ ...editing, config_schema: [...(editing.config_schema ?? []), { key: `field_${(editing.config_schema?.length ?? 0) + 1}`, label: 'Field', type: 'text' }] })} className="rounded bg-indigo-600 px-2 py-1 text-[11px] text-white">+ Box</button></div>
              {(editing.config_schema ?? []).map((f: ModuleFieldSchema, i: number) => (
                <div key={i} className="space-y-1 rounded-lg border p-2 dark:border-slate-700">
                  <div className="grid gap-1.5 sm:grid-cols-12">
                    <input value={f.key} onChange={(e) => { const list = [...(editing.config_schema ?? [])]; list[i] = { ...f, key: e.target.value.replace(/[^a-z0-9_]/gi, '') }; setEditing({ ...editing, config_schema: list }); }} placeholder="key" className="sm:col-span-3 rounded border px-2 py-1 text-[11px] font-mono dark:border-slate-700 dark:bg-slate-950" />
                    <input value={f.label} onChange={(e) => { const list = [...(editing.config_schema ?? [])]; list[i] = { ...f, label: e.target.value }; setEditing({ ...editing, config_schema: list }); }} placeholder="Label" className="sm:col-span-4 rounded border px-2 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-950" />
                    <div className="sm:col-span-4"><CustomSelect compact searchable value={f.type} onChange={(v) => { const list = [...(editing.config_schema ?? [])]; list[i] = { ...f, type: v as FieldType }; setEditing({ ...editing, config_schema: list }); }} options={FIELD_TYPE_OPTIONS} /></div>
                    <button type="button" onClick={() => setEditing({ ...editing, config_schema: (editing.config_schema ?? []).filter((_, idx) => idx !== i) })} className="sm:col-span-1 text-rose-500"><Trash2 className="h-3.5 w-3.5 mx-auto" /></button>
                  </div>
                  {(f.type === 'select' || f.type === 'multi_select') && (
                    <input
                      value={(f.options ?? []).map((o) => (typeof o === 'string' ? o : o.value)).join(', ')}
                      onChange={(e) => { const list = [...(editing.config_schema ?? [])]; list[i] = { ...f, options: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) }; setEditing({ ...editing, config_schema: list }); }}
                      placeholder="Dropdown options (comma separated)"
                      className="w-full rounded border px-2 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-950"
                    />
                  )}
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t dark:border-slate-800">
              <button type="button" onClick={() => setEditing(null)} className="rounded-lg border px-3 py-1.5 text-xs dark:border-slate-700">Cancel</button>
              <button type="button" disabled={saving} onClick={() => void save()} className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white"><Save className="h-3.5 w-3.5" /> Save</button>
            </div>
          </div>
        </div>
      )}

      <AdminConfirmDialog
        open={Boolean(confirmTarget)}
        title={confirmTarget?.kind === 'disable' ? 'Disable Live Module?' : 'Delete Module Definition?'}
        message={confirmTarget?.kind === 'disable' ? `Disabling "${confirmTarget.mod.name}" may halt active scenarios that rely on it.` : `Delete "${confirmTarget?.mod.name}" (${confirmTarget?.mod.is_system ? 'CORE system module' : 'custom module'}) from the registry?`}
        requireText={confirmTarget?.kind === 'disable' ? 'DISABLE' : 'DELETE'}
        confirmLabel={confirmTarget?.kind === 'disable' ? 'Disable Module' : 'Force Delete'}
        onConfirm={() => {
          const t = confirmTarget; setConfirmTarget(null);
          if (!t) return;
          if (t.kind === 'disable') void applyToggleActive(t.mod);
          else void executeDelete(t.mod);
        }}
        onCancel={() => setConfirmTarget(null)}
      />
    </div>
  );
}
