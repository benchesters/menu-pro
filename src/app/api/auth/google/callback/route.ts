// Create this file: src/app/api/auth/google/callback/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { sessionOptions, type SessionData } from '@/lib/session';
import clientPromise from '@/lib/mongodb';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const state = searchParams.get('state'); // This is the restaurant ID
  const restaurantId = parseInt(state || '1');

  if (!code) {
    return NextResponse.redirect(`/${restaurantId}?error=oauth_failed`);
  }

  try {
    // Exchange code for access token
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        code,
        grant_type: 'authorization_code',
        redirect_uri: `${process.env.NEXTAUTH_URL}/api/auth/google/callback`,
      }),
    });

    const tokens = await tokenResponse.json();

    if (!tokens.access_token) {
      throw new Error('No access token received');
    }

    // Get user info from Google
    const userResponse = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: {
        Authorization: `Bearer ${tokens.access_token}`,
      },
    });

    const googleUser = await userResponse.json();

    // Create or find user in database
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');
    const usersCollection = db.collection('users');

    let user = await usersCollection.findOne({ 
      email: googleUser.email, 
      role: 'customer' 
    });

    if (!user) {
      // Create new user
      const newUser = {
        email: googleUser.email,
        name: googleUser.name,
        firstName: googleUser.given_name,
        lastName: googleUser.family_name,
        role: 'customer',
        restaurantId: restaurantId,
        googleId: googleUser.id,
        emailVerified: new Date(),
        createdAt: new Date(),
      };

      const result = await usersCollection.insertOne(newUser);
      user = { ...newUser, _id: result.insertedId };
    } else {
      // Update existing user with Google ID if not present
      if (!user.googleId) {
        await usersCollection.updateOne(
          { _id: user._id },
          { 
            $set: { 
              googleId: googleUser.id,
              emailVerified: new Date(),
              restaurantId: restaurantId // Update restaurant ID
            }
          }
        );
      }
    }

    // Create session
    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, sessionOptions);
    session.isLoggedIn = true;
    session.username = user.name || user.email;
    session.role = 'customer';
    await session.save();

    // Redirect back to restaurant page
    return NextResponse.redirect(`${process.env.NEXTAUTH_URL}/${restaurantId}`);

  } catch (error) {
    console.error('Google OAuth error:', error);
    return NextResponse.redirect(`/${restaurantId}?error=oauth_failed`);
  }
}