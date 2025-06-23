
import { getDeletedData } from '@/lib/data';
import { TrashDashboard } from '@/components/trash/TrashDashboard';

export default async function TrashPage({ searchParams }: { searchParams: { restaurant_id?: string } }) {
  const restaurantId = searchParams.restaurant_id ? parseInt(searchParams.restaurant_id) : 99999;
  const deletedData = await getDeletedData(restaurantId);

  if (!deletedData) {
    return (
        <div className="flex items-center justify-center h-screen">
            <div className="text-center">
                <h1 className="text-2xl font-bold mb-2">Could not load trash</h1>
                <p className="text-muted-foreground">Could not find data for restaurant ID: {restaurantId}</p>
            </div>
        </div>
    );
  }

  return (
    <div className="p-4 md:p-6 bg-white md:bg-transparent">
      <TrashDashboard
        restaurantId={restaurantId}
        deletedDishes={deletedData.deletedDishes}
        deletedChoiceGroups={deletedData.deletedChoiceGroups}
      />
    </div>
  );
}
