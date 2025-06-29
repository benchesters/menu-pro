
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

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const heads = headers();
  const pathname = heads.get('next-url') || '';
  const isPublicPage = pathname === '/login' || pathname === '/signup';

  // Only fetch session for protected pages to avoid rendering conflicts on public pages.
  const session = isPublicPage ? ({} as SessionData) : await getIronSession<SessionData>(cookies(), sessionOptions);
  const isLoggedIn = session.isLoggedIn ?? false;
  // Only fetch restaurants if the user is logged in and will see the dashboard.
  const restaurants = isLoggedIn ? await getRestaurantListAction() : [];

  return (
    <html lang="en" suppressHydrationWarning>
       <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&family=Montserrat:wght@600;700&display=swap" rel="stylesheet" />
      </head>
      <body className={cn("font-body antialiased", isLoggedIn ? "bg-muted/40" : "bg-background")} suppressHydrationWarning>
        <UndoProvider>
          <LanguageProvider>
            {isLoggedIn ? (
              <SidebarProvider>
                <AppSidebar />
                <SidebarInset>
                    <Header restaurants={restaurants} isLoggedIn={isLoggedIn} username={session.username} />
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
      </body>
    </html>
  );
}
