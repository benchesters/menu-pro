// Create this file: src/app/api/auth/[...nextauth]/route.ts

import NextAuth from "next-auth"
import GoogleProvider from "next-auth/providers/google"
import FacebookProvider from "next-auth/providers/facebook"
import CredentialsProvider from "next-auth/providers/credentials"
import { MongoDBAdapter } from "@auth/mongodb-adapter"
import clientPromise from "@/lib/mongodb"
import bcrypt from "bcryptjs"

const handler = NextAuth({
  adapter: MongoDBAdapter(clientPromise),
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
    FacebookProvider({
      clientId: process.env.FACEBOOK_APP_ID!,
      clientSecret: process.env.FACEBOOK_APP_SECRET!,
    }),
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        restaurantId: { label: "Restaurant ID", type: "text" }
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          return null
        }

        try {
          const db = (await clientPromise).db('Deegwa')
          const usersCollection = db.collection('users')
          
          const user = await usersCollection.findOne({ 
            email: credentials.email,
            role: { $in: ['customer', 'admin', 'client'] }
          })

          if (!user || !user.password) {
            return null
          }

          const isPasswordValid = await bcrypt.compare(credentials.password, user.password)
          if (!isPasswordValid) {
            return null
          }

          if (user.role === 'client') {
            const restaurantsCollection = db.collection('restaurants')
            const restaurant = await restaurantsCollection.findOne({ id: user.restaurantId })
            if (!restaurant?.clientDetails?.isApproved) {
              return null
            }
          }

          return {
            id: user._id.toString(),
            email: user.email,
            name: user.name,
            role: user.role,
            restaurantId: user.restaurantId,
            defaultRestaurantId: user.defaultRestaurantId,
          }
        } catch (error) {
          console.error('Auth error:', error)
          return null
        }
      },
    }),
  ],
  session: {
    strategy: "jwt",
  },
  callbacks: {
    async signIn({ user, account, profile }) {
      // Handle social login restaurant association
      if (account?.provider === 'google' || account?.provider === 'facebook') {
        // Get restaurant ID from the URL state parameter
        // This will be handled differently - we'll pass it through the signIn call
        const restaurantId = 1 // Default for now, will be updated via signIn params
        
        try {
          const db = (await clientPromise).db('Deegwa')
          const usersCollection = db.collection('users')
          
          await usersCollection.updateOne(
            { email: user.email },
            {
              $set: {
                restaurantId: restaurantId,
                role: 'customer',
                emailVerified: new Date(),
              },
              $setOnInsert: {
                createdAt: new Date(),
              }
            },
            { upsert: true }
          )
        } catch (error) {
          console.error('Sign-in error:', error)
          return false
        }
      }
      return true
    },
    async jwt({ token, user }) {
      // Add role and restaurant info to JWT
      if (user) {
        token.role = user.role
        token.restaurantId = user.restaurantId
        token.defaultRestaurantId = user.defaultRestaurantId
      }
      
      return token
    },
    async session({ session, token }) {
      // Add role and restaurant info to session
      if (token) {
        session.user.role = token.role as string
        session.user.restaurantId = token.restaurantId as number
        session.user.defaultRestaurantId = token.defaultRestaurantId as number
      }
      return session
    },
    async redirect({ url, baseUrl }) {
      // Handle post-login redirects
      const urlObj = new URL(url, baseUrl)
      const restaurantId = urlObj.searchParams.get('restaurantId')
      
      if (restaurantId) {
        return `${baseUrl}/${restaurantId}`
      }
      
      if (url.startsWith("/")) return `${baseUrl}${url}`
      else if (new URL(url).origin === baseUrl) return url
      return baseUrl
    },
  },
  pages: {
    signIn: undefined,
  },
})

export { handler as GET, handler as POST }