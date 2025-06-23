import clientPromise from './mongodb';
import type { Restaurant, MenuCategory, MenuItem, Product } from './types';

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
    
    const restaurantDoc = await restaurantsCollection.findOne({ id: restaurantId });

    if (!restaurantDoc) {
      console.log("Restaurant not found in DB for ID:", restaurantId);
      return null;
    }

    const menuCategories = new Map<string, MenuItem[]>();

    if (restaurantDoc.menu && Array.isArray(restaurantDoc.menu.foods)) {
      const allItems: Product[] = restaurantDoc.menu.foods;

      for (const item of allItems) {
        if (!item || !item.section) {
          continue; 
        }

        const sectionName = item.section;
        
        const menuItem: MenuItem = {
          id: String(item.id),
          name: item.name,
          description: item.description || '',
          price: item.product_variations?.[0]?.price ?? 0,
          category: sectionName,
          imageUrl: item.file_path ? `https://images.deliveryhero.io/image/fd-th/${item.file_path}` : 'https://placehold.co/100x100.png',
          restaurantId: restaurantDoc.id,
          categoryId: sectionName,
        };
        
        if (!menuCategories.has(sectionName)) {
          menuCategories.set(sectionName, []);
        }
        menuCategories.get(sectionName)!.push(menuItem);
      }
    }

    const transformedMenuCategories: MenuCategory[] = Array.from(menuCategories.entries()).map(([name, products]) => ({
      id: name,
      name: name,
      products: products,
    }));

    return {
      _id: restaurantDoc._id,
      id: restaurantDoc.id,
      restaurant_name: restaurantDoc.restaurant_name,
      restaurant_name_th: restaurantDoc.restaurant_name_th,
      schedules: restaurantDoc.schedules,
      menu: {
        menu_categories: transformedMenuCategories
      }
    };
  } catch (error) {
    console.error(`Failed to fetch data for restaurant ${restaurantId}:`, error);
    return null;
  }
}
