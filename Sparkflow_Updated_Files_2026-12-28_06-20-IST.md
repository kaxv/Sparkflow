# Sparkflow — Fix ChunkLoadError (Loading chunk failed) (2026-12-28_06-20-IST)

Overlay patch for **`Sparkflow`** (Next.js 15 + Firebase + Cloudflare Workers). Replace/add these **6 files** in your GitHub repo.

## What This Patch Fixes
1. **Prevents stale HTML caching** across Cloudflare Worker deploys via `Cache-Control: no-store, no-cache, must-revalidate` on HTML and RSC GET responses in `src/middleware.ts` (`/_next/static/` remains excluded and fast-cached).
2. **Auto-recovers once** when a browser tab hits `Loading chunk ... failed` / `ChunkLoadError` after a new deploy or dropped mobile chunk request (15s `sessionStorage` cooldown prevents infinite loops).
3. **Cache-busting Reload button** (`forceFreshReload`) in both `src/app/(app)/error.tsx` and new `src/app/global-error.tsx`.

## Summary of Files

| # | Status | Exact File Path | Summary |
|---|--------|-----------------|---------|
| 1 | **ADDED** | `src/lib/chunk-recovery.ts` | Shared ChunkLoadError detector, 15s cooldown `sessionStorage` single-reload guard, and cache-busting `forceFreshReload()` |
| 2 | **ADDED** | `src/components/ChunkErrorHandler.tsx` | Global `error` (capture phase for `/_next/static/chunks/` `<script>` tags) and `unhandledrejection` listener to auto-recover once on chunk mismatch |
| 3 | **UPDATED** | `src/app/layout.tsx` | Mounted `<ChunkErrorHandler />` globally across `/login`, `/dashboard`, `/workflows/*`, and `/admin/*` |
| 4 | **UPDATED** | `src/app/(app)/error.tsx` | Auto-reloads once on `ChunkLoadError` and adds a `Reload Fresh Page` button instead of only `reset()` |
| 5 | **ADDED** | `src/app/global-error.tsx` | Root App Router error boundary with self-contained inline styles and chunk-error auto-reload |
| 6 | **UPDATED** | `src/middleware.ts` | Sets `Cache-Control: no-store, no-cache, must-revalidate` and `Pragma: no-cache` on non-API HTML/RSC GET responses so browsers do not cache stale deployment HTML pointing to old chunk hashes |

---

## Full Code of Every Added / Updated File

### 1. `src/lib/chunk-recovery.ts` (ADDED)
*Shared ChunkLoadError detector, 15s cooldown `sessionStorage` single-reload guard, and cache-busting `forceFreshReload()`*

```ts
'use client';

const RELOAD_KEY = 'sf_chunk_reload_ts';
const RELOAD_COOLDOWN_MS = 15_000;

export function isChunkLoadError(err: unknown): boolean {
  if (!err) return false;

  const name =
    typeof err === 'object' && 'name' in err && typeof (err as { name?: unknown }).name === 'string'
      ? (err as { name: string }).name
      : '';

  const message =
    err instanceof Error
      ? err.message
      : typeof err === 'object' &&
          'message' in err &&
          typeof (err as { message?: unknown }).message === 'string'
        ? (err as { message: string }).message
        : String(err);

  return (
    name === 'ChunkLoadError' ||
    /loading chunk\s+\S+\s+failed/i.test(message) ||
    /loading css chunk\s+\S+\s+failed/i.test(message) ||
    /failed to fetch dynamically imported module/i.test(message) ||
    /importing a module script failed/i.test(message)
  );
}

export function reloadOnceForChunkError(): boolean {
  if (typeof window === 'undefined') return false;

  try {
    const now = Date.now();
    const lastRaw = window.sessionStorage.getItem(RELOAD_KEY);
    const lastTs = lastRaw ? Number(lastRaw) : 0;

    if (Number.isFinite(lastTs) && lastTs > 0 && now - lastTs < RELOAD_COOLDOWN_MS) {
      return false;
    }

    window.sessionStorage.setItem(RELOAD_KEY, String(now));
  } catch {
    // sessionStorage unavailable (e.g., strict private mode); allow manual reload fallback only
    return false;
  }

  window.location.reload();
  return true;
}

export function forceFreshReload(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(RELOAD_KEY);
  } catch {
    // ignore
  }
  const url = new URL(window.location.href);
  url.searchParams.set('_r', String(Date.now()));
  window.location.replace(url.toString());
}
```

### 2. `src/components/ChunkErrorHandler.tsx` (ADDED)
*Global `error` (capture phase for `/_next/static/chunks/` `<script>` tags) and `unhandledrejection` listener to auto-recover once on chunk mismatch*

```tsx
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
```

### 3. `src/app/layout.tsx` (UPDATED)
*Mounted `<ChunkErrorHandler />` globally across `/login`, `/dashboard`, `/workflows/*`, and `/admin/*`*

