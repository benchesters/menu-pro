
import { getRestaurantData } from '@/lib/data';
import { ManagementDashboard } from '@/components/layout/ManagementDashboard';

export default async function ManagementPage({ searchParams }: { searchParams: { restaurant_id?: string; view?: string; } }) {
  const restaurantId = searchParams.restaurant_id ? parseInt(searchParams.restaurant_id) : 99999;
  
  // Fetch only the data needed for the initial view (Menu/Choices)
  const restaurantData = await getRestaurantData(restaurantId);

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

  // Definitively fix serialization errors by ensuring all passed props are plain objects.
  const plainRestaurantData = JSON.parse(JSON.stringify(restaurantData));

  return (
    <div className="p-4 md:p-6 bg-white md:bg-transparent">
      <ManagementDashboard restaurantData={plainRestaurantData} />
    </div>
  );
}
