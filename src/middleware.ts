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

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const isProtected = PROTECTED_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`));
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;

  const verified = token ? await verifyFirebaseIdToken(token) : null;

  if (isProtected && !verified) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('next', path);
    const redirectRes = NextResponse.redirect(url);
    if (token) redirectRes.cookies.delete(SESSION_COOKIE_NAME);
    return redirectRes;
  }

  if (path === '/login' && verified) {
    const url = request.nextUrl.clone();
    url.pathname = '/dashboard';
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api/webhook/|api/auth/).*)'],
};
