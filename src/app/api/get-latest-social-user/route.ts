import { NextResponse } from 'next/server';
import clientPromise from '@/lib/mongodb';

export async function GET() {
  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');
    const usersCollection = db.collection('users');
    
    // Find the most recently created social user (last 5 minutes)
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
    
    const user = await usersCollection.findOne(
      { 
        role: 'customer',
        socialProvider: { $exists: true },
        createdAt: { $gte: fiveMinutesAgo }
      },
      { 
        sort: { createdAt: -1 },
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
      return NextResponse.json({ error: 'No recent social user found' }, { status: 404 });
    }
  } catch (error) {
    console.error('Error finding social user:', error);
    return NextResponse.json({ error: 'Database error' }, { status: 500 });
  }
}
