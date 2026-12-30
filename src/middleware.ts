import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE_NAME } from '@/lib/firebase/config';
import { verifyFirebaseIdToken } from '@/lib/firebase/server-auth';

const PROTECTED_PREFIXES = [
  '/dashboard',
  '/scenarios',
  '/workflows',
  '/templates',
  '/apps',
  '/connections',
  '/webhooks',
  '/vault',
  '/data-stores',
  '/data-structures',
  '/devices',
  '/history',
  '/incomplete-executions',
  '/audit-logs',
  '/team',
  '/billing',
  '/developers',
  '/alerts',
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
  if (path === '/login') return applyNoCacheHeaders(NextResponse.next(), request);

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
