'use client';

import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Edit3, LayoutTemplate, Loader2, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useAdmin } from './AdminProvider';
import { AdminModal, CollectionBadge, strField } from './AdminUiHelpers';

const EMPTY = { title: '', category: 'Automation', difficulty: 'Beginner', apps: '', description: '', blueprintJson: '{}', featured: false, published: true };

export function AdminTemplatesClient() {
  const { pushToast } = useAdmin();
  const [items, setItems] = useState<Record<string, unknown>[]>([]);
  const [autoCreated, setAutoCreated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/templates', { cache: 'no-store' });
      if (!res.ok) return;
      const d = (await res.json()) as { items?: Record<string, unknown>[]; collectionStatus?: { autoCreated?: boolean } };
      setItems(Array.isArray(d.items) ? d.items : []);
      setAutoCreated(Boolean(d.collectionStatus?.autoCreated));
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  function openNew() { setEditId(null); setForm(EMPTY); setModalOpen(true); }
  function openEdit(item: Record<string, unknown>) {
    setEditId(strField(item, 'id'));
    setForm({
      title: strField(item, 'title'),
      category: strField(item, 'category', 'Automation'),
      difficulty: strField(item, 'difficulty', 'Beginner'),
      apps: Array.isArray(item.apps) ? (item.apps as string[]).join(', ') : strField(item, 'apps'),
      description: strField(item, 'description'),
      blueprintJson: strField(item, 'blueprintJson', '{}'),
      featured: Boolean(item.featured),
      published: item.published !== false,
    });
    setModalOpen(true);
  }

  async function save() {
    if (!form.title.trim()) { pushToast('error', 'Template title required'); return; }
    try { JSON.parse(form.blueprintJson || '{}'); } catch { pushToast('error', 'Invalid Blueprint JSON'); return; }
    const res = await fetch('/api/admin/templates', {
      method: editId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...(editId ? { id: editId } : {}),
        title: form.title.trim(),
        category: form.category.trim(),
        difficulty: form.difficulty,
        apps: form.apps.split(',').map((s) => s.trim()).filter(Boolean),
        description: form.description.trim(),
        blueprintJson: form.blueprintJson,
        featured: form.featured,
        published: form.published,
      }),
    });
    if (!res.ok) { pushToast('error', 'Save failed'); return; }
    pushToast('success', editId ? 'Template updated' : 'Template created');
    setModalOpen(false);
    void load();
  }

  async function remove(id: string) {
    await fetch(`/api/admin/templates?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    setItems((prev) => prev.filter((x) => strField(x, 'id') !== id));
    pushToast('success', 'Template deleted');
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="space-y-1">
          <h1 className="flex items-center gap-2 text-base font-extrabold"><LayoutTemplate className="h-5 w-5 text-violet-500" /> Templates Library CMS ({items.length})</h1>
          <CollectionBadge name="admin_templates" autoCreated={autoCreated} />
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={openNew} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white"><Plus className="h-3.5 w-3.5" /> Add Template</button>
          <button type="button" onClick={() => void load()} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700"><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
        </div>
      </div>

      {loading ? <div className="flex justify-center rounded-2xl border border-slate-200 bg-white p-10 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900"><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading templates...</div> : items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-400 dark:border-slate-800 dark:bg-slate-900">No templates yet. Click <b>Add Template</b>.</div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((t) => {
            const id = strField(t, 'id');
            return (
              <div key={id} className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold">{strField(t, 'title')}</p>
                    <p className="text-[10px] text-slate-400">{strField(t, 'category')} · {strField(t, 'difficulty', 'Beginner')}</p>
                  </div>
                  {Boolean(t.published) && <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
                </div>
                <p className="text-xs text-slate-500 line-clamp-2">{strField(t, 'description', '—')}</p>
                <div className="flex gap-1.5 pt-2">
                  <button type="button" onClick={() => openEdit(t)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold dark:border-slate-700"><Edit3 className="h-3 w-3" /> Edit</button>
                  <button type="button" onClick={() => void remove(id)} className="rounded-lg border border-rose-500/30 p-1.5 text-rose-500"><Trash2 className="h-3 w-3" /></button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <AdminModal open={modalOpen} title={editId ? 'Edit Template' : 'Add Template'} onClose={() => setModalOpen(false)} maxWidth="max-w-2xl">
        <div className="space-y-3 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="mb-1 block font-semibold">Title *</label><input value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
            <div><label className="mb-1 block font-semibold">Category</label><input value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
            <div><label className="mb-1 block font-semibold">Difficulty</label><select value={form.difficulty} onChange={(e) => setForm((f) => ({ ...f, difficulty: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></div>
            <div><label className="mb-1 block font-semibold">Apps (comma-separated)</label><input value={form.apps} onChange={(e) => setForm((f) => ({ ...f, apps: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          </div>
          <div><label className="mb-1 block font-semibold">Description</label><textarea rows={2} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></div>
          <div><label className="mb-1 block font-semibold">Blueprint JSON (validated on save)</label><textarea rows={6} value={form.blueprintJson} onChange={(e) => setForm((f) => ({ ...f, blueprintJson: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-950 p-3 font-mono text-[11px] text-emerald-300 dark:border-slate-700" /></div>
          <div className="flex gap-4">
            <label className="inline-flex items-center gap-2 font-semibold"><input type="checkbox" checked={form.published} onChange={(e) => setForm((f) => ({ ...f, published: e.target.checked }))} /> Published</label>
            <label className="inline-flex items-center gap-2 font-semibold"><input type="checkbox" checked={form.featured} onChange={(e) => setForm((f) => ({ ...f, featured: e.target.checked }))} /> Featured</label>
          </div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-3 py-2 font-semibold dark:border-slate-700">Cancel</button><button type="button" onClick={() => void save()} className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white">Save Template</button></div>
        </div>
      </AdminModal>
    </div>
  );
}