```tsx
import './globals.css';
import type { ReactNode } from 'react';
import { ChunkErrorHandler } from '@/components/ChunkErrorHandler';
import { ThemeProvider } from '@/components/ThemeProvider';

export const metadata = {
  title: 'Sparkflow — Codeless Workflow Automation',
  description: 'Make.com & n8n-style codeless automation powered by Firebase & Cloudflare Workers.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider>
          <ChunkErrorHandler />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
```

### 4. `src/app/(app)/error.tsx` (UPDATED)
*Auto-reloads once on `ChunkLoadError` and adds a `Reload Fresh Page` button instead of only `reset()`*

```tsx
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
```

### 5. `src/app/global-error.tsx` (ADDED)
*Root App Router error boundary with self-contained inline styles and chunk-error auto-reload*

```tsx
'use client';
import { useEffect, useState } from 'react';
import {
  forceFreshReload,
  isChunkLoadError,
  reloadOnceForChunkError,
} from '@/lib/chunk-recovery';

export default function GlobalError({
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
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          background: '#020617',
          color: '#f1f5f9',
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}
      >
        <div
          style={{
            maxWidth: '480px',
            width: '100%',
            borderRadius: '16px',
            border: '1px solid rgba(244, 63, 94, 0.4)',
            background: 'rgba(244, 63, 94, 0.1)',
            padding: '24px',
          }}
        >
          <h2 style={{ margin: '0 0 8px', fontSize: '18px', fontWeight: 700 }}>
            {chunkErr ? 'App Update / Chunk Load Error' : 'Unexpected App Error'}
          </h2>
          <p style={{ margin: '0 0 12px', fontSize: '13px', opacity: 0.9 }}>
            {chunkErr
              ? reloading
                ? 'Refreshing automatically to fetch the latest deployment...'
                : 'A cached page tried to load an older JS chunk (or mobile connection dropped). Tap Reload Fresh Page.'
              : error.message || 'Unknown error'}
          </p>
          {chunkErr && (
            <p
              style={{
                margin: '0 0 12px',
                fontSize: '11px',
                fontFamily: 'monospace',
                wordBreak: 'break-all',
                opacity: 0.75,
              }}
            >
              {error.message}
            </p>
          )}
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => forceFreshReload()}
              style={{
                border: 'none',
                borderRadius: '8px',
                background: '#4f46e5',
                color: '#ffffff',
                padding: '8px 16px',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Reload Fresh Page
            </button>
            {!chunkErr && (
              <button
                type="button"
                onClick={() => reset()}
                style={{
                  border: 'none',
                  borderRadius: '8px',
                  background: '#e11d48',
                  color: '#ffffff',
                  padding: '8px 16px',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Try Again
              </button>
            )}
          </div>
        </div>
      </body>
    </html>
  );
}
```

### 6. `src/middleware.ts` (UPDATED)
*Sets `Cache-Control: no-store, no-cache, must-revalidate` and `Pragma: no-cache` on non-API HTML/RSC GET responses so browsers do not cache stale deployment HTML pointing to old chunk hashes*

```ts
import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE_NAME } from '@/lib/firebase/config';
import { verifyFirebaseIdToken } from '@/lib/firebase/server-auth';

const PROTECTED_PREFIXES = [
  '/dashboard',
  '/workflows',
  '/logs',
  '/credentials',
  '/modules',
  '/settings',
  '/admin',
];

function applyNoCacheHeaders(res: NextResponse, request: NextRequest): NextResponse {
  const path = request.nextUrl.pathname;
  const accept = request.headers.get('accept') || '';
  const isNavOrRsc =
    request.method === 'GET' &&
    !path.startsWith('/api/') &&
    (accept.includes('text/html') || request.headers.has('rsc'));

  if (isNavOrRsc) {
    res.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.headers.set('Pragma', 'no-cache');
  }
  return res;
}

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const isProtected = PROTECTED_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`));

  if (path === '/login') {
    return applyNoCacheHeaders(NextResponse.next(), request);
  }

  try {
    const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const verified = token ? await verifyFirebaseIdToken(token) : null;

    if (isProtected && !verified) {
      const url = request.nextUrl.clone();
      url.pathname = '/login';
      url.searchParams.set('next', path);
      const redirectRes = NextResponse.redirect(url);
      if (token) redirectRes.cookies.delete(SESSION_COOKIE_NAME);
      return applyNoCacheHeaders(redirectRes, request);
    }

    return applyNoCacheHeaders(NextResponse.next(), request);
  } catch (err) {
    console.error('[middleware] error on', path, err);
    if (isProtected) {
      const url = request.nextUrl.clone();
      url.pathname = '/login';
      url.searchParams.set('next', path);
      return applyNoCacheHeaders(NextResponse.redirect(url), request);
    }
    return applyNoCacheHeaders(NextResponse.next(), request);
  }
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api/webhook/|api/auth/).*)'],
};
```
