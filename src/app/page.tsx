
export const dynamic = 'force-dynamic';

import { MenuDashboard } from '@/components/menu/MenuDashboard';
import { getRestaurantData } from '@/lib/data';

export default async function MenuManagementPage({ searchParams }: { searchParams: { restaurant_id?: string } }) {
  const restaurantId = searchParams.restaurant_id ? parseInt(searchParams.restaurant_id) : 99999;
  
  // For the menu dashboard, we need the menu items AND the choice groups for the item editor.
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

  const plainRestaurantData = JSON.parse(JSON.stringify(restaurantData));

  return (
    <div className="p-4 wide:p-6 bg-white wide:bg-transparent">
      <MenuDashboard restaurantData={plainRestaurantData} />
    </div>
  );
}
