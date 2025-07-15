
'use server';

import { ManagementDashboard } from '@/components/layout/ManagementDashboard';
import { getRestaurantData } from '@/lib/data';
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

  // If a restaurant_id is specified in the URL, use it.
  // Otherwise, if the user is a client, use their assigned restaurantId.
  // Fallback to a default (or the first available restaurant for an admin).
  const restaurantId = params.restaurant_id 
    ? parseInt(params.restaurant_id as string) 
    : session.restaurantId ?? 99999;
  
  // We only fetch the minimal restaurant data needed for all views initially.
  // The specific menu, choice groups, or trash data will be fetched inside the dashboard components.
  const restaurantData = await getRestaurantData(restaurantId, { includeMenu: true });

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
