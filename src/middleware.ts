import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Add the pathname to the request headers so it can be read in server components
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-pathname', pathname);

  // Get session data from cookies directly (simpler approach for middleware)
  const sessionCookie = request.cookies.get('menupro_session');
  let session: any = null;
  
  try {
    if (sessionCookie) {
      // This is a simplified check - we'll do full validation in server components
      // For now, we'll extract basic info from the cookie
      const sessionData = sessionCookie.value;
      // We can't easily decrypt iron-session in middleware, so we'll use a different approach
    }
  } catch {
    // If session parsing fails, treat as not logged in
  }

  // Regex to check if the path is a root-level number, e.g., /12345
  const isPublicMenuPath = /^\/\d+$/.test(pathname);

  // Paths that are always public
  const alwaysPublicPaths = ['/login', '/signup', '/forgot-password', '/reset-password'];

  const isPublicPath = alwaysPublicPaths.includes(pathname) || isPublicMenuPath;
  
  // Account page is protected and requires any logged in user
  const isAccountPath = pathname.startsWith('/account');

  // CRITICAL SECURITY FIX: Block access to admin areas for non-authenticated users
  const adminPaths = ['/admin', '/settings', '/menu-management', '/choice-groups', '/trash', '/translations'];
  const isAdminPath = adminPaths.some(path => pathname.startsWith(path));
  
  // For admin paths, we'll rely on server-side validation in each page
  // This middleware will handle basic routing logic
  
  // If trying to access admin areas without session cookie, redirect to login
  if (isAdminPath && !sessionCookie) {
    const loginUrl = new URL('/login', request.url);
    return NextResponse.redirect(loginUrl);
  }

  // If trying to access a protected route without session, redirect to login  
  if (!sessionCookie && !isPublicPath && !isAccountPath) {
    const loginUrl = new URL('/login', request.url);
    const redirectTo = pathname + request.nextUrl.search;
    
    // Avoid redirecting to the root if it's the default path
    if (redirectTo && redirectTo !== '/') {
        loginUrl.searchParams.set('redirect_to', redirectTo);
    }
    return NextResponse.redirect(loginUrl);
  }
  
   // If trying to access account page without session, redirect to storefront login
   if (!sessionCookie && isAccountPath) {
    const storefrontUrl = new URL(request.headers.get('referer') || '/', request.url);
    return NextResponse.redirect(storefrontUrl);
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