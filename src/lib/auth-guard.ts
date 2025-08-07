import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { sessionOptions, type SessionData } from '@/lib/session';
import { redirect } from 'next/navigation';

export async function requireAdminAccess() {
  const session = await getIronSession<SessionData>(await cookies(), sessionOptions);
  
  if (!session?.isLoggedIn) {
    redirect('/login');
  }
  
  if (session.role === 'customer') {
    redirect('/'); // Redirect customers away from admin areas
  }
  
  return session;
}
