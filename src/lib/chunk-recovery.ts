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
