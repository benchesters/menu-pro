
import type {Metadata} from 'next';
import './globals.css';
import { Toaster } from "@/components/ui/toaster"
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
  // Read the pathname from the header set by the middleware
  const pathname = heads.get('x-pathname') || '';

  const isPublicMenuPath = /^\/\d+$/.test(pathname);
  const isAuthPage = ['/login', '/signup', '/forgot-password', '/reset-password', '/verify-email'].includes(pathname);
  
  // A page is considered an "app page" if it is NOT a public menu or an auth page.
  // This determines whether to show the main application layout (sidebar, header, etc.).
  const isAppPage = !isPublicMenuPath && !isAuthPage;
  
  // Conditionally fetch data only for app pages to avoid running server logic on public pages.
  let session: IronSession<SessionData> | null = null;
  let restaurants: Awaited<ReturnType<typeof getRestaurantList>> = [];
  if (isAppPage) {
    session = await getIronSession<SessionData>(await cookies(), sessionOptions);
    if (session.isLoggedIn && session.role === 'client' && session.restaurantId) {
        const restaurant = await getRestaurantHeaderData(session.restaurantId);
        restaurants = restaurant ? [restaurant] : [];
    } else if (session.isLoggedIn && session.role === 'admin') { 
        restaurants = await getRestaurantList();
    }
  }

  return (
    <html lang="en" suppressHydrationWarning>
       <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700;900&family=Montserrat:wght@600;700&display=swap" rel="stylesheet" />
      </head>
      <body 
        className={cn(
            "font-body antialiased", 
            isAppPage ? "bg-muted/40" : "bg-background",
            isPublicMenuPath && "bg-gray-100"
        )} 
        suppressHydrationWarning
      >
        <UndoProvider>
          <LanguageProvider>
            <SessionProvider session={JSON.parse(JSON.stringify(session))}>
              {isAppPage ? (
                // Render the full application layout for authenticated pages
                <SidebarProvider>
                  <AppSidebar role={session?.role} />
                  <SidebarInset>
                    <Header restaurants={restaurants} isLoggedIn={session?.isLoggedIn ?? false} username={session?.username} role={session?.role} defaultRestaurantId={session?.defaultRestaurantId} />
                    {children}
                  </SidebarInset>
                </SidebarProvider>
              ) : (
                // Render only the page content for public pages
                children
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
