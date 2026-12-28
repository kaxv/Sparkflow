'use client';
import { useState } from 'react';
import { Plus, Edit3, Trash2, Save, X, Code, Download } from 'lucide-react';
import { getModuleIcon, ICON_NAMES } from '@/lib/icons';
import type { FieldType, ModuleCategory, ModuleDefinition, ModuleFieldSchema } from '@/lib/types';
import { CustomSelect } from './CustomSelect';

const EXAMPLE_JSON = JSON.stringify(
  {
    slug: 'telegram_custom_notify',
    name: 'Telegram Custom Alert',
    description: 'Send formatted message using custom JSON-created module.',
    category: 'telegram',
    icon: 'Bell',
    color: '#0088cc',
    endpoint_template: 'https://api.telegram.org/bot{bot_token}/sendMessage',
    http_method: 'POST',
    body_template: '{"chat_id":"{{chat_id}}","text":"{{message}}","parse_mode":"HTML"}',
    config_schema: [
      { key: 'bot_token', label: 'Bot Token', type: 'password_encrypted', required: true, placeholder: '123456:ABC...' },
      { key: 'chat_id', label: 'Chat ID', type: 'text', required: true, default_value: '', placeholder: '-100...' },
      { key: 'message', label: 'Message Text', type: 'textarea', required: true, default_value: '{{title}}' },
    ],
    output_fields: [{ key: 'ok', label: 'ok', type: 'boolean' }],
  },
  null,
  2
);

const EMPTY_MODULE: Partial<ModuleDefinition> = {
  slug: '',
  name: '',
  description: '',
  category: 'utility',
  icon: 'Blocks',
  color: '#6366f1',
  endpoint_template: '',
  http_method: 'POST',
  body_template: '',
  config_schema: [],
  is_active: true,
  sort_order: 100,
};

const CATEGORY_OPTIONS: { label: string; value: ModuleCategory }[] = [
  { label: 'Trigger', value: 'trigger' },
  { label: 'HTTP & Files', value: 'http' },
  { label: 'Flow / Router', value: 'flow' },
  { label: 'Telegram', value: 'telegram' },
  { label: 'Social Media', value: 'social' },
  { label: 'Email', value: 'email' },
  { label: 'AI', value: 'ai' },
  { label: 'Utility', value: 'utility' },
];

const FIELD_TYPE_OPTIONS: { label: string; value: FieldType }[] = [
  { label: 'Text', value: 'text' },
  { label: 'Textarea (Multi-line)', value: 'textarea' },
  { label: 'Number', value: 'number' },
  { label: 'Secret (AES-256 Encrypted)', value: 'password_encrypted' },
  { label: 'URL', value: 'url' },
  { label: 'Variable Mapper', value: 'variable_mapper' },
  { label: 'Custom Dropdown (Select)', value: 'select' },
  { label: 'Multi-Select Dropdown', value: 'multi_select' },
  { label: 'Toggle Switch', value: 'toggle' },
  { label: 'Key:Value Headers/Params', value: 'key_value' },
  { label: 'JSON Box', value: 'json' },
];

