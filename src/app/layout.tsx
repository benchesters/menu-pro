import type {Metadata} from 'next';
import './globals.css';
import { Toaster } from "@/components/ui/toaster";
import { SidebarProvider, SidebarInset } from '@/components/ui/sidebar';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { Header } from '@/components/layout/Header';
import { UndoProvider } from '@/components/providers/UndoProvider';
import { LanguageProvider } from '@/components/providers/LanguageProvider';
import { SessionProvider } from 'next-auth/react';
import { UndoToast } from '@/components/ui/UndoToast';
import { cn } from '@/lib/utils';
import { getRestaurantList, getRestaurantHeaderData } from '@/lib/data';
import { getServerSession } from 'next-auth';
import { headers } from 'next/headers';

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
  const isAppPage = !isPublicMenuPath && !isAuthPage && !isCustomerAccountPage;
  
  // Use NextAuth session instead of Iron Session
  const session = await getServerSession();
  let restaurants: Awaited<ReturnType<typeof getRestaurantList>> = [];

  if (isAppPage && session?.user) {
    const userRole = session.user.role;
    const userRestaurantId = session.user.restaurantId;
    
    if (userRole === 'client' && userRestaurantId) {
        const restaurant = await getRestaurantHeaderData(userRestaurantId);
        restaurants = restaurant ? [restaurant] : [];
    } else if (userRole === 'admin') { 
        restaurants = await getRestaurantList();
    }
  }

  // Type-safe role filtering - only pass admin/client roles to components
  const adminClientRole: 'admin' | 'client' | undefined = 
    session?.user?.role === 'admin' || session?.user?.role === 'client' ? session.user.role as 'admin' | 'client' : undefined;

  // Transform restaurants to match Header's expected type
  const headerRestaurants = restaurants.map(r => ({
    id: r.id,
    restaurant_name: r.restaurant_name,
    menuImportUrl: r.menuImportUrl,
    choiceGroupImportUrl: r.choiceGroupImportUrl,
    clientDetails: r.clientDetails ? {
      isLive: r.clientDetails.isLive
    } : undefined
  }));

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
        <SessionProvider session={session}>
          <UndoProvider>
            <LanguageProvider>
              {isAppPage ? (
                <SidebarProvider>
                  <AppSidebar role={adminClientRole} />
                  <SidebarInset>
                    <Header 
                      restaurants={headerRestaurants} 
                      isLoggedIn={!!session?.user} 
                      username={session?.user?.name ?? undefined} 
                      role={adminClientRole} 
                      defaultRestaurantId={session?.user?.defaultRestaurantId ?? undefined} 
                    />
                    {children}
                  </SidebarInset>
                </SidebarProvider>
              ) : (
                children
              )}
              <Toaster />
              <UndoToast />
            </LanguageProvider>
          </UndoProvider>
        </SessionProvider>
      </body>
    </html>
  );
}