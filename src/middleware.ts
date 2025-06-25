
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getIronSession } from 'iron-session';
import { sessionOptions, type SessionData } from './lib/session';

export async function middleware(request: NextRequest) {
  const session = await getIronSession<SessionData>(request.cookies, sessionOptions);
  const { pathname, search } = request.nextUrl;

  // If user is trying to access login page but is already logged in, redirect to admin
  if (session.isLoggedIn && pathname.startsWith('/login')) {
    return NextResponse.redirect(new URL('/admin', request.url));
  }

  // If user is not logged in and is trying to access a protected route, redirect to login
  if (!session.isLoggedIn && !pathname.startsWith('/login')) {
    const loginUrl = new URL('/login', request.url);
    // Add a redirect_to parameter to send the user back after login
    const redirectTo = pathname + search;
    if (redirectTo !== '/') {
        loginUrl.searchParams.set('redirect_to', redirectTo);
    }
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  // Matcher to protect all routes except for static assets and API routes.
  matcher: ['/((?!api|_next/static|_next/image|images|favicon.ico).*)'],
};
