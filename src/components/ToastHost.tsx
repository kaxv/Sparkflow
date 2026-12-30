'use client';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useWorkspace } from './WorkspaceProvider';

export function ToastHost() {
  const { toasts, dismissToast } = useWorkspace();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[120] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0">
      {toasts.map((t) => {
        const cls =
          t.kind === 'success'
            ? 'border-emerald-500/40 bg-white text-emerald-700 dark:bg-slate-900 dark:text-emerald-300'
            : t.kind === 'error'
              ? 'border-rose-500/40 bg-white text-rose-700 dark:bg-slate-900 dark:text-rose-300'
              : t.kind === 'warning'
                ? 'border-amber-500/40 bg-white text-amber-700 dark:bg-slate-900 dark:text-amber-300'
                : 'border-indigo-500/40 bg-white text-indigo-700 dark:bg-slate-900 dark:text-indigo-300';
        const Icon =
          t.kind === 'success' ? CheckCircle2 : t.kind === 'error' ? XCircle : t.kind === 'warning' ? AlertTriangle : Info;
        return (
          <div key={t.id} className={`flex items-start gap-2.5 rounded-2xl border p-3.5 shadow-xl ${cls}`}>
            <Icon className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold">{t.title}</p>
              {t.message && <p className="mt-0.5 text-[11px] opacity-80">{t.message}</p>}
            </div>
            <button type="button" onClick={() => dismissToast(t.id)} className="opacity-60 hover:opacity-100">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
