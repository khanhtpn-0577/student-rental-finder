import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * Route protection. Pages under these prefixes require an authenticated session.
 * The access token is mirrored into the `access_token` cookie by the auth store
 * so the middleware (running on the server) can check it.
 */
const PROTECTED_PREFIXES = [
  '/dashboard',
  '/appointments',
  '/favorites',
  '/settings',
];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = req.cookies.get('access_token')?.value;

  const isProtected = PROTECTED_PREFIXES.some((p) => pathname.startsWith(p));

  if (isProtected && !token) {
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('redirect', pathname);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/appointments/:path*',
    '/favorites/:path*',
    '/settings/:path*',
  ],
};
