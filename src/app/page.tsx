
import { getRestaurantData, getDeletedData } from '@/lib/data';
import { ManagementDashboard } from '@/components/layout/ManagementDashboard';
import { redirect } from 'next/navigation';

export default async function ManagementPage({ searchParams }: { searchParams: { restaurant_id?: string; view?: string; } }) {
  const restaurantId = searchParams.restaurant_id ? parseInt(searchParams.restaurant_id) : 99999;
  
  // Fetch all data required for the dashboards at once.
  const [restaurantData, deletedData] = await Promise.all([
      getRestaurantData(restaurantId),
      getDeletedData(restaurantId)
  ]);

  if (!restaurantData || !deletedData) {
    const newSearchParams = new URLSearchParams();
    if (searchParams.restaurant_id) {
      newSearchParams.set('restaurant_id', searchParams.restaurant_id);
    }
    // A simple non-found page for now, or redirect if no valid restaurant is found at all.
     return (
        <div className="flex items-center justify-center h-screen">
            <div className="text-center">
                <h1 className="text-2xl font-bold">Restaurant not found</h1>
                <p className="text-muted-foreground">Could not find data for restaurant ID: {restaurantId}</p>
            </div>
        </div>
    );
  }

  // Definitively fix serialization errors by ensuring all passed props are plain objects.
  const plainRestaurantData = JSON.parse(JSON.stringify(restaurantData));
  const plainDeletedData = JSON.parse(JSON.stringify(deletedData));

  return (
    <div className="p-4 md:p-6 bg-white md:bg-transparent">
      <ManagementDashboard restaurantData={plainRestaurantData} deletedData={plainDeletedData} />
    </div>
  );
}
