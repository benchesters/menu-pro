
import { getIronSession, IronSessionData } from 'iron-session';
import { cookies } from 'next/headers';

export interface SessionData {
  isLoggedIn: boolean;
  username: string;
}

export const sessionOptions = {
  cookieName: 'menupro_session',
  password: process.env.SESSION_SECRET as string,
  cookieOptions: {
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'none' as const,
  },
  ttl: 60 * 60 * 24 * 30, // 30 days
};

export async function getSession() {
  const session = await getIronSession<SessionData>(cookies(), sessionOptions);
  return session;
}
