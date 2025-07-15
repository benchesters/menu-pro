
'use client';

import { SessionData } from '@/lib/session';
import { createContext, ReactNode } from 'react';

export const SessionContext = createContext<{ session: SessionData | null }>({ session: null });

export function SessionProvider({
  children,
  session,
}: {
  children: ReactNode;
  session: SessionData | null;
}) {
  return (
    <SessionContext.Provider value={{ session }}>
      {children}
    </SessionContext.Provider>
  );
}
