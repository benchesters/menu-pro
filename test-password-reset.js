require('dotenv').config({ path: '.env.local' });
const { MongoClient } = require('mongodb');

async function testPasswordReset() {
  try {
    console.log('Using MongoDB URI:', process.env.MONGODB_URI);
    
    const client = new MongoClient(process.env.MONGODB_URI);
    await client.connect();
    console.log('✅ Connected to MongoDB');
    
    const db = client.db('Deegwa');
    const user = await db.collection('users').findOne({ email: 'testmail@deegwa.com' });
    
    if (user) {
      console.log('✅ User found in database:', user.email);
      console.log('User role:', user.role);
    } else {
      console.log('❌ User NOT found in database');
    }
    
    await client.close();
  } catch (error) {
    console.error('❌ Database error:', error.message);
  }
}

testPasswordReset();
