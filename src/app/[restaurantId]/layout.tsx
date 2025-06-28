
import type { Metadata } from 'next';
import '../globals.css';
import { Toaster } from "@/components/ui/toaster"

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&family=Montserrat:wght@600;700&display=swap" rel="stylesheet" />
      </head>
      <body className="font-body bg-gray-50 antialiased">
        <main>{children}</main>
        <Toaster />
      </body>
    </html>
  );
}
