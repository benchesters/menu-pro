
import { getRestaurantData } from '@/lib/data';
import { MenuDashboard } from '@/components/menu/MenuDashboard';

export default async function MenuManagementPage({ searchParams }: { searchParams: { restaurant_id?: string } }) {
  const restaurantId = searchParams.restaurant_id ? parseInt(searchParams.restaurant_id) : 99999;
  const restaurantData = await getRestaurantData(restaurantId);

  if (!restaurantData) {
    return (
        <div className="flex items-center justify-center h-screen">
            <div className="text-center">
                <h1 className="text-2xl font-bold mb-2">Restaurant not found</h1>
                <p className="text-muted-foreground">Could not find data for restaurant ID: {restaurantId}</p>
            </div>
        </div>
    );
  }

  return (
    <div className="p-4 md:p-6 bg-white md:bg-transparent">
      <MenuDashboard restaurantData={restaurantData} />
    </div>
  );
}
