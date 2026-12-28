'use client';
import { useEffect } from 'react';
import { isChunkLoadError, reloadOnceForChunkError } from '@/lib/chunk-recovery';

export function ChunkErrorHandler() {
  useEffect(() => {
    function onWindowError(event: Event) {
      const target = event.target;
      if (
        target &&
        typeof target === 'object' &&
        'tagName' in target &&
        (target as { tagName?: string }).tagName === 'SCRIPT'
      ) {
        const src = (target as { src?: string }).src || '';
        if (src.includes('/_next/static/chunks/')) {
          reloadOnceForChunkError();
          return;
        }
      }

      if (event instanceof ErrorEvent) {
        if (isChunkLoadError(event.error || event.message)) {
          reloadOnceForChunkError();
        }
      }
    }

    function onUnhandledRejection(event: PromiseRejectionEvent) {
      if (isChunkLoadError(event.reason)) {
        reloadOnceForChunkError();
      }
    }

    window.addEventListener('error', onWindowError, true);
    window.addEventListener('unhandledrejection', onUnhandledRejection);

    return () => {
      window.removeEventListener('error', onWindowError, true);
      window.removeEventListener('unhandledrejection', onUnhandledRejection);
    };
  }, []);

  return null;
}
