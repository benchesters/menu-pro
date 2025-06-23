import clientPromise from './mongodb';
import type { Restaurant, MenuCategory, MenuItem } from './types';

async function getRestaurantsCollection() {
    const client = await clientPromise;
    const db = client.db("Deegwa");
    return db.collection('restaurants');
}

export async function getRestaurants(): Promise<Pick<Restaurant, 'id' | 'restaurant_name'>[]> {
  try {
    const restaurantsCollection = await getRestaurantsCollection();
    const restaurants = await restaurantsCollection.find({}, {
      projection: { id: 1, restaurant_name: 1, _id: 0 }
    }).sort({ restaurant_name: 1 }).limit(10).toArray();

    return restaurants.map(r => ({ id: r.id, restaurant_name: r.restaurant_name }));
  } catch (error) {
    console.error('Failed to fetch restaurants:', error);
    return [];
  }
}

export async function getRestaurantData(restaurantId: number): Promise<Restaurant | null> {
  try {
    const restaurantsCollection = await getRestaurantsCollection();
    
    const restaurant = await restaurantsCollection.findOne({ id: restaurantId });

    if (!restaurant) {
      console.log("Restaurant not found in DB for ID:", restaurantId);
      return null;
    }

    const menuCategories = new Map<string, MenuItem[]>();

    if (restaurant.menu && Array.isArray(restaurant.menu.foods)) {
      const allItems: any[] = restaurant.menu.foods;

      for (const item of allItems) {
        if (!item || !item.section) {
          continue; // Skip items without a section
        }

        const sectionName = item.section;
        
        const menuItem: MenuItem = {
          id: String(item.id),
          name: item.name,
          description: item.description || '',
          price: item.product_variations?.[0]?.price ?? 0,
          category: sectionName,
          imageUrl: item.file_path ? `https://images.deliveryhero.io/image/fd-th/${item.file_path}` : 'https://placehold.co/100x100.png',
          restaurantId: restaurant.id,
          categoryId: sectionName, // Using section name as category ID
        };
        
        if (!menuCategories.has(sectionName)) {
          menuCategories.set(sectionName, []);
        }
        menuCategories.get(sectionName)!.push(menuItem);
      }
    }

    const transformedMenuCategories: MenuCategory[] = Array.from(menuCategories.entries()).map(([name, products]) => ({
      id: name, // Using section name as ID
      name: name,
      products: products,
    }));

    return {
      ...(restaurant as unknown as Restaurant),
      menu: {
        menu_categories: transformedMenuCategories
      }
    };
  } catch (error) {
    console.error(`Failed to fetch data for restaurant ${restaurantId}:`, error);
    return null;
  }
}