
'use server';

import { ManagementDashboard } from '@/components/layout/ManagementDashboard';
import { getRestaurantData, getRestaurantList } from '@/lib/data';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { sessionOptions, type SessionData } from '@/lib/session';

export default async function ManagementPage({ 
  searchParams 
}: { 
  searchParams: Promise<{ [key: string]: string | string[] | undefined }> 
}) {
  const params = await searchParams;
  const session = await getIronSession<SessionData>(cookies(), sessionOptions);

  // --- TEMPORARY LOGIN ---
  // This will log you in as the client for restaurant ID 99999
  // to allow you to work on the account page.
  if (!session.isLoggedIn) {
    session.isLoggedIn = true;
    session.username = "benchesters@hotmail.com";
    session.role = "client";
    session.restaurantId = 99999;
    await session.save();
  }
  // --- END TEMPORARY LOGIN ---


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
