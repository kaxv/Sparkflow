'use client';
import { useEffect, useState } from 'react';
import {
  forceFreshReload,
  isChunkLoadError,
  reloadOnceForChunkError,
} from '@/lib/chunk-recovery';

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const chunkErr = isChunkLoadError(error);
  const [reloading, setReloading] = useState(false);

  useEffect(() => {
    if (chunkErr) {
      const triggered = reloadOnceForChunkError();
      if (triggered) setReloading(true);
    }
  }, [chunkErr]);

  return (
    <div className="max-w-xl mx-auto my-12 rounded-xl border border-rose-500/40 bg-rose-500/10 p-6 space-y-3 text-rose-700 dark:text-rose-200">
      <h2 className="text-lg font-bold">
        {chunkErr ? 'App Update / Chunk Load Error' : 'Page Render Error'}
      </h2>

      <p className="text-xs leading-relaxed">
        {chunkErr
          ? reloading
            ? 'Naya version load ho raha hai, page automatically refresh ho raha hai...'
            : 'Browser purane deployment ka JS chunk load karne ki koshish kar raha hai (ya network drop hua). Neeche "Reload Fresh Page" dabayein.'
          : null}
      </p>

      <p className="font-mono text-xs break-all opacity-90">
        {error.message || 'Unknown error'}
      </p>

      {error.digest && (
        <p className="font-mono text-[11px] opacity-80">Digest: {error.digest}</p>
      )}

      <div className="flex flex-wrap gap-2 pt-1">
        <button
          type="button"
          onClick={() => forceFreshReload()}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
        >
          Reload Fresh Page
        </button>
        {!chunkErr && (
          <button
            type="button"
            onClick={() => reset()}
            className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-medium text-white hover:bg-rose-700"
          >
            Try Again
          </button>
        )}
      </div>
    </div>
  );
}
