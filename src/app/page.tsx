
import { MenuDashboard } from '@/components/menu/MenuDashboard';
import { ChoiceGroupsDashboard } from '@/components/choice-groups/ChoiceGroupsDashboard';
import { TrashDashboard } from '@/components/trash/TrashDashboard';
import { getRestaurantData, getDeletedData } from '@/lib/data';
import { MasterDashboard } from '@/components/layout/MasterDashboard';

export default async function ManagementPage({ 
  searchParams 
}: { 
  searchParams: Promise<{ [key: string]: string | string[] | undefined }> 
}) {
  const params = await searchParams;
  const restaurantId = params.restaurant_id ? parseInt(params.restaurant_id as string) : 99999;
  const view = (params.view as string) || 'menu';

  // Fetch all data needed for any view upfront.
  const restaurantData = await getRestaurantData(restaurantId, { includeMenu: true, includeChoiceGroups: true });
  const deletedData = await getDeletedData(restaurantId);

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
  const plainDeletedData = deletedData ? JSON.parse(JSON.stringify(deletedData)) : { deletedDishes: [], deletedChoiceGroups: [] };


  return (
    <div className="p-4 wide:p-6 bg-white wide:bg-transparent">
      <MasterDashboard
        initialView={view}
        restaurantData={plainRestaurantData}
        deletedData={plainDeletedData}
      />
    </div>
  );
}
