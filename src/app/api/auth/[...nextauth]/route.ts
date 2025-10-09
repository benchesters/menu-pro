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
        console.log('🟠 NextAuth authorize called with email:', credentials?.email);

        if (!credentials?.email || !credentials?.password) {
          console.log('🔴 Missing credentials');
          return null
        }

        try {
          console.log('🟠 Connecting to database...');
          const db = (await clientPromise).db('Deegwa')
          const usersCollection = db.collection('users')

          console.log('🟠 Looking for user:', credentials.email);
          const user = await usersCollection.findOne({ 
            email: credentials.email,
            role: { $in: ['customer', 'admin', 'client'] }
          })

          console.log('🟠 User found:', user ? 'YES' : 'NO');
          if (!user || !user.password) {
            console.log('🔴 No user or no password');
            return null
          }
          console.log('🟠 Comparing passwords...');
          const isPasswordValid = await bcrypt.compare(credentials.password, user.password)
          console.log('🟠 Password valid:', isPasswordValid);
          if (!isPasswordValid) {
            console.log('🔴 Invalid password');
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
            firstName: user.firstName,
            lastName: user.lastName,
            phoneNumber: user.phoneNumber,
            addresses: user.addresses || [],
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
      if (account?.provider === 'google' || account?.provider === 'facebook') {
        const restaurantId = 1
        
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
      if (user) {
        token.role = user.role
        token.restaurantId = user.restaurantId
        token.defaultRestaurantId = user.defaultRestaurantId
        token.firstName = user.firstName
        token.lastName = user.lastName
        token.phoneNumber = user.phoneNumber
        token.addresses = user.addresses
      }
      return token
    },
    async session({ session, token }) {
      if (token) {
        session.user.role = token.role as string
        session.user.restaurantId = token.restaurantId as number
        session.user.defaultRestaurantId = token.defaultRestaurantId as number
        session.user.firstName = token.firstName as string
        session.user.lastName = token.lastName as string
        session.user.phoneNumber = token.phoneNumber as string
        session.user.addresses = token.addresses as any[]
      }
      return session
    },
    async redirect({ url, baseUrl }) {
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