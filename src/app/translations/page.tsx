
import { TranslationsDashboard } from '@/components/translations/TranslationsDashboard';
import { translations } from '@/lib/i18n';
import { getRestaurantData } from '@/lib/data';

export default async function TranslationsPage({ searchParams }: { searchParams: { restaurant_id?: string } }) {
  // Directly import translations. They will be up-to-date on each request due to dynamic rendering.
  const plainTranslations = JSON.parse(JSON.stringify(translations));

  const restaurantId = searchParams.restaurant_id ? parseInt(searchParams.restaurant_id) : 99999;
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

  const plainRestaurantData = JSON.parse(JSON.stringify(restaurantData));

  return (
    <div className="p-4 wide:p-6 bg-white wide:bg-transparent">
      <TranslationsDashboard 
        initialTranslations={plainTranslations} 
        restaurantData={plainRestaurantData}
      />
    </div>
  );
}
