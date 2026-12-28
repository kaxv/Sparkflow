'use client';
import { useState } from 'react';
import { Plus, Edit3, Trash2, Save, X, Code, Download } from 'lucide-react';
import { getModuleIcon, ICON_NAMES } from '@/lib/icons';
import type { FieldType, ModuleCategory, ModuleDefinition, ModuleFieldSchema } from '@/lib/types';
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
  const [modules, setModules] = useState<ModuleDefinition[]>(initialModules);
  const [editing, setEditing] = useState<Partial<ModuleDefinition> | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showJson, setShowJson] = useState(false);
  const [jsonCode, setJsonCode] = useState(EXAMPLE_JSON);
  const [overwrite, setOverwrite] = useState(true);
  const [jsonResult, setJsonResult] = useState<string | null>(null);
  const [runningJson, setRunningJson] = useState(false);

  async function refresh() {
    const res = await fetch('/api/admin/modules');
    if (res.ok) setModules(await res.json());
  }

  async function toggleActive(mod: ModuleDefinition) {
    await fetch(`/api/admin/modules/${mod.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ is_active: !mod.is_active }) });
    void refresh();
  }

  async function remove(mod: ModuleDefinition) {
    const msg = mod.is_system ? `"${mod.name}" is a CORE module. Force delete?` : `Delete "${mod.name}"?`;
    if (!confirm(msg)) return;
    await fetch(`/api/admin/modules/${mod.id}${mod.is_system ? '?force=true' : ''}`, { method: 'DELETE' });
    void refresh();
  }

  async function runJsonImport() {
    setRunningJson(true); setJsonResult(null);
    const res = await fetch('/api/admin/modules/import', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ json: jsonCode, overwrite }) });
    const data = (await res.json().catch(() => ({}))) as { created?: string[]; updated?: string[]; errors?: string[]; error?: string };
    setRunningJson(false);
    if (!res.ok) { setJsonResult(`Error: ${data.error || 'Import failed'}`); return; }
    setJsonResult([data.created?.length ? `Created: ${data.created.join(', ')}` : '', data.updated?.length ? `Updated: ${data.updated.join(', ')}` : '', data.errors?.length ? `Errors: ${data.errors.join(' | ')}` : ''].filter(Boolean).join('\n') || 'Done.');
    void refresh();
  }

  async function save() {
    if (!editing) return;
    setSaving(true); setError(null);
    const isUpdate = Boolean(editing.id);
    const res = await fetch(isUpdate ? `/api/admin/modules/${editing.id}` : '/api/admin/modules', { method: isUpdate ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(editing) });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    setSaving(false);
    if (!res.ok) { setError(data.error || 'Save failed'); return; }
    setEditing(null); void refresh();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Admin · Module Manager ({modules.length})</h1>
          <p className="text-xs text-slate-500">App-grouped modules (Telegram, YouTube, Facebook, Instagram, etc.) + JSON Code auto-creator.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => { setJsonResult(null); setShowJson(true); }} className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-3.5 py-2 text-xs font-semibold text-indigo-600 dark:text-indigo-300"><Code className="h-3.5 w-3.5" /> Create via JSON</button>
          <button onClick={() => setEditing({ ...EMPTY_MODULE, config_schema: [] })} className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white"><Plus className="h-3.5 w-3.5" /> Add Module</button>
        </div>
      </div>

      {showJson && (
        <div className="space-y-3 rounded-2xl border border-indigo-400/40 bg-white p-4 dark:bg-slate-900">
          <div className="flex items-center justify-between"><h2 className="text-sm font-bold">Run JSON Code → Auto Create Module</h2><button onClick={() => setShowJson(false)}><X className="h-4 w-4" /></button></div>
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

      <div className="overflow-x-auto rounded-2xl border bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 uppercase text-slate-500 dark:bg-slate-800/50">
            <tr><th className="px-4 py-2.5">Module</th><th className="px-4 py-2.5">App Group</th><th className="px-4 py-2.5">Category</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5 text-right">Actions</th></tr>
          </thead>
          <tbody className="divide-y dark:divide-slate-800">
            {modules.map((m) => {
              const Icon = getModuleIcon(m.icon);
              return (
                <tr key={m.id}>
                  <td className="px-4 py-2.5 font-medium"><div className="flex items-center gap-2"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white" style={{ backgroundColor: m.color || '#6366f1' }}><Icon className="h-3.5 w-3.5" /></span><span className="truncate">{m.name}</span></div></td>
                  <td className="px-4 py-2.5 text-slate-500">{m.app_name || '—'}</td>
                  <td className="px-4 py-2.5 capitalize">{m.category}</td>
                  <td className="px-4 py-2.5"><button onClick={() => void toggleActive(m)} className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${m.is_active ? 'bg-emerald-500/15 text-emerald-500' : 'bg-slate-500/15 text-slate-400'}`}>{m.is_active ? 'Active' : 'Disabled'}</button></td>
                  <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-1">
                    <button onClick={() => { setJsonCode(JSON.stringify(m, null, 2)); setShowJson(true); }} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800"><Download className="h-3.5 w-3.5" /></button>
                    <button onClick={() => setEditing(JSON.parse(JSON.stringify(m)))} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800"><Edit3 className="h-3.5 w-3.5" /></button>
                    <button onClick={() => void remove(m)} className="rounded p-1 text-rose-500"><Trash2 className="h-3.5 w-3.5" /></button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between"><h2 className="text-base font-bold">{editing.id ? 'Edit Module' : 'Create Module'}</h2><button onClick={() => setEditing(null)}><X className="h-4 w-4" /></button></div>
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
              <button onClick={() => setEditing(null)} className="rounded-lg border px-3 py-1.5 text-xs dark:border-slate-700">Cancel</button>
              <button disabled={saving} onClick={() => void save()} className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white"><Save className="h-3.5 w-3.5" /> Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
