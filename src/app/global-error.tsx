'use client';
import { useEffect, useState } from 'react';
import { forceFreshReload, isChunkLoadError, reloadOnceForChunkError } from '@/lib/chunk-recovery';

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const chunkErr = isChunkLoadError(error);
  const [reloading, setReloading] = useState(false);

  useEffect(() => {
    if (chunkErr && reloadOnceForChunkError()) setReloading(true);
  }, [chunkErr]);

  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px', background: '#020617', color: '#f1f5f9', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
        <div style={{ maxWidth: '480px', width: '100%', borderRadius: '16px', border: '1px solid rgba(244,63,94,0.4)', background: 'rgba(244,63,94,0.1)', padding: '24px' }}>
          <h2 style={{ margin: '0 0 8px', fontSize: '18px', fontWeight: 700 }}>{chunkErr ? 'App Update / Chunk Load Error' : 'Unexpected App Error'}</h2>
          <p style={{ margin: '0 0 12px', fontSize: '13px', opacity: 0.9 }}>
            {chunkErr ? (reloading ? 'Refreshing automatically...' : 'Stale cached chunk detected. Tap Reload Fresh Page.') : error.message || 'Unknown error'}
          </p>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" onClick={() => forceFreshReload()} style={{ border: 'none', borderRadius: '8px', background: '#4f46e5', color: '#fff', padding: '8px 16px', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}>Reload Fresh Page</button>
            {!chunkErr && (
              <button type="button" onClick={() => reset()} style={{ border: 'none', borderRadius: '8px', background: '#e11d48', color: '#fff', padding: '8px 16px', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}>Try Again</button>
            )}
          </div>
        </div>
      </body>
    </html>
  );
}
