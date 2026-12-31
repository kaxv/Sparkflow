'use client';

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto my-10 max-w-lg rounded-2xl border border-rose-500/30 bg-white p-6 text-center dark:bg-slate-900">
      <h2 className="text-base font-bold text-rose-500">Admin Route Error</h2>
      <p className="mt-2 font-mono text-xs text-slate-500">
        {error?.message || 'Failed to decode admin response.'}
      </p>
      {error?.digest && (
        <p className="mt-1 font-mono text-[10px] text-slate-400">Digest: {error.digest}</p>
      )}
      <div className="mt-4 flex justify-center gap-2">
        <button
          type="button"
          onClick={() => reset()}
          className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
        >
          Try Again
        </button>
        <button
          type="button"
          onClick={() => window.location.assign('/admin')}
          className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold dark:border-slate-700"
        >
          Reload Fresh Page
        </button>
      </div>
    </div>
  );
}
