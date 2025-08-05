import NextAuth from "next-auth"
import GoogleProvider from "next-auth/providers/google"
import FacebookProvider from "next-auth/providers/facebook"
import clientPromise from "@/lib/mongodb"

const handler = NextAuth({
  // Remove MongoDB adapter - handle manually
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
    FacebookProvider({
      clientId: process.env.FACEBOOK_APP_ID!,
      clientSecret: process.env.FACEBOOK_APP_SECRET!,
    }),
  ],
  session: {
    strategy: "jwt",
  },
  callbacks: {
    async signIn({ user, account, profile }) {
      console.log('Social sign-in attempt:', { 
        provider: account?.provider, 
        email: user.email,
        name: user.name 
      });

      if (account?.provider === 'google' || account?.provider === 'facebook') {
        try {
          const mongo = await clientPromise;
          const db = mongo.db('Deegwa');
          const usersCollection = db.collection('users');

          // Check if user already exists
          let existingUser = await usersCollection.findOne({ 
            email: user.email, 
            role: 'customer' 
          });

          if (!existingUser) {
            // Create new user from social data
            const nameParts = user.name?.split(' ') || ['User'];
            const firstName = nameParts[0] || 'User';
            const lastName = nameParts.slice(1).join(' ') || '';
            const fullName = user.name || user.email;

            const newUser = {
              email: user.email,
              name: fullName,
              firstName: firstName,
              lastName: lastName,
              role: 'customer',
              socialProvider: account.provider,
              socialId: account.providerAccountId,
              image: user.image,
              emailVerified: new Date(),
              verified: true,
              restaurantId: 1, // Default - will be updated based on callback URL
              createdAt: new Date(),
            };

            const result = await usersCollection.insertOne(newUser);
            console.log('Created new social user:', result.insertedId);
          } else {
            // Update existing user with social data
            await usersCollection.updateOne(
              { _id: existingUser._id },
              {
                $set: {
                  socialProvider: account.provider,
                  socialId: account.providerAccountId,
                  image: user.image,
                  emailVerified: new Date(),
                  verified: true,
                  updatedAt: new Date()
                }
              }
            );
            console.log('Updated existing user with social data');
          }

          return true;
        } catch (error) {
          console.error('Social sign-in database error:', error);
          return false;
        }
      }
      
      return false;
    },

    async session({ session, token }) {
      // Add custom session data from database
      if (session.user?.email) {
        try {
          const mongo = await clientPromise;
          const db = mongo.db('Deegwa');
          const usersCollection = db.collection('users');
          
          const userData = await usersCollection.findOne({ 
            email: session.user.email, 
            role: 'customer' 
          });

          if (userData) {
            session.user.role = userData.role;
            session.user.restaurantId = userData.restaurantId;
            session.user.name = userData.name;
          }
        } catch (error) {
          console.error('Session callback error:', error);
        }
      }
      return session;
    },

    async jwt({ token, user, account }) {
      // Store user data in JWT
      if (user) {
        token.email = user.email;
        token.name = user.name;
      }
      return token;
    },

    async redirect({ url, baseUrl }) {
      console.log('Redirect callback:', { url, baseUrl });
      
      // Extract restaurant ID from callback URL
      const urlParams = new URLSearchParams(url.split('?')[1] || '');
      const callbackUrl = urlParams.get('callbackUrl') || url;
      
      // Check if callback URL contains restaurant ID
      const restaurantMatch = callbackUrl.match(/\/(\d+)/);
      if (restaurantMatch) {
        const restaurantId = restaurantMatch[1];
        console.log('Redirecting to restaurant:', restaurantId);
        return `${baseUrl}/${restaurantId}?social_login=success`;
      }
      
      // Default redirect
      if (url.startsWith("/")) return `${baseUrl}${url}`;
      if (url.startsWith(baseUrl)) return url;
      return baseUrl;
    },
  },
})

export { handler as GET, handler as POST }