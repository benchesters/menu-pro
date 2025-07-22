
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getIronSession } from 'iron-session';
import { sessionOptions, type SessionData } from './lib/session';

export async function middleware(request: NextRequest) {
  const session = await getIronSession<SessionData>(request.cookies, sessionOptions);
  const { isLoggedIn, role, restaurantId } = session;
  const { pathname } = request.nextUrl;

  // Add the pathname to the request headers so it can be read in server components
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-pathname', pathname);

  // Regex to check if the path is a root-level number, e.g., /12345
  const isPublicMenuPath = /^\/\d+$/.test(pathname);

  // Paths that are always public
  const alwaysPublicPaths = ['/login', '/signup', '/forgot-password', '/reset-password'];

  const isPublicPath = alwaysPublicPaths.includes(pathname) || isPublicMenuPath;
  
  // Account page is protected and requires any logged in user
  const isAccountPath = pathname.startsWith('/account');

  // If trying to access a protected route without being logged in, redirect to login
  if (!isLoggedIn && !isPublicPath && !isAccountPath) {
    const loginUrl = new URL('/login', request.url);
    const redirectTo = pathname + request.nextUrl.search;
    
    // Avoid redirecting to the root if it's the default path
    if (redirectTo && redirectTo !== '/') {
        loginUrl.searchParams.set('redirect_to', redirectTo);
    }
    return NextResponse.redirect(loginUrl);
  }
  
   // If trying to access account page without being logged in, redirect to storefront login
   if (!isLoggedIn && isAccountPath) {
    // This assumes the customer login will be on the storefront page.
    // We might need a dedicated customer login page later.
    const storefrontUrl = new URL(request.headers.get('referer') || '/', request.url);
    return NextResponse.redirect(storefrontUrl);
  }


  // If logged in and trying to access a public-only page
  if (isLoggedIn && (pathname.startsWith('/login') || pathname.startsWith('/signup'))) {
    // Admins/Clients are redirected to their dashboards
    if (role === 'admin' || role === 'client') {
      const dashboardUrl = role === 'client' && restaurantId 
          ? `/?restaurant_id=${restaurantId}`
          : '/admin';
      return NextResponse.redirect(new URL(dashboardUrl, request.url));
    }
    // Customers are redirected to their account page
    if (role === 'customer') {
        return NextResponse.redirect(new URL('/account', request.url));
    }
  }
  
  // If a client tries to access an admin-only page, redirect them
  if (isLoggedIn && role === 'client' && (pathname.startsWith('/admin') || pathname.startsWith('/translations'))) {
      const clientDashboardUrl = `/?restaurant_id=${restaurantId || 99999}`; // Fallback ID
      return NextResponse.redirect(new URL(clientDashboardUrl, request.url));
  }

  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|images|favicon.ico).*)'],
};
