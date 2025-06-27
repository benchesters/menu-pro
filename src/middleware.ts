
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getIronSession } from 'iron-session';
import { sessionOptions, type SessionData } from './lib/session';

export async function middleware(request: NextRequest) {
  const session = await getIronSession<SessionData>(request.cookies, sessionOptions);
  const { isLoggedIn } = session;
  const { pathname, search } = request.nextUrl;

  // Auth logic: redirect if not logged in or if trying to access login page when already logged in.
  if (isLoggedIn && pathname.startsWith('/login')) {
    return NextResponse.redirect(new URL('/admin', request.url));
  }

  if (!isLoggedIn && !pathname.startsWith('/login')) {
    const loginUrl = new URL('/login', request.url);
    const redirectTo = pathname + search;
    // Avoid setting a redirect to the root, as it's the default.
    if (redirectTo && redirectTo !== '/') {
        loginUrl.searchParams.set('redirect_to', redirectTo);
    }
    return NextResponse.redirect(loginUrl);
  }

  // No need to set headers anymore, as the layout will get the session directly.
  return NextResponse.next();
}

export const config = {
  // Matcher to protect all routes except for static assets and API routes.
  matcher: ['/((?!api|_next/static|_next/image|images|favicon.ico).*)'],
};
