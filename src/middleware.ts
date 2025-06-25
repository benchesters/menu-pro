
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getIronSession } from 'iron-session';
import { sessionOptions, type SessionData } from './lib/session';

export async function middleware(request: NextRequest) {
  const session = await getIronSession<SessionData>(request.cookies, sessionOptions);
  const { isLoggedIn, username } = session;
  const { pathname, search } = request.nextUrl;

  // Auth logic: redirect if not logged in or if trying to access login page when already logged in.
  if (isLoggedIn && pathname.startsWith('/login')) {
    return NextResponse.redirect(new URL('/admin', request.url));
  }
  if (!isLoggedIn && !pathname.startsWith('/login')) {
    const loginUrl = new URL('/login', request.url);
    const redirectTo = pathname + search;
    if (redirectTo !== '/') {
        loginUrl.searchParams.set('redirect_to', redirectTo);
    }
    return NextResponse.redirect(loginUrl);
  }

  // Pass session state to Server Components via request headers
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-is-logged-in', String(isLoggedIn || 'false'));
  if (isLoggedIn) {
      requestHeaders.set('x-username', username);
  }
  
  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

export const config = {
  // Matcher to protect all routes except for static assets and API routes.
  matcher: ['/((?!api|_next/static|_next/image|images|favicon.ico).*)'],
};
