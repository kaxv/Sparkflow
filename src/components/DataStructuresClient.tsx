'use client';
import { useState } from 'react';
import { Braces, Plus, Trash2, Wand2, X } from 'lucide-react';
import type { DataStructureField, DataStructureRecord } from '@/lib/workspace-types';
import { CustomSelect } from './CustomSelect';
import { useWorkspace } from './WorkspaceProvider';

export function DataStructuresClient() {
  const { dataStructures, updateState, pushToast, canEdit } = useWorkspace();
  const [genOpen, setGenOpen] = useState(false);
  const [name, setName] = useState('');
  const [format, setFormat] = useState<'JSON' | 'XML' | 'CSV'>('JSON');
  const [sample, setSample] = useState('{\n  "order_id": "ORD-1",\n  "total": 499,\n  "paid": true\n}');

  function generateFromSample(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) { pushToast('error', 'Schema name required'); return; }
    let fields: DataStructureField[] = [];
    if (format === 'JSON') {
      try {
        const parsed = JSON.parse(sample) as Record<string, unknown>;
        fields = Object.entries(parsed).map(([k, v]) => ({
          key: k,
          type: Array.isArray(v) ? 'array' : typeof v === 'number' ? 'number' : typeof v === 'boolean' ? 'boolean' : typeof v === 'object' && v ? 'object' : 'text',
          required: true,
        }));
      } catch { pushToast('error', 'Invalid sample JSON'); return; }
    } else {
      fields = sample.split(/[\n,<>]+/).map((s) => s.trim()).filter((s) => /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(s)).slice(0, 12).map((k) => ({ key: k, type: 'text', required: false }));
    }
    const rec: DataStructureRecord = {
      id: `ds_${Date.now()}`, name: name.trim(), format, fields,
      linkedScenarios: 0, linkedStores: 0, updatedAt: new Date().toISOString().slice(0, 10),
    };
    updateState((p) => ({ ...p, dataStructures: [rec, ...p.dataStructures] }));
    setGenOpen(false); setName('');
    pushToast('success', 'Data Structure Generated', `${fields.length} fields detected.`);
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div><h2 className="text-sm font-bold">Data Structures ({dataStructures.length})</h2><p className="text-xs text-slate-500">Reusable JSON, XML, and CSV schemas for webhooks and data stores.</p></div>
        {canEdit && <button type="button" onClick={() => setGenOpen(true)} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"><Wand2 className="h-3.5 w-3.5" /> Generate from Sample</button>}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {dataStructures.map((ds) => (
          <div key={ds.id} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5"><span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-500"><Braces className="h-5 w-5" /></span><div><h3 className="text-sm font-bold">{ds.name}</h3><p className="text-[11px] text-slate-400">{ds.fields.length} fields · {ds.linkedScenarios} scenarios · {ds.linkedStores} stores</p></div></div>
              <div className="flex items-center gap-2"><span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold dark:bg-slate-800">{ds.format}</span>{canEdit && <button type="button" onClick={() => updateState((p) => ({ ...p, dataStructures: p.dataStructures.filter((x) => x.id !== ds.id) }))} className="text-rose-500"><Trash2 className="h-3.5 w-3.5" /></button>}</div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ds.fields.map((f) => <span key={f.key} className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[10px] dark:border-slate-700 dark:bg-slate-950">{f.key}: <b className="text-indigo-500">{f.type}</b>{f.required && <span className="text-rose-500">*</span>}</span>)}
            </div>
          </div>
        ))}
      </div>

      {genOpen && (
        <div className="fixed inset-0 z-[105] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
          <form onSubmit={generateFromSample} className="w-full max-w-lg space-y-3 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
            <div className="flex justify-between"><h3 className="text-sm font-bold">Generate Schema from Sample JSON / XML / CSV</h3><button type="button" onClick={() => setGenOpen(false)}><X className="h-4 w-4 text-slate-400" /></button></div>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Schema Name *" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
            <CustomSelect compact value={format} onChange={(v) => setFormat(v as typeof format)} options={['JSON', 'XML', 'CSV']} />
            <textarea rows={6} value={sample} onChange={(e) => setSample(e.target.value)} className="w-full rounded-xl bg-slate-950 p-3 font-mono text-[11px] text-emerald-300" />
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setGenOpen(false)} className="rounded-xl border px-3 py-1.5 text-xs dark:border-slate-700">Cancel</button><button type="submit" className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white"><Plus className="h-3.5 w-3.5" /> Generate</button></div>
          </form>
        </div>
      )}
    </div>
  );
}
