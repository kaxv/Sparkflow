'use client';
import { useState } from 'react';
import { Plus, Edit3, Trash2, Save, X } from 'lucide-react';
import type { FieldType, ModuleDefinition, ModuleFieldSchema } from '@/lib/types';

const EMPTY_MODULE: Partial<ModuleDefinition> = {
  slug: '',
  name: '',
  description: '',
  category: 'action',
  icon: 'Blocks',
  color: '#6366f1',
  endpoint_template: '',
  http_method: 'POST',
  config_schema: [],
  is_active: true,
  sort_order: 10,
};

export function AdminModulesClient({ initialModules }: { initialModules: ModuleDefinition[] }) {
  const [modules, setModules] = useState<ModuleDefinition[]>(initialModules);
  const [editing, setEditing] = useState<Partial<ModuleDefinition> | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    const res = await fetch('/api/admin/modules');
    if (res.ok) setModules(await res.json());
  }

  async function toggleActive(mod: ModuleDefinition) {
    await fetch(`/api/admin/modules/${mod.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active: !mod.is_active }),
    });
    refresh();
  }

  async function remove(mod: ModuleDefinition) {
    if (!confirm(`Delete module "${mod.name}"? Existing workflows referencing it may fail.`)) return;
    await fetch(`/api/admin/modules/${mod.id}`, { method: 'DELETE' });
    refresh();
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
    const data = await res.json();
    setSaving(false);
    if (!res.ok) {
      setError(data.error || 'Save failed');
      return;
    }
    setEditing(null);
    refresh();
  }

  function addSchemaField() {
    if (!editing) return;
    const next: ModuleFieldSchema = {
      key: `field_${(editing.config_schema?.length ?? 0) + 1}`,
      label: 'New Input Field',
      type: 'text',
      required: false,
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Admin · Module Manager</h1>
          <p className="text-sm text-slate-500">
            Add, edit, delete, or disable modules shown in the Visual Builder. Secret fields auto-encrypt via AES-256-GCM.
          </p>
        </div>
        <button
          onClick={() => setEditing({ ...EMPTY_MODULE, config_schema: [] })}
          className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-600"
        >
          <Plus className="h-4 w-4" />
          Add New Module
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/50">
            <tr>
              <th className="px-4 py-3">Module</th>
              <th className="px-4 py-3">Slug</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Fields</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {modules.map((m) => (
              <tr key={m.id}>
                <td className="px-4 py-3 font-medium">
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full" style={{ backgroundColor: m.color }} />
                    {m.name}
                    {m.is_system && (
                      <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold dark:bg-slate-800">
                        CORE
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 font-mono text-xs text-slate-500">{m.slug}</td>
                <td className="px-4 py-3 capitalize">{m.category}</td>
                <td className="px-4 py-3">{m.config_schema?.length ?? 0}</td>
                <td className="px-4 py-3">
                  <button
                    onClick={() => toggleActive(m)}
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      m.is_active ? 'bg-emerald-500/15 text-emerald-500' : 'bg-slate-500/15 text-slate-400'
                    }`}
                  >
                    {m.is_active ? 'Active' : 'Disabled'}
                  </button>
                </td>
                <td className="px-4 py-3 text-right space-x-2">
                  <button
                    onClick={() => setEditing(JSON.parse(JSON.stringify(m)))}
                    className="rounded p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => remove(m)}
                    className="rounded p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 dark:bg-slate-900 border dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">{editing.id ? 'Edit Module' : 'Create New Module'}</h2>
              <button onClick={() => setEditing(null)}><X className="h-5 w-5" /></button>
            </div>

            {error && <p className="rounded bg-rose-500/15 p-2 text-xs text-rose-500">{error}</p>}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium">Module Name</label>
                <input
                  value={editing.name || ''}
                  onChange={(e) => {
                    const name = e.target.value;
                    setEditing({
                      ...editing,
                      name,
                      slug: editing.id ? editing.slug : name.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
                    });
                  }}
                  className="mt-1 w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="text-xs font-medium">Slug (unique key)</label>
                <input
                  disabled={Boolean(editing.id)}
                  value={editing.slug || ''}
                  onChange={(e) => setEditing({ ...editing, slug: e.target.value })}
                  className="mt-1 w-full rounded-lg border px-3 py-2 text-sm font-mono disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="text-xs font-medium">Category</label>
                <select
                  value={editing.category || 'action'}
                  onChange={(e) => setEditing({ ...editing, category: e.target.value as ModuleDefinition['category'] })}
                  className="mt-1 w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="trigger">Trigger</option>
                  <option value="downloader">Downloader</option>
                  <option value="action">Action</option>
                  <option value="processor">Processor</option>
                </select>
              </div>
              <div className="flex gap-2">
                <div className="flex-1">
                  <label className="text-xs font-medium">Sort Order</label>
                  <input
                    type="number"
                    value={editing.sort_order ?? 10}
                    onChange={(e) => setEditing({ ...editing, sort_order: Number(e.target.value) })}
                    className="mt-1 w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium block">Color</label>
                  <input
                    type="color"
                    value={editing.color || '#6366f1'}
                    onChange={(e) => setEditing({ ...editing, color: e.target.value })}
                    className="mt-1 h-9 w-12 rounded border cursor-pointer"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="text-xs font-medium">Description</label>
              <input
                value={editing.description || ''}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                className="mt-1 w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <div className="sm:col-span-3">
                <label className="text-xs font-medium">Endpoint Template (optional; supports {'{field_key}'})</label>
                <input
                  value={editing.endpoint_template || ''}
                  onChange={(e) => setEditing({ ...editing, endpoint_template: e.target.value })}
                  placeholder="https://api.telegram.org/bot{bot_token}/sendMessage"
                  className="mt-1 w-full rounded-lg border px-3 py-2 text-sm font-mono dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="text-xs font-medium">Method</label>
                <select
                  value={editing.http_method || 'POST'}
                  onChange={(e) => setEditing({ ...editing, http_method: e.target.value as ModuleDefinition['http_method'] })}
                  className="mt-1 w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="POST">POST</option>
                  <option value="PUT">PUT</option>
                  <option value="PATCH">PATCH</option>
                  <option value="GET">GET</option>
                </select>
              </div>
            </div>

            <div className="space-y-2 border-t pt-4 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">Module Input Fields Schema</span>
                <button
                  type="button"
                  onClick={addSchemaField}
                  className="inline-flex items-center gap-1 rounded bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Field
                </button>
              </div>

              {(editing.config_schema ?? []).map((f, i) => (
                <div key={i} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-12 dark:border-slate-700">
                  <input
                    value={f.key}
                    onChange={(e) => updateSchemaField(i, { key: e.target.value.replace(/[^a-z0-9_]/gi, '') })}
                    placeholder="key"
                    className="sm:col-span-3 rounded border px-2 py-1.5 text-xs font-mono dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    value={f.label}
                    onChange={(e) => updateSchemaField(i, { label: e.target.value })}
                    placeholder="Label"
                    className="sm:col-span-4 rounded border px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                  <select
                    value={f.type}
                    onChange={(e) => updateSchemaField(i, { type: e.target.value as FieldType })}
                    className="sm:col-span-4 rounded border px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="text">Text</option>
                    <option value="textarea">Textarea ({'{{var}}'})</option>
                    <option value="password_encrypted">Secret (Encrypted)</option>
                    <option value="variable_mapper">Variable Mapper</option>
                    <option value="url">URL</option>
                    <option value="select">Select</option>
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({
                        ...editing,
                        config_schema: (editing.config_schema ?? []).filter((_, idx) => idx !== i),
                      })
                    }
                    className="sm:col-span-1 flex items-center justify-center text-rose-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t dark:border-slate-800">
              <button onClick={() => setEditing(null)} className="rounded-lg border px-4 py-2 text-sm dark:border-slate-700">
                Cancel
              </button>
              <button
                onClick={save}
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                {saving ? 'Saving…' : 'Save Module'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
