'use client';
import { useEffect, useState } from 'react';
import { KeyRound, Trash2 } from 'lucide-react';

interface CredRow { id: string; name: string; provider: string; masked_hint: string; created_at: string }

export default function CredentialsPage() {
  const [rows, setRows] = useState<CredRow[]>([]);
  const [name, setName] = useState('');
  const [provider, setProvider] = useState('Facebook Pages');
  const [secret, setSecret] = useState('');

  const load = () => fetch('/api/credentials').then((r) => r.json()).then((d) => setRows(Array.isArray(d) ? d : []));
  useEffect(() => { void load(); }, []);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/credentials', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, provider, secret }),
    });
    if (res.ok) { setName(''); setSecret(''); void load(); }
  }

  return (
    <div className="space-y-5 max-w-3xl">
      <h1 className="text-xl font-bold">Encrypted Credentials Vault</h1>
      <form onSubmit={(e) => void add(e)} className="grid gap-2.5 rounded-xl border bg-white p-4 sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-900">
        <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Label" className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
        <input required value={provider} onChange={(e) => setProvider(e.target.value)} placeholder="Provider" className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
        <input required type="password" value={secret} onChange={(e) => setSecret(e.target.value)} placeholder="Access Token / Key" className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
        <button className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white">Encrypt &amp; Save</button>
      </form>
      <div className="space-y-2">
        {rows.map((r) => (
          <div key={r.id} className="flex items-center justify-between rounded-xl border bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2.5">
              <KeyRound className="h-4 w-4 text-indigo-500" />
              <div>
                <p className="font-medium text-xs">{r.name} <span className="text-slate-400">({r.provider})</span></p>
                <p className="font-mono text-[11px] text-slate-500">{r.masked_hint}</p>
              </div>
            </div>
            <button onClick={async () => { await fetch(`/api/credentials?id=${r.id}`, { method: 'DELETE' }); void load(); }} className="text-rose-500">
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
