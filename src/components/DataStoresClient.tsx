'use client';
import { useState } from 'react';
import { ArrowLeft, Database, Download, Plus, Search, Trash2, X } from 'lucide-react';
import type { DataStoreRecord } from '@/lib/workspace-types';
import { CustomSelect } from './CustomSelect';
import { useWorkspace } from './WorkspaceProvider';

export function DataStoresClient() {
  const { dataStores, dataStructures, updateState, pushToast, canEdit } = useWorkspace();
  const [activeStoreId, setActiveStoreId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [storeName, setStoreName] = useState('');
  const [structId, setStructId] = useState(dataStructures[0]?.id || '');
  const [newRowDraft, setNewRowDraft] = useState<Record<string, string>>({});
  const [showAddRow, setShowAddRow] = useState(false);

  const activeStore = dataStores.find((s) => s.id === activeStoreId) ?? null;

  function createStore(e: React.FormEvent) {
    e.preventDefault();
    if (!storeName.trim()) return;
    const ds = dataStructures.find((d) => d.id === structId) ?? dataStructures[0];
    const rec: DataStoreRecord = {
      id: `store_${Date.now()}`, name: storeName.trim(), structureId: ds?.id || 'custom',
      structureName: ds?.name || 'Custom', storageUsedMb: 0.1, storageQuotaMb: 25,
      columns: ds?.fields.map((f) => f.key) ?? ['name', 'value'],
      rows: [], updatedAt: new Date().toISOString().slice(0, 10),
    };
    updateState((p) => ({ ...p, dataStores: [rec, ...p.dataStores] }));
    setStoreName(''); setCreateOpen(false);
    pushToast('success', 'Data Store Created', rec.name);
  }

  function exportJson(store: DataStoreRecord) {
    const blob = new Blob([JSON.stringify(store.rows, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `${store.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`; a.click();
    URL.revokeObjectURL(url);
  }

  function exportCsv(store: DataStoreRecord) {
    const header = store.columns.join(',');
    const lines = store.rows.map((r) => store.columns.map((c) => JSON.stringify(r[c] ?? '')).join(','));
    const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `${store.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`; a.click();
    URL.revokeObjectURL(url);
  }

  if (activeStore) {
    const rows = activeStore.rows.filter((r) => !search.trim() || JSON.stringify(r).toLowerCase().includes(search.toLowerCase()));
    return (
      <div className="mx-auto max-w-[1440px] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setActiveStoreId(null)} className="rounded-xl border border-slate-200 p-2 dark:border-slate-700"><ArrowLeft className="h-4 w-4" /></button>
            <div><h2 className="text-sm font-bold">{activeStore.name}</h2><p className="text-xs text-slate-400">{activeStore.rows.length} records · Schema: {activeStore.structureName}</p></div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => exportCsv(activeStore)} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold dark:border-slate-700"><Download className="h-3.5 w-3.5" /> CSV</button>
            <button type="button" onClick={() => exportJson(activeStore)} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold dark:border-slate-700"><Download className="h-3.5 w-3.5" /> JSON</button>
            {canEdit && <button type="button" onClick={() => { setNewRowDraft({}); setShowAddRow(true); }} className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white"><Plus className="h-3.5 w-3.5" /> Add Record</button>}
          </div>
        </div>

        <div className="relative"><Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search records..." className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs outline-none dark:border-slate-800 dark:bg-slate-900" /></div>

        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 font-mono text-[10px] uppercase text-slate-400 dark:border-slate-800 dark:bg-slate-950">
              <tr>{activeStore.columns.map((c) => <th key={c} className="px-4 py-3">{c}</th>)}<th className="px-4 py-3">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.map((row, idx) => (
                <tr key={String(row.id ?? idx)} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  {activeStore.columns.map((c) => <td key={c} className="px-4 py-2.5 font-mono text-[11px]">{String(row[c] ?? '')}</td>)}
                  <td className="px-4 py-2.5">
                    {canEdit && (
                      <button type="button" onClick={() => updateState((p) => ({ ...p, dataStores: p.dataStores.map((s) => s.id === activeStore.id ? { ...s, rows: s.rows.filter((_, i) => i !== idx) } : s) }))} className="text-rose-500"><Trash2 className="h-3.5 w-3.5" /></button>
                    )}
                  </td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={activeStore.columns.length + 1} className="px-4 py-10 text-center text-slate-400">No records found.</td></tr>}
            </tbody>
          </table>
        </div>

        {showAddRow && (
          <div className="fixed inset-0 z-[105] flex items-center justify-center bg-black/60 p-4">
            <form onSubmit={(e) => {
              e.preventDefault();
              const rowObj: Record<string, string | number | boolean> = { id: `row_${Date.now()}`, ...newRowDraft };
              updateState((p) => ({ ...p, dataStores: p.dataStores.map((s) => s.id === activeStore.id ? { ...s, rows: [rowObj, ...s.rows] } : s) }));
              setShowAddRow(false); pushToast('success', 'Record Added');
            }} className="w-full max-w-md space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
              <div className="flex justify-between"><h3 className="text-sm font-bold">Add Record</h3><button type="button" onClick={() => setShowAddRow(false)}><X className="h-4 w-4 text-slate-400" /></button></div>
              {activeStore.columns.map((c) => (
                <div key={c}><label className="mb-1 block font-mono text-[10px] font-bold">{c}</label><input value={newRowDraft[c] || ''} onChange={(e) => setNewRowDraft((d) => ({ ...d, [c]: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950" /></div>
              ))}
              <div className="flex justify-end gap-2"><button type="button" onClick={() => setShowAddRow(false)} className="rounded-xl border px-3 py-1.5 text-xs dark:border-slate-700">Cancel</button><button type="submit" className="rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white">Add</button></div>
            </form>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div><h2 className="text-sm font-bold">Data Stores ({dataStores.length})</h2><p className="text-xs text-slate-500">Built-in lightweight tables for storing scenario records and lookups.</p></div>
        {canEdit && <button type="button" onClick={() => setCreateOpen(true)} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"><Plus className="h-3.5 w-3.5" /> New Data Store</button>}
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {dataStores.map((ds) => {
          const pct = Math.min(100, Math.round((ds.storageUsedMb / Math.max(1, ds.storageQuotaMb)) * 100));
          return (
            <div key={ds.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5"><span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-500"><Database className="h-5 w-5" /></span><div><h3 className="text-sm font-bold">{ds.name}</h3><p className="text-[11px] text-slate-400">{ds.structureName}</p></div></div>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold dark:bg-slate-800">{ds.rows.length} rows</span>
              </div>
              <div className="mt-4">
                <div className="flex justify-between text-[10px] text-slate-400"><span>Storage</span><span>{ds.storageUsedMb} / {ds.storageQuotaMb} MB ({pct}%)</span></div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className="h-full rounded-full bg-sky-500" style={{ width: `${pct}%` }} /></div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={() => setActiveStoreId(ds.id)} className="flex-1 rounded-xl bg-indigo-600 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700">Browse records</button>
                {canEdit && <button type="button" onClick={() => { updateState((p) => ({ ...p, dataStores: p.dataStores.map((x) => x.id === ds.id ? { ...x, rows: [] } : x) })); pushToast('info', 'Records Cleared'); }} className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700">Clear</button>}
              </div>
            </div>
          );
        })}
      </div>

      {createOpen && (
        <div className="fixed inset-0 z-[105] flex items-center justify-center bg-black/60 p-4">
          <form onSubmit={createStore} className="w-full max-w-md space-y-3 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
            <div className="flex justify-between"><h3 className="text-sm font-bold">Create Data Store</h3><button type="button" onClick={() => setCreateOpen(false)}><X className="h-4 w-4 text-slate-400" /></button></div>
            <input value={storeName} onChange={(e) => setStoreName(e.target.value)} placeholder="Store Name *" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
            <CustomSelect compact value={structId} onChange={setStructId} options={dataStructures.map((d) => ({ value: d.id, label: d.name }))} />
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setCreateOpen(false)} className="rounded-xl border px-3 py-1.5 text-xs dark:border-slate-700">Cancel</button><button type="submit" className="rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white">Create</button></div>
          </form>
        </div>
      )}
    </div>
  );
}
