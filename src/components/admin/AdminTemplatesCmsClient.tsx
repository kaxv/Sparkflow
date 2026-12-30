'use client';
import { useState } from 'react';
import { CheckCircle2, Copy, Edit3, Plus, Star, Trash2, X } from 'lucide-react';
import type { AdminTemplateCmsItem } from '@/lib/admin-types';
import { AdminConfirmDialog } from './AdminConfirmDialog';
import { useAdmin } from './AdminProvider';
import { CustomSelect } from '@/components/CustomSelect';

export function AdminTemplatesCmsClient() {
  const { templates, updateAdminState, recordAudit, pushToast } = useAdmin();
  const [editing, setEditing] = useState<AdminTemplateCmsItem | null>(null);
  const [jsonValidMsg, setJsonValidMsg] = useState<{ ok: boolean; msg: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminTemplateCmsItem | null>(null);

  function validateJson(raw: string) {
    try {
      const parsed = JSON.parse(raw) as { steps?: unknown[] };
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.steps)) {
        setJsonValidMsg({ ok: false, msg: 'Valid JSON, but missing "steps": [...] array.' });
      } else {
        setJsonValidMsg({ ok: true, msg: `Valid blueprint JSON (${parsed.steps.length} step(s)).` });
      }
    } catch (e) {
      setJsonValidMsg({ ok: false, msg: e instanceof Error ? e.message : 'Invalid JSON syntax.' });
    }
  }

  function saveTemplate() {
    if (!editing || !editing.title.trim()) return;
    const isNew = !templates.some((t) => t.id === editing.id);
    const updatedItem = { ...editing, updatedAt: new Date().toISOString().slice(0, 10) };
    updateAdminState((p) => ({
      ...p,
      templates: isNew ? [updatedItem, ...p.templates] : p.templates.map((x) => (x.id === updatedItem.id ? updatedItem : x)),
    }));
    recordAudit(isNew ? 'template.created' : 'template.updated', `tpl:${updatedItem.title}`, null, { published: updatedItem.published, featured: updatedItem.featured });
    pushToast('success', isNew ? 'Template Created' : 'Template Updated');
    setEditing(null); setJsonValidMsg(null);
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Templates Library CMS ({templates.length})</h2>
          <p className="text-xs text-slate-500">Create, validate blueprint JSON, feature, publish, or archive official workflow templates.</p>
        </div>
        <button type="button" onClick={() => { setJsonValidMsg(null); setEditing({ id: `atpl_${Date.now()}`, title: '', category: 'Marketing', difficulty: 'Beginner', apps: ['Webhooks', 'Telegram'], featured: false, published: false, uses: 0, description: '', blueprintJson: JSON.stringify({ steps: ['webhook_trigger', 'telegram_send_message'] }, null, 2), updatedAt: '' }); }} className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950"><Plus className="h-3.5 w-3.5" /> New Template</button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {templates.map((t) => (
          <div key={t.id} className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${t.published ? 'bg-emerald-500/15 text-emerald-600' : 'bg-slate-500/15 text-slate-500'}`}>{t.published ? 'Published' : 'Draft'}</span>
                <button type="button" onClick={() => updateAdminState((p) => ({ ...p, templates: p.templates.map((x) => (x.id === t.id ? { ...x, featured: !x.featured } : x)) }))} className={t.featured ? 'text-amber-500' : 'text-slate-300'} title="Toggle Featured">
                  <Star className={`h-4 w-4 ${t.featured ? 'fill-amber-500' : ''}`} />
                </button>
              </div>
              <h3 className="text-sm font-bold">{t.title}</h3>
              <p className="text-[11px] text-slate-500">{t.description}</p>
              <div className="flex flex-wrap gap-1">{t.apps.map((a) => <span key={a} className="rounded bg-indigo-500/10 px-2 py-0.5 text-[10px] font-semibold text-indigo-600 dark:text-indigo-300">{a}</span>)}</div>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] dark:border-slate-800">
              <span className="text-slate-400">{t.difficulty} · {t.uses} uses</span>
              <div className="flex gap-1">
                <button type="button" onClick={() => updateAdminState((p) => ({ ...p, templates: [{ ...t, id: `atpl_${Date.now()}`, title: `${t.title} (Copy)`, published: false, uses: 0 }, ...p.templates] }))} className="rounded border p-1.5 dark:border-slate-700" title="Clone"><Copy className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => { setJsonValidMsg(null); setEditing({ ...t }); }} className="rounded border p-1.5 dark:border-slate-700" title="Edit"><Edit3 className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => setDeleteTarget(t)} className="rounded border p-1.5 text-rose-500 dark:border-slate-700" title="Delete"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {editing && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/65 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto space-y-3 rounded-2xl border bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
            <div className="flex justify-between"><h3 className="text-sm font-bold">Template Editor &amp; Blueprint Validator</h3><button type="button" onClick={() => setEditing(null)}><X className="h-4 w-4 text-slate-400" /></button></div>
            <input value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} placeholder="Template Title" className="w-full rounded-xl border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
            <div className="grid grid-cols-2 gap-2">
              <CustomSelect compact value={editing.category} onChange={(v) => setEditing({ ...editing, category: v })} options={['Marketing', 'AI Workflows', 'E-commerce', 'Databases', 'CRM', 'Finance']} />
              <CustomSelect compact value={editing.difficulty} onChange={(v) => setEditing({ ...editing, difficulty: v as AdminTemplateCmsItem['difficulty'] })} options={['Beginner', 'Intermediate', 'Advanced']} />
            </div>
            <input value={editing.apps.join(', ')} onChange={(e) => setEditing({ ...editing, apps: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })} placeholder="Apps (comma separated)" className="w-full rounded-xl border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
            <textarea rows={2} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} placeholder="Short description" className="w-full rounded-xl border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
            <div className="space-y-1.5">
              <div className="flex items-center justify-between"><label className="text-xs font-bold">Blueprint JSON</label><button type="button" onClick={() => validateJson(editing.blueprintJson)} className="inline-flex items-center gap-1 rounded-lg bg-indigo-600/10 px-2.5 py-1 text-[10px] font-bold text-indigo-600"><CheckCircle2 className="h-3 w-3" /> Validate JSON</button></div>
              <textarea rows={6} value={editing.blueprintJson} onChange={(e) => setEditing({ ...editing, blueprintJson: e.target.value })} className="w-full rounded-xl bg-slate-950 p-3 font-mono text-[11px] text-emerald-300" />
              {jsonValidMsg && <p className={`text-[11px] font-semibold ${jsonValidMsg.ok ? 'text-emerald-500' : 'text-rose-500'}`}>{jsonValidMsg.msg}</p>}
            </div>
            <div className="flex flex-wrap gap-6 text-xs">
              <button type="button" onClick={() => setEditing({ ...editing, published: !editing.published })} className="flex items-center gap-2"><span className={`h-4 w-7 rounded-full p-0.5 ${editing.published ? 'bg-emerald-500' : 'bg-slate-400'}`}><span className={`block h-3 w-3 rounded-full bg-white transition-transform ${editing.published ? 'translate-x-3' : 'translate-x-0'}`} /></span> Published</button>
              <button type="button" onClick={() => setEditing({ ...editing, featured: !editing.featured })} className="flex items-center gap-2"><span className={`h-4 w-7 rounded-full p-0.5 ${editing.featured ? 'bg-amber-500' : 'bg-slate-400'}`}><span className={`block h-3 w-3 rounded-full bg-white transition-transform ${editing.featured ? 'translate-x-3' : 'translate-x-0'}`} /></span> Featured</button>
            </div>
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setEditing(null)} className="rounded-xl border px-3 py-1.5 text-xs dark:border-slate-700">Cancel</button><button type="button" onClick={saveTemplate} className="rounded-xl bg-amber-500 px-4 py-1.5 text-xs font-bold text-slate-950">Save Template</button></div>
          </div>
        </div>
      )}

      <AdminConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Template Blueprint?"
        message={`Permanently remove "${deleteTarget?.title}" from Templates CMS?`}
        requireText="DELETE"
        confirmLabel="Delete Template"
        onConfirm={() => {
          if (!deleteTarget) return;
          updateAdminState((p) => ({ ...p, templates: p.templates.filter((x) => x.id !== deleteTarget.id) }));
          recordAudit('template.deleted', `tpl:${deleteTarget.title}`, null, { deleted: true });
          setDeleteTarget(null);
          pushToast('info', 'Template Deleted');
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
