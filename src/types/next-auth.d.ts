// Create this file: src/types/next-auth.d.ts

import { DefaultSession, DefaultUser } from "next-auth"
import { JWT, DefaultJWT } from "next-auth/jwt"

declare module "next-auth" {
  interface Session {
    user: {
      role?: string
      restaurantId?: number
      defaultRestaurantId?: number
    } & DefaultSession["user"]
  }

  interface User extends DefaultUser {
    role?: string
    restaurantId?: number
    defaultRestaurantId?: number
  }
}

declare module "next-auth/jwt" {
  interface JWT extends DefaultJWT {
    role?: string
    restaurantId?: number
    defaultRestaurantId?: number
  }
}