
import { getRestaurantData } from '@/lib/data';
import { ChoiceGroupsDashboard } from '@/components/choice-groups/ChoiceGroupsDashboard';
import { redirect } from 'next/navigation';

export default async function ChoiceGroupsPage({ searchParams }: { searchParams: { restaurant_id?: string } }) {
  const restaurantId = searchParams.restaurant_id ? parseInt(searchParams.restaurant_id) : 99999;
  const restaurantData = await getRestaurantData(restaurantId);

  if (!restaurantData) {
    const newSearchParams = new URLSearchParams();
    if (searchParams.restaurant_id) {
      newSearchParams.set('restaurant_id', searchParams.restaurant_id);
    }
    return redirect(`/?${newSearchParams.toString()}`);
  }
  
  return (
    <div className="p-4 md:p-6 bg-white md:bg-transparent">
      <ChoiceGroupsDashboard restaurantData={restaurantData} />
    </div>
  );
}
