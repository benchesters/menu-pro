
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
import { headers } from 'next/headers';

export const metadata: Metadata = {
  title: 'Menu Management',
  description: 'Edit your offerings by easily changing anything about your menu below',
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const restaurants = await getRestaurantListAction();
  const headerList = headers();
  const isLoggedIn = headerList.get('x-is-logged-in') === 'true';

  return (
    <html lang="en" suppressHydrationWarning>
       <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&family=Montserrat:wght@600;700&display=swap" rel="stylesheet" />
      </head>
      <body className={cn("font-body antialiased", isLoggedIn ? "bg-muted/40" : "")} suppressHydrationWarning>
        <UndoProvider>
          <LanguageProvider>
            <SidebarProvider>
                {isLoggedIn ? (
                  <>
                    <AppSidebar />
                    <SidebarInset>
                        <Header restaurants={restaurants} isLoggedIn={isLoggedIn} />
                        {children}
                    </SidebarInset>
                  </>
                ) : (
                  children
                )}
            </SidebarProvider>
            <Toaster />
            <UndoToast />
          </LanguageProvider>
        </UndoProvider>
      </body>
    </html>
  );
}
