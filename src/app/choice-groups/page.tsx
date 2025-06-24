
export const dynamic = 'force-dynamic';

import { ChoiceGroupsDashboard } from '@/components/choice-groups/ChoiceGroupsDashboard';
import { getRestaurantData } from '@/lib/data';

export default async function ChoiceGroupsPage({ searchParams }: { searchParams: { restaurant_id?: string } }) {
  const restaurantId = searchParams.restaurant_id ? parseInt(searchParams.restaurant_id) : 99999;
  // Choice groups dashboard only needs choice groups.
  const restaurantData = await getRestaurantData(restaurantId, { includeChoiceGroups: true });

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
      <ChoiceGroupsDashboard restaurantData={plainRestaurantData} />
    </div>
  );
}
