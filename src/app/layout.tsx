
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
import { getRestaurantList } from '@/lib/data';
import { getRestaurantHeaderData } from '@/lib/data';
import { getIronSession, IronSession } from 'iron-session';
import { sessionOptions, type SessionData } from '@/lib/session';
import { cookies, headers } from 'next/headers';

export const metadata: Metadata = {
  title: 'Menu Management',
  description: 'Edit your offerings by easily changing anything about your menu below',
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
  const isAuthPage = pathname === '/login' || pathname === '/signup';
  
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
    } else if (session.isLoggedIn && session.role === 'admin' && session.defaultRestaurantId) {
        // For admins, prioritize their default restaurant
        const restaurant = await getRestaurantHeaderData(session.defaultRestaurantId);
        restaurants = restaurant ? [restaurant] : [];
    } else if (session.isLoggedIn) { // Assumes admin or other roles that see all
        restaurants = await getRestaurantList();
    }
  }

  return (
    <html lang="en" suppressHydrationWarning>
       <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;600;700;800&display=swap" rel="stylesheet" />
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
                    <Header restaurants={restaurants} isLoggedIn={session?.isLoggedIn ?? false} username={session?.username} role={session?.role} />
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
