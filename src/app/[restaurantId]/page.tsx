
import { getRestaurantData } from '@/lib/data';
import { PublicMenu } from '@/components/public/PublicMenu';
import type { Metadata } from 'next';
import type { Restaurant } from '@/lib/types';

export async function generateMetadata({ params }: { params: { restaurantId: string } }): Promise<Metadata> {
  const restaurantId = parseInt(params.restaurantId);
  const restaurant = await getRestaurantData(restaurantId);
  if (!restaurant) {
    return { title: 'Menu Not Found' };
  }
  return {
    title: `${restaurant.restaurant_name} - Menu`,
    description: `Browse the menu for ${restaurant.restaurant_name}`,
  };
}


export default async function PublicMenuPage({ params }: { params: { restaurantId: string } }) {
  const restaurantId = parseInt(params.restaurantId);
  if (isNaN(restaurantId)) {
    return (
        <div className="flex items-center justify-center h-screen">
            <div className="text-center">
                <h1 className="text-2xl font-bold">Invalid Restaurant ID</h1>
                <p className="text-muted-foreground">The provided ID is not a valid number.</p>
            </div>
        </div>
    );
  }

  const restaurant = await getRestaurantData(restaurantId, { includeMenu: true, includeChoiceGroups: true });

  if (!restaurant) {
     return (
        <div className="flex items-center justify-center h-screen">
            <div className="text-center">
                <h1 className="text-2xl font-bold">Restaurant Not Found</h1>
                <p className="text-muted-foreground">Could not find a menu for this restaurant.</p>
            </div>
        </div>
    );
  }

  const isPubliclyVisible = !!restaurant.clientDetails?.isLive && !!restaurant.clientDetails?.isApproved;
  
  if (!isPubliclyVisible) {
      return (
        <div className="flex items-center justify-center h-screen bg-gray-50">
            <div className="text-center p-8">
                <h1 className="text-2xl font-bold text-gray-800">Menu Not Available</h1>
                <p className="text-muted-foreground mt-2">This restaurant's menu is not currently public.</p>
            </div>
        </div>
    );
  }


  return (
    <PublicMenu restaurant={JSON.parse(JSON.stringify(restaurant))} />
  );
}
