
import { TrashDashboard } from '@/components/trash/TrashDashboard';
import { getDeletedData } from '@/lib/data';

export default async function TrashPage({ searchParams }: { searchParams: { restaurant_id?: string } }) {
  const restaurantId = searchParams.restaurant_id ? parseInt(searchParams.restaurant_id) : 99999;
  const deletedData = await getDeletedData(restaurantId);

  const plainDeletedData = deletedData ? JSON.parse(JSON.stringify(deletedData)) : null;

  return (
    <div className="p-4 md:p-6 bg-white md:bg-transparent">
      <TrashDashboard
        restaurantId={restaurantId}
        deletedDishes={plainDeletedData?.deletedDishes || []}
        deletedChoiceGroups={plainDeletedData?.deletedChoiceGroups || []}
        isLoading={false}
      />
    </div>
  );
}
