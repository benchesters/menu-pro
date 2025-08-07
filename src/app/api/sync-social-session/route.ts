import { NextRequest, NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { sessionOptions, type SessionData } from '@/lib/session';
import clientPromise from '@/lib/mongodb';

export async function POST(request: NextRequest) {
  try {
    const { email, restaurantId } = await request.json();

    if (!email) {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 });
    }

    // Get user from database to ensure they exist
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');
    const usersCollection = db.collection('users');
    
    const user = await usersCollection.findOne({ 
      email, 
      role: 'customer' 
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Update restaurant ID if provided
    if (restaurantId && user.restaurantId !== restaurantId) {
      await usersCollection.updateOne(
        { _id: user._id },
        { $set: { restaurantId: parseInt(restaurantId) } }
      );
    }

    // Create iron-session using the CORRECT format for customers
    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, sessionOptions);
    
    session.isLoggedIn = true;
    session.username = user.email; // ✅ FIXED: Use email for database consistency
    session.role = 'customer';
    session.displayName = user.name;
    session.firstName = user.firstName;
    session.lastName = user.lastName;
    session.phoneNumber = user.phoneNumber;
    if (user.address) {
        session.address = user.address;
    }
    await session.save();

    console.log('Iron-session created for social login user:', email);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Session sync error:', error);
    return NextResponse.json({ error: 'Failed to sync session' }, { status: 500 });
  }
}