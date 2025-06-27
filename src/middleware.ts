
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getIronSession } from 'iron-session';
import { sessionOptions, type SessionData } from './lib/session';

export async function middleware(request: NextRequest) {
  // In middleware, getIronSession requires the request.cookies object and must be awaited.
  const session = await getIronSession<SessionData>(request.cookies, sessionOptions);
  const { isLoggedIn } = session;
  const { pathname, search } = request.nextUrl;

  const isProtectedRoute = !pathname.startsWith('/login');

  // If user is not logged in and trying to access a protected route, redirect to login
  if (!isLoggedIn && isProtectedRoute) {
    const loginUrl = new URL('/login', request.url);
    const redirectTo = pathname + search;
    
    // Avoid setting a redirect to the root, as it's the default and can cause loops
    if (redirectTo && redirectTo !== '/') {
        loginUrl.searchParams.set('redirect_to', redirectTo);
    }
    return NextResponse.redirect(loginUrl);
  }

  // If user is logged in and tries to access the login page, redirect to admin
  if (isLoggedIn && !isProtectedRoute) {
    return NextResponse.redirect(new URL('/admin', request.url));
  }
  
  // Otherwise, allow the request to proceed
  return NextResponse.next();
}

export const config = {
  // Matcher to protect all routes except for static assets and API routes.
  matcher: ['/((?!api|_next/static|_next/image|images|favicon.ico).*)'],
};
