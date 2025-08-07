import { NextResponse } from 'next/server';
import clientPromise from '@/lib/mongodb';

export async function GET() {
  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');
    const usersCollection = db.collection('users');
    
    // Find the most recently created social user (last 10 minutes instead of 5)
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
    
    const user = await usersCollection.findOne(
      { 
        role: 'customer',
        socialProvider: { $exists: true },
        $or: [
          { createdAt: { $gte: tenMinutesAgo } },
          { updatedAt: { $gte: tenMinutesAgo } }  // Also check updatedAt for existing users
        ]
      },
      { 
        sort: { updatedAt: -1, createdAt: -1 },
        projection: { email: 1, name: 1 }
      }
    );

    if (user) {
      console.log('Found recent social user:', user.email);
      return NextResponse.json({ 
        email: user.email, 
        name: user.name 
      });
    } else {
      console.log('No recent social user found');
      
      // Debug: Show what users we do have
      const recentUsers = await usersCollection.find(
        { role: 'customer', socialProvider: { $exists: true } },
        { 
          sort: { updatedAt: -1, createdAt: -1 }, 
          limit: 3,
          projection: { email: 1, createdAt: 1, updatedAt: 1 }
        }
      ).toArray();
      
      console.log('Recent social users:', recentUsers);
      
      return NextResponse.json({ error: 'No recent social user found' }, { status: 404 });
    }
  } catch (error) {
    console.error('Error finding social user:', error);
    return NextResponse.json({ error: 'Database error' }, { status: 500 });
  }
}
