
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getIronSession } from 'iron-session';
import { sessionOptions, type SessionData } from './lib/session';

export async function middleware(request: NextRequest) {
  // IMPORTANT: In middleware, getIronSession requires the request.cookies object, NOT the cookies() function.
  const session = await getIronSession<SessionData>(request.cookies, sessionOptions);
  const { isLoggedIn } = session;
  const { pathname, search } = request.nextUrl;

  // If user is logged in and tries to access login page, redirect to admin.
  if (isLoggedIn && pathname.startsWith('/login')) {
    return NextResponse.redirect(new URL('/admin', request.url));
  }

  // If user is not logged in and tries to access a protected page, redirect to login.
  if (!isLoggedIn && !pathname.startsWith('/login')) {
    const loginUrl = new URL('/login', request.url);
    const redirectTo = pathname + search;
    
    // Avoid setting a redirect to the root, as it's the default.
    if (redirectTo && redirectTo !== '/') {
        loginUrl.searchParams.set('redirect_to', redirectTo);
    }
    return NextResponse.redirect(loginUrl);
  }

  // Allow the request to proceed. The layout will handle its own session checks.
  return NextResponse.next();
}

export const config = {
  // Matcher to protect all routes except for static assets and API routes.
  matcher: ['/((?!api|_next/static|_next/image|images|favicon.ico).*)'],
};
