
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/request';
import { getIronSession } from 'iron-session';
import { sessionOptions, type SessionData } from './lib/session';

export async function middleware(request: NextRequest) {
  const session = await getIronSession<SessionData>(request.cookies, sessionOptions);
  const { isLoggedIn } = session;
  const { pathname } = request.nextUrl;

  // Regex to check if the path is a root-level number, e.g., /12345
  const isPublicMenuPath = /^\/\d+$/.test(pathname);

  // Paths that are always public
  const alwaysPublicPaths = ['/login', '/signup'];

  const isPublicPath = alwaysPublicPaths.includes(pathname) || isPublicMenuPath;

  // If trying to access a protected route without being logged in, redirect to login
  if (!isLoggedIn && !isPublicPath) {
    const loginUrl = new URL('/login', request.url);
    const redirectTo = pathname + request.nextUrl.search;
    
    // Avoid redirecting to the root if it's the default path
    if (redirectTo && redirectTo !== '/') {
        loginUrl.searchParams.set('redirect_to', redirectTo);
    }
    return NextResponse.redirect(loginUrl);
  }

  // If logged in and trying to access the login page, redirect to admin
  if (isLoggedIn && (pathname.startsWith('/login') || pathname.startsWith('/signup'))) {
    return NextResponse.redirect(new URL('/admin', request.url));
  }
  
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|images|favicon.ico).*)'],
};
