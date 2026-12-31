'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Blocks, Download, Edit3, FileCode2, Loader2, Plus, RefreshCw, Search, Trash2, Upload,
} from 'lucide-react';
import { useAdmin } from './AdminProvider';
import { AdminModal, numField, strField } from './AdminUiHelpers';

const CATEGORIES = ['trigger', 'http', 'flow', 'telegram', 'social', 'email', 'ai', 'utility'];
const HTTP_METHODS = ['POST', 'GET', 'PUT', 'PATCH', 'DELETE'];
const FIELD_TYPES = ['text', 'textarea', 'number', 'password_encrypted', 'url', 'select', 'toggle', 'json'];

interface SchemaFieldDraft {
  key: string;
  label: string;
  type: string;
  required: boolean;
  placeholder: string;
}

const EMPTY_FORM = {
  name: '',
  slug: '',
  category: 'utility',
  description: '',
  icon: 'Zap',
  color: '#6366f1',
  version: '1.0.0',
  status: 'Active',
  http_method: 'POST',
  endpoint_template: '',
  headers_json: '',
  body_template: '',
  rate_limit_per_min: '60',
  docs_url: '',
  common_error_hint: '',
  sort_order: '100',
};

export function AdminModulesClient() {
  const { pushToast } = useAdmin();
  const [modules, setModules] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [fields, setFields] = useState<SchemaFieldDraft[]>([]);
  const [saving, setSaving] = useState(false);

  const [jsonModalOpen, setJsonModalOpen] = useState(false);
  const [jsonInput, setJsonInput] = useState('');
  const [importing, setImporting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/modules', { cache: 'no-store' });
      if (!res.ok) return;
      const d = (await res.json()) as { modules?: Record<string, unknown>[] };
      setModules(Array.isArray(d.modules) ? d.modules : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return modules.filter((m) => {
      if (catFilter !== 'all' && strField(m, 'category').toLowerCase() !== catFilter) return false;
      if (!q) return true;
      return (
        strField(m, 'name').toLowerCase().includes(q) ||
        strField(m, 'slug').toLowerCase().includes(q) ||
        strField(m, 'description').toLowerCase().includes(q)
      );
    });
  }, [modules, search, catFilter]);

  function openAdd() {
    setEditingSlug(null);
    setForm(EMPTY_FORM);
    setFields([]);
    setModalOpen(true);
  }

  function openEdit(m: Record<string, unknown>) {
    setEditingSlug(strField(m, 'slug', strField(m, 'id')));
    setForm({
      name: strField(m, 'name'),
      slug: strField(m, 'slug', strField(m, 'id')),
      category: strField(m, 'category', 'utility'),
      description: strField(m, 'description'),
      icon: strField(m, 'icon', 'Zap'),
      color: strField(m, 'color', '#6366f1'),
      version: strField(m, 'version', '1.0.0'),
      status: strField(m, 'status', m.is_active === false ? 'Disabled' : 'Active'),
      http_method: strField(m, 'http_method', 'POST'),
      endpoint_template: strField(m, 'endpoint_template'),
      headers_json: m.headers_template ? JSON.stringify(m.headers_template, null, 2) : '',
      body_template: strField(m, 'body_template'),
      rate_limit_per_min: String(numField(m, 'rate_limit_per_min', 60)),
      docs_url: strField(m, 'docs_url'),
      common_error_hint: strField(m, 'common_error_hint'),
      sort_order: String(numField(m, 'sort_order', 100)),
    });
    const rawSchema = Array.isArray(m.config_schema) ? (m.config_schema as Record<string, unknown>[]) : [];
    setFields(
      rawSchema.map((f) => ({
        key: strField(f, 'key'),
        label: strField(f, 'label'),
        type: strField(f, 'type', 'text'),
        required: Boolean(f.required),
        placeholder: strField(f, 'placeholder'),
      }))
    );
    setModalOpen(true);
  }

  async function saveModule() {
    if (!form.name.trim()) { pushToast('error', 'Module name is required'); return; }
    let parsedHeaders: Record<string, string> | null = null;
    if (form.headers_json.trim()) {
      try {
        parsedHeaders = JSON.parse(form.headers_json) as Record<string, string>;
      } catch {
        pushToast('error', 'Invalid Headers JSON');
        return;
      }
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        slug: (form.slug.trim() || form.name.trim()).toLowerCase().replace(/[^a-z0-9_-]+/g, '_'),
        category: form.category,
        description: form.description.trim(),
        icon: form.icon.trim() || 'Zap',
        color: form.color.trim() || '#6366f1',
        version: form.version.trim() || '1.0.0',
        status: form.status,
        is_active: form.status !== 'Disabled',
        http_method: form.http_method,
        endpoint_template: form.endpoint_template.trim() || null,
        headers_template: parsedHeaders,
        body_template: form.body_template.trim() || null,
        rate_limit_per_min: Number(form.rate_limit_per_min || 60),
        docs_url: form.docs_url.trim(),
        common_error_hint: form.common_error_hint.trim(),
        sort_order: Number(form.sort_order || 100),
        config_schema: fields.filter((f) => f.key.trim()).map((f) => ({
          key: f.key.trim(),
          label: f.label.trim() || f.key.trim(),
          type: f.type,
          required: f.required,
          placeholder: f.placeholder,
        })),
      };
      const res = await fetch('/api/admin/modules', {
        method: editingSlug ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        pushToast('error', 'Save Failed', err.error || 'Could not save module');
        return;
      }
      pushToast('success', editingSlug ? 'Module updated' : 'Module added to Firestore');
      setModalOpen(false);
      void load();
    } finally {
      setSaving(false);
    }
  }

  async function cycleStatus(m: Record<string, unknown>, nextStatus: string) {
    const slug = strField(m, 'slug', strField(m, 'id'));
    const res = await fetch('/api/admin/modules', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug, status: nextStatus, is_active: nextStatus !== 'Disabled' }),
    });
    if (!res.ok) { pushToast('error', 'Status update failed'); return; }
    setModules((prev) => prev.map((x) => (strField(x, 'slug', strField(x, 'id')) === slug ? { ...x, status: nextStatus, is_active: nextStatus !== 'Disabled' } : x)));
    pushToast('success', `${strField(m, 'name')} → ${nextStatus}`);
  }

  async function removeModule(slug: string) {
    const res = await fetch(`/api/admin/modules?slug=${encodeURIComponent(slug)}`, { method: 'DELETE' });
    if (!res.ok) { pushToast('error', 'Delete failed'); return; }
    setModules((prev) => prev.filter((x) => strField(x, 'slug', strField(x, 'id')) !== slug));
    pushToast('success', 'Module deleted');
  }

  async function runJsonImport() {
    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonInput);
    } catch {
      pushToast('error', 'Invalid JSON format');
      return;
    }
    setImporting(true);
    try {
      const res = await fetch('/api/admin/modules/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed),
      });
      const d = (await res.json().catch(() => ({}))) as { importedCount?: number; errors?: string[]; error?: string };
      if (!res.ok) {
        pushToast('error', 'Import Failed', d.error || (d.errors ?? []).join(', '));
        return;
      }
      pushToast('success', `Imported ${d.importedCount ?? 0} module(s)`);
      setJsonModalOpen(false);
      setJsonInput('');
      void load();
    } finally {
      setImporting(false);
    }
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify(modules, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sparkflow_modules.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h1 className="flex items-center gap-2 text-base font-extrabold"><Blocks className="h-5 w-5 text-indigo-500" /> Apps &amp; Module Registry ({filtered.length})</h1>
          <p className="text-xs text-slate-500">Create custom modules visually, import single/batch JSON, toggle Beta/Maintenance, or export JSON</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={openAdd} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white"><Plus className="h-3.5 w-3.5" /> Add Module</button>
          <button type="button" onClick={() => setJsonModalOpen(true)} className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-500/10 px-3 py-2 text-xs font-semibold text-indigo-600 dark:text-indigo-300"><Upload className="h-3.5 w-3.5" /> Import JSON</button>
          <button type="button" onClick={exportJson} disabled={!modules.length} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold disabled:opacity-50 dark:border-slate-700"><Download className="h-3.5 w-3.5" /> Export JSON</button>
          <button type="button" onClick={() => void load()} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700"><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="flex flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-900">
          <Search className="h-3.5 w-3.5 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search module name, slug, or description..." className="w-full bg-transparent outline-none" />
        </div>
        <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-800 dark:bg-slate-900">
          <option value="all">All Categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {loading ? <div className="flex items-center justify-center p-10 text-sm text-slate-500"><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading modules...</div> : (
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
              <tr><th className="px-4 py-2.5">Module</th><th className="px-4 py-2.5">Slug</th><th className="px-4 py-2.5">Category</th><th className="px-4 py-2.5">Method</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((m) => {
                const slug = strField(m, 'slug', strField(m, 'id'));
                const status = strField(m, 'status', m.is_active === false ? 'Disabled' : 'Active');
                return (
                  <tr key={slug}>
                    <td className="px-4 py-2.5">
                      <p className="font-semibold">{strField(m, 'name', slug)}</p>
                      <p className="max-w-xs truncate text-[10px] text-slate-400">{strField(m, 'description')}</p>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-slate-500">{slug}</td>
                    <td className="px-4 py-2.5 text-[11px] capitalize">{strField(m, 'category', 'utility')}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px]">{strField(m, 'http_method', 'POST')}</td>
                    <td className="px-4 py-2.5">
                      <select value={status} onChange={(e) => void cycleStatus(m, e.target.value)}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-bold dark:border-slate-700 dark:bg-slate-950">
                        <option>Active</option>
                        <option>Beta</option>
                        <option>Maintenance</option>
                        <option>Disabled</option>
                      </select>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex gap-1.5">
                        <button type="button" onClick={() => openEdit(m)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold dark:border-slate-700"><Edit3 className="h-3 w-3" /> Edit</button>
                        <button type="button" onClick={() => void removeModule(slug)} className="rounded-lg border border-rose-500/30 p-1 text-rose-500"><Trash2 className="h-3 w-3" /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">No modules found. Click <b>Add Module</b> or <b>Import JSON</b> to create one.</td></tr>}
            </tbody>
          </table>
        )}
      </div>

      <AdminModal open={modalOpen} title={editingSlug ? `Edit Module — ${editingSlug}` : 'Add New Module'} onClose={() => setModalOpen(false)} maxWidth="max-w-3xl">
        <div className="space-y-4 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="mb-1 block font-semibold">Module Name *</label><input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Telegram Send Photo" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
            <div><label className="mb-1 block font-semibold">Slug (auto if blank)</label><input disabled={Boolean(editingSlug)} value={form.slug} onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))} placeholder="e.g. telegram_send_photo" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950" /></div>
            <div><label className="mb-1 block font-semibold">Category</label><select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950">{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></div>
            <div><label className="mb-1 block font-semibold">Status</label><select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"><option>Active</option><option>Beta</option><option>Maintenance</option><option>Disabled</option></select></div>
            <div><label className="mb-1 block font-semibold">HTTP Method</label><select value={form.http_method} onChange={(e) => setForm((f) => ({ ...f, http_method: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950">{HTTP_METHODS.map((m) => <option key={m}>{m}</option>)}</select></div>
            <div><label className="mb-1 block font-semibold">Endpoint URL Template</label><input value={form.endpoint_template} onChange={(e) => setForm((f) => ({ ...f, endpoint_template: e.target.value }))} placeholder="https://api.example.com/v1/send" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-950" /></div>
            <div><label className="mb-1 block font-semibold">Icon (Lucide name)</label><input value={form.icon} onChange={(e) => setForm((f) => ({ ...f, icon: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
            <div><label className="mb-1 block font-semibold">Color Hex</label><input value={form.color} onChange={(e) => setForm((f) => ({ ...f, color: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-950" /></div>
            <div><label className="mb-1 block font-semibold">Rate Limit / Min</label><input type="number" value={form.rate_limit_per_min} onChange={(e) => setForm((f) => ({ ...f, rate_limit_per_min: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
            <div><label className="mb-1 block font-semibold">Sort Order</label><input type="number" value={form.sort_order} onChange={(e) => setForm((f) => ({ ...f, sort_order: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          </div>
          <div><label className="mb-1 block font-semibold">Description</label><textarea rows={2} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="mb-1 block font-semibold">Headers Template (JSON)</label><textarea rows={3} value={form.headers_json} onChange={(e) => setForm((f) => ({ ...f, headers_json: e.target.value }))} placeholder='{"Authorization":"Bearer {{token}}"}' className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[11px] dark:border-slate-700 dark:bg-slate-950" /></div>
            <div><label className="mb-1 block font-semibold">Body Template (JSON/text)</label><textarea rows={3} value={form.body_template} onChange={(e) => setForm((f) => ({ ...f, body_template: e.target.value }))} placeholder='{"text":"{{message}}"}' className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[11px] dark:border-slate-700 dark:bg-slate-950" /></div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-bold">Config Input Fields ({fields.length})</span>
              <button type="button" onClick={() => setFields((prev) => [...prev, { key: '', label: '', type: 'text', required: false, placeholder: '' }])}
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white"><Plus className="h-3 w-3" /> Add Field</button>
            </div>
            <div className="space-y-2">
              {fields.map((fld, idx) => (
                <div key={idx} className="grid items-center gap-2 sm:grid-cols-5">
                  <input value={fld.key} onChange={(e) => setFields((prev) => prev.map((x, i) => i === idx ? { ...x, key: e.target.value } : x))} placeholder="field_key" className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-mono dark:border-slate-700 dark:bg-slate-900" />
                  <input value={fld.label} onChange={(e) => setFields((prev) => prev.map((x, i) => i === idx ? { ...x, label: e.target.value } : x))} placeholder="Field Label" className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 dark:border-slate-700 dark:bg-slate-900" />
                  <select value={fld.type} onChange={(e) => setFields((prev) => prev.map((x, i) => i === idx ? { ...x, type: e.target.value } : x))} className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 dark:border-slate-700 dark:bg-slate-900">{FIELD_TYPES.map((t) => <option key={t}>{t}</option>)}</select>
                  <label className="inline-flex items-center gap-1 text-[11px]"><input type="checkbox" checked={fld.required} onChange={(e) => setFields((prev) => prev.map((x, i) => i === idx ? { ...x, required: e.target.checked } : x))} /> Required</label>
                  <button type="button" onClick={() => setFields((prev) => prev.filter((_, i) => i !== idx))} className="justify-self-end rounded-lg border border-rose-500/30 p-1.5 text-rose-500"><Trash2 className="h-3 w-3" /></button>
                </div>
              ))}
              {fields.length === 0 && <p className="text-[11px] text-slate-400">No input fields added yet.</p>}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-3 py-2 font-semibold dark:border-slate-700">Cancel</button>
            <button type="button" disabled={saving} onClick={() => void saveModule()} className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white">{saving ? 'Saving...' : editingSlug ? 'Update Module' : 'Create Module'}</button>
          </div>
        </div>
      </AdminModal>

      <AdminModal open={jsonModalOpen} title="Import Modules via JSON (Single Object or Array)" onClose={() => setJsonModalOpen(false)} maxWidth="max-w-2xl">
        <div className="space-y-3 text-xs">
          <p className="text-slate-500 flex items-center gap-1.5"><FileCode2 className="h-4 w-4 text-indigo-500" /> Paste a single module JSON object or an array <code>[...]</code>. Missing slugs are created automatically inside Firestore <code>modules</code>.</p>
          <textarea rows={10} value={jsonInput} onChange={(e) => setJsonInput(e.target.value)} placeholder='{"name":"Custom Webhook Ping","slug":"custom_ping","category":"http","http_method":"POST","endpoint_template":"https://example.com/hook"}'
            className="w-full rounded-xl border border-slate-200 bg-slate-950 p-3 font-mono text-[11px] text-emerald-300 dark:border-slate-700" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setJsonModalOpen(false)} className="rounded-xl border border-slate-200 px-3 py-2 font-semibold dark:border-slate-700">Cancel</button>
            <button type="button" disabled={importing} onClick={() => void runJsonImport()} className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white">{importing ? 'Importing...' : 'Run Import'}</button>
          </div>
        </div>
      </AdminModal>
    </div>
  );
}
