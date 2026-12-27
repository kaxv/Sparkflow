'use client';

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="max-w-xl mx-auto my-12 rounded-xl border border-rose-500/40 bg-rose-500/10 p-6 space-y-3 text-rose-700 dark:text-rose-200">
      <h2 className="text-lg font-bold">Page Render Error</h2>
      <p className="font-mono text-xs break-all">{error.message || 'Unknown error'}</p>
      {error.digest && (
        <p className="font-mono text-[11px] opacity-80">Digest: {error.digest}</p>
      )}
      <button
        onClick={() => reset()}
        className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-medium text-white hover:bg-rose-700"
      >
        Try Again
      </button>
    </div>
  );
}
