// Session configuration for iron-session
import type { UserAddress } from './types';

export interface SessionData {
  isLoggedIn: boolean;
  username: string;
  role?: 'admin' | 'client' | 'customer';
  restaurantId?: number;
  defaultRestaurantId?: number;
  defaultRestaurantName?: string;
  addresses?: UserAddress[]; // Add this line
  // Add these fields for customer checkout:
  displayName?: string;
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  address?: {
    address: string;
    unit?: string;
    roomNumber?: string;
    postcode: string;
  };
}

export const sessionOptions = {
  cookieName: 'menupro_session',
  password: process.env.SESSION_SECRET as string,
  cookieOptions: {
    // A secure cookie is required for 'sameSite: "none"' to work.
    // This is essential for cross-site contexts like iframes.
    secure: true,
    sameSite: 'none' as const,
  },
  ttl: 60 * 60 * 24 * 30, // 30 days,
};