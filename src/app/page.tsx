'use server';

import { ManagementDashboard } from '@/components/layout/ManagementDashboard';
import { getRestaurantData, getRestaurantList } from '@/lib/data';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { sessionOptions, type SessionData } from '@/lib/session';
import { redirect } from 'next/navigation';
import clientPromise from '@/lib/mongodb';

export default async function HomePage({ 
  searchParams 
}: { 
  searchParams: Promise<{ [key: string]: string | string[] | undefined }> 
}) {
  const params = await searchParams;
  const session = await getIronSession<SessionData>(await cookies(), sessionOptions);

  // SECURITY: Handle different user types properly
  if (session?.isLoggedIn) {
    if (session.role === 'customer') {
      // Customers should be redirected to their assigned restaurant
      const mongo = await clientPromise;
      const db = mongo.db('Deegwa');
      const usersCollection = db.collection('users');
      
      const user = await usersCollection.findOne({ 
        email: session.username, 
        role: 'customer' 
      });
      
      if (user && user.restaurantId) {
        redirect(`/${user.restaurantId}`);
      } else {
        // Customer without assigned restaurant - redirect to a default or show error
        return (
          <div className="flex items-center justify-center h-screen">
            <div className="text-center">
              <h1 className="text-2xl font-bold">Access Restricted</h1>
              <p className="text-muted-foreground">You don't have access to this page. Please contact support.</p>
            </div>
          </div>
        );
      }
    } else if (session.role === 'admin' || session.role === 'client') {
      // Admin/Client users can access the management dashboard
      // ... existing admin/client logic ...
    } else {
      // Unknown role
      return (
        <div className="flex items-center justify-center h-screen">
          <div className="text-center">
            <h1 className="text-2xl font-bold">Access Denied</h1>
            <p className="text-muted-foreground">You don't have permission to access this page.</p>
          </div>
        </div>
      );
    }
  } else {
    // Not logged in - show landing page or redirect to login
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <h1 className="text-3xl font-bold mb-4">Welcome to Deegwa</h1>
          <p className="text-muted-foreground mb-6">Please log in to continue</p>
          <a href="/login" className="bg-blue-500 text-white px-6 py-2 rounded hover:bg-blue-600">
            Login
          </a>
        </div>
      </div>
    );
  }

  // EXISTING ADMIN/CLIENT LOGIC (only reached by admin/client users)
  let restaurantId: number | undefined;

  // 1. If a restaurant_id is specified in the URL, use it (highest priority).
  if (params.restaurant_id) {
    restaurantId = parseInt(params.restaurant_id as string);
  }
  // 2. If the user is a client, use their assigned restaurantId.
  else if (session.role === 'client' && session.restaurantId) {
    restaurantId = session.restaurantId;
  }
  // 3. If the user is an admin, use their saved default ID.
  else if (session.role === 'admin' && session.defaultRestaurantId) {
    restaurantId = session.defaultRestaurantId;
  }
  
  // 4. Fallback for admins: get the first restaurant from the list.
  if (!restaurantId && session.role === 'admin') {
      const restaurants = await getRestaurantList();
      if (restaurants.length > 0) {
          restaurantId = restaurants[0].id;
      }
  }

  // Final fallback if no restaurant could be determined.
  if (!restaurantId) {
      restaurantId = 99999;
  }
  
  // Always include both menu and choice groups for the management page.
  const restaurantData = await getRestaurantData(restaurantId, { includeMenu: true, includeChoiceGroups: true });

  if (!restaurantData) {
    return (
        <div className="flex items-center justify-center h-screen">
            <div className="text-center">
                <h1 className="text-2xl font-bold">Restaurant not found</h1>
                <p className="text-muted-foreground">Could not find data for restaurant ID: {restaurantId}</p>
            </div>
        </div>
    );
  }

  // Sanitize data for the client
  const plainRestaurantData = JSON.parse(JSON.stringify(restaurantData));

  return (
    <div className="p-4 wide:p-6 bg-white wide:bg-transparent">
      <ManagementDashboard key={restaurantId} initialData={plainRestaurantData} />
    </div>
  );
}