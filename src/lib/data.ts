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
    
    const restaurant = await restaurantsCollection.findOne({ id: restaurantId });

    if (!restaurant) {
      console.log("Restaurant not found in DB for ID:", restaurantId);
      return null;
    }

    if (!restaurant.menu || !Array.isArray(restaurant.menu.foods) || restaurant.menu.foods.length === 0) {
        console.log(`Restaurant ${restaurantId} has no menu or menu.foods is empty/invalid.`);
        return {
            ...(restaurant as unknown as Restaurant),
            menu: {
                menu_categories: []
            }
        };
    }
    
    const menuCategoriesSource: any[] = restaurant.menu.foods;

    const transformedMenuCategories = menuCategoriesSource.map((category: any) => {
      if (!category || !category.name) return null; // Skip invalid categories
      const products: any[] = category.products || [];
      return {
        ...category,
        products: products.map((product: any) => ({
          id: product.id,
          name: product.name,
          description: product.description,
          price: product.product_variations?.[0]?.price ?? 0,
          category: category.name,
          imageUrl: product.file_path ? `https://images.deliveryhero.io/image/fd-th/${product.file_path}` : 'https://placehold.co/100x100.png',
          restaurantId: restaurant.id,
          categoryId: category.id,
        })),
      };
    }).filter(Boolean); // Filter out any null categories

    return {
      ...(restaurant as unknown as Restaurant),
      menu: {
        menu_categories: transformedMenuCategories as MenuCategory[]
      }
    };
  } catch (error) {
    console.error(`Failed to fetch data for restaurant ${restaurantId}:`, error);
    return null;
  }
}
