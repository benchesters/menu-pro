
import type {Metadata} from 'next';
import './globals.css';
import { Toaster } from "@/components/ui/toaster"
import { SidebarProvider, SidebarInset } from '@/components/ui/sidebar';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { Header } from '@/components/layout/Header';
import { UndoProvider } from '@/components/providers/UndoProvider';
import { LanguageProvider } from '@/components/providers/LanguageProvider';
import { UndoToast } from '@/components/ui/UndoToast';
import { cn } from '@/lib/utils';
import { getRestaurantListAction } from '@/lib/actions';
import { getIronSession } from 'iron-session';
import { sessionOptions, type SessionData } from '@/lib/session';
import { cookies, headers } from 'next/headers';

export const metadata: Metadata = {
  title: 'Menu Management',
  description: 'Edit your offerings by easily changing anything about your menu below',
};

// This component contains the authenticated layout and all its data fetching.
// It will only be rendered on protected routes, avoiding dynamic API conflicts on public routes.
async function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  const session = await getIronSession<SessionData>(cookies(), sessionOptions);
  const restaurants = await getRestaurantListAction();
  
  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <Header restaurants={restaurants} isLoggedIn={session.isLoggedIn ?? false} username={session.username} />
        {children}
      </SidebarInset>
    </SidebarProvider>
  );
}


export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const heads = headers();
  const pathname = heads.get('next-url') || '';

  const isPublicMenuPath = /^\/\d+$/.test(pathname);
  const isAuthPage = pathname === '/login' || pathname === '/signup';
  
  // A page is considered "public" if it's an auth page or the public restaurant menu.
  // Otherwise, it's a protected "app" page that needs the sidebar and header.
  const isAppPage = !isPublicMenuPath && !isAuthPage;

  return (
    <html lang="en" suppressHydrationWarning>
       <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&family=Montserrat:wght@600;700&display=swap" rel="stylesheet" />
      </head>
      <body 
        className={cn(
            "font-body antialiased", 
            isAppPage ? "bg-muted/40" : "bg-background",
            isPublicMenuPath && "bg-gray-50"
        )} 
        suppressHydrationWarning
      >
        <UndoProvider>
          <LanguageProvider>
            {isAppPage ? (
              <AuthenticatedLayout>{children}</AuthenticatedLayout>
            ) : (
              children
            )}
            <Toaster />
            <UndoToast />
          </LanguageProvider>
        </UndoProvider>
      </body>
    </html>
  );
}
