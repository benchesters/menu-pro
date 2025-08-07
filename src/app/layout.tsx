import type {Metadata} from 'next';
import './globals.css';
import { Toaster } from "@/components/ui/toaster";
import { SidebarProvider, SidebarInset } from '@/components/ui/sidebar';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { Header } from '@/components/layout/Header';
import { UndoProvider } from '@/components/providers/UndoProvider';
import { LanguageProvider } from '@/components/providers/LanguageProvider';
import { SessionProvider } from '@/components/providers/SessionProvider';
import { UndoToast } from '@/components/ui/UndoToast';
import { cn } from '@/lib/utils';
import { getRestaurantList, getRestaurantHeaderData } from '@/lib/data';
import { getIronSession, IronSession } from 'iron-session';
import { sessionOptions, type SessionData } from '@/lib/session';
import { cookies, headers } from 'next/headers';

export const metadata: Metadata = {
  title: 'MenuPro',
  description: 'Manage your restaurant menu with ease.',
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const heads = await headers();
  const pathname = heads.get('x-pathname') || '';

  const isPublicMenuPath = /^\/\d+$/.test(pathname);
  const isAuthPage = ['/login', '/signup', '/forgot-password', '/reset-password', '/verify-email'].includes(pathname);
  const isCustomerAccountPage = pathname.startsWith('/account');
  const isCheckoutPage = pathname.startsWith('/checkout');
  const isHomePage = pathname === '/';
  
  let session: IronSession<SessionData> | null = null;
  let restaurants: Awaited<ReturnType<typeof getRestaurantList>> = [];

  if (!isPublicMenuPath) {
    session = await getIronSession<SessionData>(await cookies(), sessionOptions);
  }

  console.log('=== LAYOUT DEBUG ===');
  console.log('pathname:', pathname);
  console.log('session role:', session?.role);
  console.log('session isLoggedIn:', session?.isLoggedIn);
  console.log('isPublicMenuPath:', isPublicMenuPath);
  console.log('isHomePage:', isHomePage);
  console.log('isAppPage calculation will be:', !isPublicMenuPath && !isAuthPage && !isCustomerAccountPage && !isCheckoutPage && !isHomePage && session?.role !== 'customer');

  // Calculate isAppPage AFTER we have the session - customers should never see admin interface
  const isAppPage = !isPublicMenuPath && 
                     !isAuthPage && 
                     !isCustomerAccountPage && 
                     !isCheckoutPage && 
                     !isHomePage && 
                     session?.role !== 'customer';

  console.log('FINAL isAppPage value:', isAppPage);
  console.log('Will show admin interface?', isAppPage);
  console.log('==================');
  
  if (isAppPage) {
    console.log('ENTERING ADMIN INTERFACE LOGIC');
    if (session?.isLoggedIn && session.role === 'client' && session.restaurantId) {
        const restaurant = await getRestaurantHeaderData(session.restaurantId);
        restaurants = restaurant ? [restaurant] : [];
    } else if (session?.isLoggedIn && session.role === 'admin') { 
        restaurants = await getRestaurantList();
    }
  } else {
    console.log('NOT SHOWING ADMIN INTERFACE - GOOD!');
  }

  // Type-safe role filtering - only pass admin/client roles to components
  const adminClientRole: 'admin' | 'client' | undefined = 
    session?.role === 'admin' || session?.role === 'client' ? session.role : undefined;

  // Transform restaurants to match Header's expected type - fixed type mapping
  const headerRestaurants = restaurants.map(r => ({
    id: r.id,
    restaurant_name: r.restaurant_name,
    menuImportUrl: r.menuImportUrl,
    choiceGroupImportUrl: r.choiceGroupImportUrl,
    clientDetails: r.clientDetails ? {
      isLive: r.clientDetails.isLive
    } : undefined
  }));

  // MORE AGGRESSIVE DEBUG
  console.log('RENDERING DECISION:');
  console.log('isAppPage:', isAppPage);
  console.log('Will render admin sidebar?', isAppPage);

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;600;700&display=swap" rel="stylesheet" />
      </head>
      <body 
        className={cn(
          "font-body antialiased", 
          isAppPage ? "bg-muted/40" : "bg-background",
          (isPublicMenuPath || isCustomerAccountPage) && "bg-gray-100"
        )} 
        suppressHydrationWarning
      >
        <UndoProvider>
          <LanguageProvider>
            <SessionProvider session={JSON.parse(JSON.stringify(session))}>
              {/* ADD VISIBLE DEBUG ON PAGE */}
              {session?.role === 'customer' && (
                <div style={{
                  position: 'fixed',
                  top: 0,
                  left: 0,
                  backgroundColor: 'red',
                  color: 'white',
                  padding: '10px',
                  zIndex: 9999,
                  fontSize: '12px'
                }}>
                  DEBUG: Customer logged in. isAppPage: {isAppPage.toString()}. Should NOT see admin interface!
                </div>
              )}
              
              {isAppPage ? (
                <div>
                  <div style={{
                    position: 'fixed',
                    top: '40px',
                    left: 0,
                    backgroundColor: 'orange',
                    color: 'black',
                    padding: '10px',
                    zIndex: 9999,
                    fontSize: '12px'
                  }}>
                    ERROR: Showing admin interface when isAppPage = {isAppPage.toString()}
                  </div>
                  <SidebarProvider>
                    <AppSidebar role={adminClientRole} />
                    <SidebarInset>
                      <Header 
                        restaurants={headerRestaurants} 
                        isLoggedIn={session?.isLoggedIn ?? false} 
                        username={session?.username ?? undefined} 
                        role={adminClientRole} 
                        defaultRestaurantId={session?.defaultRestaurantId ?? undefined} 
                      />
                      {children}
                    </SidebarInset>
                  </SidebarProvider>
                </div>
              ) : (
                <div>
                  <div style={{
                    position: 'fixed',
                    top: '40px',
                    left: 0,
                    backgroundColor: 'green',
                    color: 'white',
                    padding: '10px',
                    zIndex: 9999,
                    fontSize: '12px'
                  }}>
                    CORRECT: NOT showing admin interface. isAppPage = {isAppPage.toString()}
                  </div>
                  {children}
                </div>
              )}
              <Toaster />
              <UndoToast />
            </SessionProvider>
          </LanguageProvider>
        </UndoProvider>
      </body>
    </html>
  );
}