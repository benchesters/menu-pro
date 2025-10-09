import { getServerSession } from "next-auth/next";
import { NextResponse } from "next/server";

export async function GET() {
  const session = await getServerSession();
  
  return NextResponse.json({
    isLoggedIn: !!session,
    addressCount: session?.user?.addresses?.length || 0,
    session: session,
  }, { status: 200 });
}