// Create this file: src/app/api/auth/facebook/callback/route.ts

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
    const tokenResponse = await fetch(`https://graph.facebook.com/v18.0/oauth/access_token`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
      // Using GET with query params for Facebook
    });

    const tokenUrl = new URL('https://graph.facebook.com/v18.0/oauth/access_token');
    tokenUrl.searchParams.set('client_id', process.env.FACEBOOK_APP_ID!);
    tokenUrl.searchParams.set('client_secret', process.env.FACEBOOK_APP_SECRET!);
    tokenUrl.searchParams.set('redirect_uri', `${process.env.NEXTAUTH_URL}/api/auth/facebook/callback`);
    tokenUrl.searchParams.set('code', code);

    const tokenResponse2 = await fetch(tokenUrl.toString());
    const tokens = await tokenResponse2.json();

    if (!tokens.access_token) {
      throw new Error('No access token received');
    }

    // Get user info from Facebook
    const userUrl = new URL('https://graph.facebook.com/me');
    userUrl.searchParams.set('fields', 'id,name,email,first_name,last_name');
    userUrl.searchParams.set('access_token', tokens.access_token);

    const userResponse = await fetch(userUrl.toString());
    const facebookUser = await userResponse.json();

    if (!facebookUser.email) {
      throw new Error('No email received from Facebook');
    }

    // Create or find user in database
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');
    const usersCollection = db.collection('users');

    let user = await usersCollection.findOne({ 
      email: facebookUser.email, 
      role: 'customer' 
    });

    if (!user) {
      // Create new user
      const newUser = {
        email: facebookUser.email,
        name: facebookUser.name,
        firstName: facebookUser.first_name,
        lastName: facebookUser.last_name,
        role: 'customer',
        restaurantId: restaurantId,
        facebookId: facebookUser.id,
        emailVerified: new Date(),
        createdAt: new Date(),
      };

      const result = await usersCollection.insertOne(newUser);
      user = { ...newUser, _id: result.insertedId };
    } else {
      // Update existing user with Facebook ID if not present
      if (!user.facebookId) {
        await usersCollection.updateOne(
          { _id: user._id },
          { 
            $set: { 
              facebookId: facebookUser.id,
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
    console.error('Facebook OAuth error:', error);
    return NextResponse.redirect(`/${restaurantId}?error=oauth_failed`);
  }
}