export function AdminModulesClient({ initialModules }: { initialModules: ModuleDefinition[] }) {
  const [modules, setModules] = useState<ModuleDefinition[]>(initialModules);
  const [editing, setEditing] = useState<Partial<ModuleDefinition> | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // JSON Code Importer
  const [showJsonImporter, setShowJsonImporter] = useState(false);
  const [jsonCode, setJsonCode] = useState(EXAMPLE_JSON);
  const [overwriteExisting, setOverwriteExisting] = useState(true);
  const [jsonResult, setJsonResult] = useState<string | null>(null);
  const [runningJson, setRunningJson] = useState(false);

  async function refresh() {
    const res = await fetch('/api/admin/modules');
    if (res.ok) setModules((await res.json()) as ModuleDefinition[]);
  }

  async function toggleActive(mod: ModuleDefinition) {
    await fetch(`/api/admin/modules/${mod.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active: !mod.is_active }),
    });
    void refresh();
  }

  async function remove(mod: ModuleDefinition) {
    if (!confirm(`Delete module "${mod.name}"?`)) return;
    await fetch(`/api/admin/modules/${mod.id}`, { method: 'DELETE' });
    void refresh();
  }

  function exportJson(mod: ModuleDefinition) {
    const clean = {
      slug: mod.slug,
      name: mod.name,
      description: mod.description,
      category: mod.category,
      icon: mod.icon,
      color: mod.color,
      endpoint_template: mod.endpoint_template,
      http_method: mod.http_method,
      headers_template: mod.headers_template ?? undefined,
      body_template: mod.body_template ?? undefined,
      config_schema: mod.config_schema,
      output_fields: mod.output_fields ?? [],
    };
    setJsonCode(JSON.stringify(clean, null, 2));
    setJsonResult(null);
    setShowJsonImporter(true);
  }

  async function runJsonImport() {
    setRunningJson(true);
    setJsonResult(null);
    const res = await fetch('/api/admin/modules/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ json: jsonCode, overwrite: overwriteExisting }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      created?: string[];
      updated?: string[];
      errors?: string[];
      error?: string;
    };
    setRunningJson(false);
    if (!res.ok) {
      setJsonResult(`Error: ${data.error || 'Import failed'}`);
      return;
    }
    const parts: string[] = [];
    if (data.created?.length) parts.push(`Created (${data.created.length}): ${data.created.join(', ')}`);
    if (data.updated?.length) parts.push(`Updated (${data.updated.length}): ${data.updated.join(', ')}`);
    if (data.errors?.length) parts.push(`Errors: ${data.errors.join(' | ')}`);
    setJsonResult(parts.join('\n') || 'Done.');
    void refresh();
  }

  async function save() {
    if (!editing) return;
    setSaving(true);
    setError(null);
    const isUpdate = Boolean(editing.id);
    const res = await fetch(
      isUpdate ? `/api/admin/modules/${editing.id}` : '/api/admin/modules',
      {
        method: isUpdate ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editing),
      }
    );
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    setSaving(false);
    if (!res.ok) {
      setError(data.error || 'Save failed');
      return;
    }
    setEditing(null);
    void refresh();
  }

  function addSchemaField() {
    if (!editing) return;
    const next: ModuleFieldSchema = {
      key: `field_${(editing.config_schema?.length ?? 0) + 1}`,
      label: 'New Value Box',
      type: 'text',
      required: false,
      default_value: '',
      placeholder: '',
    };
    setEditing({ ...editing, config_schema: [...(editing.config_schema ?? []), next] });
  }

  function updateSchemaField(idx: number, patch: Partial<ModuleFieldSchema>) {
    if (!editing) return;
    const list = [...(editing.config_schema ?? [])];
    list[idx] = { ...list[idx], ...patch };
    setEditing({ ...editing, config_schema: list });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Admin · Module Manager ({modules.length})</h1>
          <p className="text-xs text-slate-500">
            Visual CRUD ya seedha JSON code run karke naya module (value boxes + API template) create karein.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => { setJsonResult(null); setShowJsonImporter(true); }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-3.5 py-2 text-xs font-semibold text-indigo-600 hover:bg-indigo-500/20 dark:text-indigo-300"
          >
            <Code className="h-3.5 w-3.5" />
            Create via JSON
          </button>
          <button
            onClick={() => setEditing({ ...EMPTY_MODULE, config_schema: [] })}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-600"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Module
          </button>
        </div>
      </div>

      {/* JSON Importer Panel */}
      {showJsonImporter && (
        <div className="space-y-3 rounded-xl border border-indigo-400/40 bg-white p-4 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold">Run JSON Code → Auto Create Module</h2>
              <p className="text-[11px] text-slate-500">Single JSON object ya array of modules paste karein — value boxes (`config_schema`) automatically ban jayenge.</p>
            </div>
            <button onClick={() => setShowJsonImporter(false)}><X className="h-4 w-4" /></button>
          </div>

          <textarea
            rows={12}
            value={jsonCode}
            onChange={(e) => setJsonCode(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-slate-950 p-3 font-mono text-xs text-emerald-300 dark:border-slate-700"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setOverwriteExisting((v) => !v)}
              className="inline-flex items-center gap-2 text-xs"
            >
              <span className={`h-4 w-7 rounded-full p-0.5 transition ${overwriteExisting ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'}`}>
                <span className={`block h-3 w-3 rounded-full bg-white transition-transform ${overwriteExisting ? 'translate-x-3' : 'translate-x-0'}`} />
              </span>
              Overwrite if slug already exists
            </button>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setJsonCode(EXAMPLE_JSON)}
                className="rounded-lg border px-3 py-1.5 text-xs dark:border-slate-700"
              >
                Load Example
              </button>
              <button
                type="button"
                disabled={runningJson}
                onClick={() => void runJsonImport()}
                className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {runningJson ? 'Running…' : 'Run JSON & Create Module'}
              </button>
            </div>
          </div>

          {jsonResult && (
            <pre className="whitespace-pre-wrap rounded-lg bg-slate-100 p-2.5 text-xs dark:bg-slate-950 dark:text-emerald-300">
              {jsonResult}
            </pre>
          )}
        </div>
      )}

      {/* Existing Modules Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 uppercase text-slate-500 dark:bg-slate-800/50">
            <tr>
              <th className="px-4 py-2.5">Module</th>
              <th className="px-4 py-2.5">Slug</th>
              <th className="px-4 py-2.5">Category</th>
              <th className="px-4 py-2.5">Fields</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {modules.map((m) => {
              const Icon = getModuleIcon(m.icon);
              return (
                <tr key={m.id}>
                  <td className="px-4 py-2.5 font-medium">
                    <div className="flex items-center gap-2">
                      <span
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-white"
                        style={{ backgroundColor: m.color || '#6366f1' }}
                      >
                        <Icon className="h-3 w-3" />
                      </span>
                      <span className="truncate">{m.name}</span>
                      {m.is_system && (
                        <span className="rounded bg-slate-200 px-1 py-0.5 text-[9px] font-semibold dark:bg-slate-800">
                          CORE
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[11px] text-slate-500">{m.slug}</td>
                  <td className="px-4 py-2.5 capitalize">{m.category}</td>
                  <td className="px-4 py-2.5">{m.config_schema?.length ?? 0}</td>
                  <td className="px-4 py-2.5">
                    <button
                      onClick={() => void toggleActive(m)}
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        m.is_active ? 'bg-emerald-500/15 text-emerald-500' : 'bg-slate-500/15 text-slate-400'
                      }`}
                    >
                      {m.is_active ? 'Active' : 'Disabled'}
                    </button>
                  </td>
                  <td className="px-4 py-2.5 text-right space-x-1 whitespace-nowrap">
                    <button title="Export JSON" onClick={() => exportJson(m)} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800">
                      <Download className="h-3.5 w-3.5" />
                    </button>
                    <button title="Edit" onClick={() => setEditing(JSON.parse(JSON.stringify(m)))} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800">
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button title="Delete" onClick={() => void remove(m)} className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Modal (ZERO native <select>!) */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border bg-white p-5 space-y-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">{editing.id ? 'Edit Module' : 'Create Module'}</h2>
              <button onClick={() => setEditing(null)}><X className="h-4 w-4" /></button>
            </div>
            {error && <p className="rounded bg-rose-500/15 p-2 text-xs text-rose-500">{error}</p>}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-[11px] font-medium">Module Name</label>
                <input
                  value={editing.name || ''}
                  onChange={(e) => {
                    const nm = e.target.value;
                    setEditing({
                      ...editing,
                      name: nm,
                      slug: editing.id ? editing.slug : nm.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
                    });
                  }}
                  className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="text-[11px] font-medium">Slug (unique key)</label>
                <input
                  disabled={Boolean(editing.id)}
                  value={editing.slug || ''}
                  onChange={(e) => setEditing({ ...editing, slug: e.target.value })}
                  className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs font-mono disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="text-[11px] font-medium">Category</label>
                <CustomSelect
                  compact
                  className="mt-1"
                  value={editing.category || 'utility'}
                  onChange={(v) => setEditing({ ...editing, category: v as ModuleCategory })}
                  options={CATEGORY_OPTIONS}
                />
              </div>
              <div className="flex gap-2">
                <div className="flex-1">
                  <label className="text-[11px] font-medium">Icon</label>
                  <CustomSelect
                    compact
                    searchable
                    className="mt-1"
                    value={editing.icon || 'Blocks'}
                    onChange={(v) => setEditing({ ...editing, icon: v })}
                    options={ICON_NAMES}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-medium block">Color</label>
                  <input
                    type="color"
                    value={editing.color || '#6366f1'}
                    onChange={(e) => setEditing({ ...editing, color: e.target.value })}
                    className="mt-1 h-8 w-10 rounded border cursor-pointer"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-medium">Description</label>
              <input
                value={editing.description || ''}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <div className="sm:col-span-3">
                <label className="text-[11px] font-medium">Endpoint Template (optional; supports {'{field_key}'})</label>
                <input
                  value={editing.endpoint_template || ''}
                  onChange={(e) => setEditing({ ...editing, endpoint_template: e.target.value })}
                  placeholder="https://api.example.com/v1/{action}"
                  className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs font-mono dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="text-[11px] font-medium">Method</label>
                <CustomSelect
                  compact
                  className="mt-1"
                  value={editing.http_method || 'POST'}
                  onChange={(v) => setEditing({ ...editing, http_method: v as ModuleDefinition['http_method'] })}
                  options={['POST', 'GET', 'PUT', 'PATCH', 'DELETE']}
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-medium">Body Template JSON (optional; supports {'{{var}}'})</label>
              <textarea
                rows={2}
                value={editing.body_template || ''}
                onChange={(e) => setEditing({ ...editing, body_template: e.target.value })}
                placeholder='{"title":"{{title}}"}'
                className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs font-mono dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            {/* Dynamic Value Boxes Schema Builder */}
            <div className="space-y-2 border-t pt-3 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">Input Value Boxes (`config_schema`)</span>
                <button type="button" onClick={addSchemaField} className="inline-flex items-center gap-1 rounded bg-indigo-600 px-2 py-1 text-[11px] font-medium text-white">
                  <Plus className="h-3 w-3" /> Add Box
                </button>
              </div>
              {(editing.config_schema ?? []).map((f, i) => (
                <div key={i} className="grid gap-1.5 rounded-lg border p-2 sm:grid-cols-12 dark:border-slate-700">
                  <input
                    value={f.key}
                    onChange={(e) => updateSchemaField(i, { key: e.target.value.replace(/[^a-z0-9_]/gi, '') })}
                    placeholder="key"
                    className="sm:col-span-3 rounded border px-2 py-1 text-[11px] font-mono dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    value={f.label}
                    onChange={(e) => updateSchemaField(i, { label: e.target.value })}
                    placeholder="Label"
                    className="sm:col-span-3 rounded border px-2 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-950"
                  />
                  <div className="sm:col-span-3">
                    <CustomSelect
                      compact
                      searchable
                      value={f.type}
                      onChange={(v) => updateSchemaField(i, { type: v as FieldType })}
                      options={FIELD_TYPE_OPTIONS}
                    />
                  </div>
                  <input
                    value={f.default_value || ''}
                    onChange={(e) => updateSchemaField(i, { default_value: e.target.value })}
                    placeholder="default value"
                    className="sm:col-span-2 rounded border px-2 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-950"
                  />
                  <button
                    type="button"
                    onClick={() => setEditing({ ...editing, config_schema: (editing.config_schema ?? []).filter((_, idx) => idx !== i) })}
                    className="sm:col-span-1 flex items-center justify-center text-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t dark:border-slate-800">
              <button onClick={() => setEditing(null)} className="rounded-lg border px-3.5 py-1.5 text-xs dark:border-slate-700">Cancel</button>
              <button disabled={saving} onClick={() => void save()} className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
                <Save className="h-3.5 w-3.5" />
                {saving ? 'Saving…' : 'Save Module'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
