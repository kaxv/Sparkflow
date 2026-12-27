'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Workflow as WorkflowIcon,
  CheckCircle2,
  XCircle,
  HardDriveUpload,
  Plus,
  Copy,
  Check,
} from 'lucide-react';
import type { ExecutionLog, Workflow } from '@/lib/types';

function formatMB(bytes: number) {
  return (bytes / (1024 * 1024)).toFixed(2);
}

export function DashboardClient({
  userId,
  initialWorkflows,
  initialLogs,
  totalWorkflowCount,
  initialSuccessCount,
  initialFailedCount,
  initialBytesTotal,
}: {
  userId: string;
  initialWorkflows: Workflow[];
  initialLogs: ExecutionLog[];
  totalWorkflowCount: number;
  initialSuccessCount: number;
  initialFailedCount: number;
  initialBytesTotal: number;
}) {
  const [logs, setLogs] = useState<ExecutionLog[]>(initialLogs);
  const [workflows, setWorkflows] = useState<Workflow[]>(initialWorkflows);
  const [successCount, setSuccessCount] = useState(initialSuccessCount);
  const [failedCount, setFailedCount] = useState(initialFailedCount);
  const [totalBytes, setTotalBytes] = useState(initialBytesTotal);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [liveWarning, setLiveWarning] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let unsub: (() => void) | undefined;
    const seenIds = new Set(initialLogs.map((l) => l.id));
    let isInitial = true;

    void (async () => {
      try {
        const [{ collection, limit, onSnapshot, orderBy, query, where }, { getFirebaseDb }] =
          await Promise.all([
            import('firebase/firestore'),
            import('@/lib/firebase/client'),
          ]);
        if (!active) return;

        const db = getFirebaseDb();
        const logsQuery = query(
          collection(db, 'execution_logs'),
          where('user_id', '==', userId),
          orderBy('created_at', 'desc'),
          limit(25)
        );

        unsub = onSnapshot(
          logsQuery,
          (snapshot) => {
            if (!active) return;
            setLiveWarning(null);
            const rows = snapshot.docs.map((docSnap) => ({
              id: docSnap.id,
              ...(docSnap.data() as Omit<ExecutionLog, 'id'>),
            }));
            setLogs(rows);

            if (isInitial) {
              for (const docSnap of snapshot.docs) seenIds.add(docSnap.id);
              isInitial = false;
              return;
            }

            for (const change of snapshot.docChanges()) {
              if (change.type === 'added' && !seenIds.has(change.doc.id)) {
                seenIds.add(change.doc.id);
                const row = change.doc.data() as ExecutionLog;
                if (row.status === 'success') {
                  setSuccessCount((c) => c + 1);
                  setTotalBytes((b) => b + Number(row.file_size_bytes || 0));
                } else if (row.status === 'failed') {
                  setFailedCount((c) => c + 1);
                }
              }
            }
          },
          (err) => {
            if (!active) return;
            setLiveWarning(
              err.message.includes('index')
                ? 'Firebase Console mein execution_logs composite index (user_id ASC, created_at DESC) add karein live updates ke liye.'
                : 'Realtime listener paused — refresh page or check Firestore Rules.'
            );
          }
        );
      } catch {
        if (active) {
          setLiveWarning('Realtime listener paused — refresh page to see latest logs.');
        }
      }
    })();

    return () => {
      active = false;
      unsub?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  async function toggleWorkflow(wf: Workflow) {
    const next = !wf.is_active;
    setWorkflows((prev) => prev.map((w) => (w.id === wf.id ? { ...w, is_active: next } : w)));
    await fetch(`/api/workflows/${wf.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active: next }),
    });
  }

  function copyWebhook(wf: Workflow) {
    const base = typeof window !== 'undefined' ? window.location.origin : '';
    navigator.clipboard.writeText(`${base}/api/webhook/${wf.webhook_id}`);
    setCopiedId(wf.id);
    setTimeout(() => setCopiedId(null), 1500);
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Live automation status &amp; real-time Firestore execution monitor.
          </p>
        </div>
        <Link
          href="/workflows/new"
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          Create Automation
        </Link>
      </div>

      {liveWarning && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-600 dark:text-amber-300">
          {liveWarning}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-sm font-medium">Total Workflows</span>
            <WorkflowIcon className="h-5 w-5 text-indigo-500" />
          </div>
          <p className="mt-2 text-3xl font-bold">{totalWorkflowCount}</p>
          <p className="mt-1 text-xs text-slate-400">Unlimited automations enabled</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-sm font-medium">Successful Transfers</span>
            <CheckCircle2 className="h-5 w-5 text-emerald-500" />
          </div>
          <p className="mt-2 text-3xl font-bold text-emerald-600 dark:text-emerald-400">
            {successCount}
          </p>
          <p className="mt-1 text-xs text-slate-400">Completed uploads</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-sm font-medium">Data Transferred</span>
            <HardDriveUpload className="h-5 w-5 text-sky-500" />
          </div>
          <p className="mt-2 text-3xl font-bold">{formatMB(totalBytes)} MB</p>
          <p className="mt-1 text-xs text-slate-400">Total streamed payload</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-sm font-medium">Failed Executions</span>
            <XCircle className="h-5 w-5 text-rose-500" />
          </div>
          <p className="mt-2 text-3xl font-bold text-rose-600 dark:text-rose-400">
            {failedCount}
          </p>
          <p className="mt-1 text-xs text-slate-400">Inspect logs below</p>
        </div>
      </div>

      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Recent Automations</h2>
          <Link href="/workflows" className="text-sm text-indigo-600 hover:underline dark:text-indigo-400">
            View all →
          </Link>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {workflows.map((wf) => (
            <div
              key={wf.id}
              className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-start justify-between gap-2">
                <Link href={`/workflows/${wf.id}`} className="font-semibold hover:text-indigo-500 truncate">
                  {wf.name}
                </Link>
                <button
                  onClick={() => toggleWorkflow(wf)}
                  aria-label="Toggle automation"
                  className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                    wf.is_active ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`block h-4 w-4 rounded-full bg-white transition-transform ${
                      wf.is_active ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
              <div className="mt-2 flex items-center justify-between">
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                    wf.is_active
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : 'bg-slate-500/15 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {wf.is_active ? 'Active' : 'Paused'}
                </span>
                <button
                  onClick={() => copyWebhook(wf)}
                  className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-indigo-500"
                >
                  {copiedId === wf.id ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedId === wf.id ? 'Copied' : 'Copy Webhook'}
                </button>
              </div>
            </div>
          ))}
          {workflows.length === 0 && (
            <p className="text-sm text-slate-500">No automations yet. Click Create Automation to start.</p>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h2 className="font-semibold flex items-center gap-2">
            Real-time Execution Logs
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
          </h2>
          <Link href="/logs" className="text-xs text-indigo-600 hover:underline dark:text-indigo-400">
            Full history →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3">Workflow Name</th>
                <th className="px-5 py-3">Timestamp</th>
                <th className="px-5 py-3">File Size</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Error Message</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3 font-medium">{log.workflow_name}</td>
                  <td className="px-5 py-3 text-slate-500 whitespace-nowrap">
                    {new Date(log.created_at).toLocaleString()}
                  </td>
                  <td className="px-5 py-3 whitespace-nowrap">
                    {log.file_size_bytes > 0 ? `${formatMB(log.file_size_bytes)} MB` : '—'}
                  </td>
                  <td className="px-5 py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                        log.status === 'success'
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : log.status === 'failed'
                          ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                          : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {log.status}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-xs text-rose-500 max-w-xs truncate">
                    {log.error_message || (log.fb_video_id ? `FB Video ID: ${log.fb_video_id}` : '—')}
                  </td>
                </tr>
              ))}
              {logs.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-slate-500">
                    Waiting for incoming webhook executions…
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
