// Create this file: src/app/api/auth/facebook/route.ts

import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const restaurantId = searchParams.get('restaurantId') || '1';
  
  const facebookAuthUrl = new URL('https://www.facebook.com/v18.0/dialog/oauth');
  facebookAuthUrl.searchParams.set('client_id', process.env.FACEBOOK_APP_ID!);
  facebookAuthUrl.searchParams.set('redirect_uri', `${process.env.NEXTAUTH_URL}/api/auth/facebook/callback`);
  facebookAuthUrl.searchParams.set('scope', 'email,public_profile');
  facebookAuthUrl.searchParams.set('response_type', 'code');
  facebookAuthUrl.searchParams.set('state', restaurantId); // Pass restaurant ID in state
  
  return NextResponse.redirect(facebookAuthUrl.toString());
}