import clientPromise from './mongodb';
import type { Restaurant, MenuCategory, MenuItem } from './types';

// Helper to connect to the DB and get the collection
async function getRestaurantsCollection() {
    const client = await clientPromise;
    const db = client.db("Deegwa");
    return db.collection<Restaurant>('restaurants');
}

// Fetches a list of all restaurants for the dropdown
export async function getRestaurants(): Promise<Pick<Restaurant, 'id' | 'restaurant_name'>[]> {
  try {
    const restaurantsCollection = await getRestaurantsCollection();
    const restaurants = await restaurantsCollection.find({}, {
      projection: { id: 1, restaurant_name: 1, _id: 0 }
    }).sort({ restaurant_name: 1 }).toArray();
    
    // Ensure the result matches the expected type
    return restaurants.map(r => ({ id: r.id, restaurant_name: r.restaurant_name }));
  } catch (error) {
    console.error('Failed to fetch restaurants:', error);
    return [];
  }
}

// Fetches all data for a single restaurant by its numeric ID
export async function getRestaurantData(restaurantId: number): Promise<Restaurant | null> {
  try {
    const restaurantsCollection = await getRestaurantsCollection();
    const restaurant = await restaurantsCollection.findOne({ id: restaurantId });

    if (!restaurant) {
      return null;
    }

    // Transform nested product data into flat MenuItem structure for easier use in components
    const transformedMenuCategories = restaurant.menu.menu_categories.map(category => ({
      ...category,
      products: category.products.map(product => ({
        id: product.id,
        name: product.name,
        description: product.description,
        price: product.product_variations?.[0]?.price ?? 0,
        category: category.name,
        // Assuming file_path needs a base URL
        imageUrl: product.file_path ? `https://images.deliveryhero.io/image/fd-th/${product.file_path}` : 'https://placehold.co/100x100.png',
        restaurantId: restaurant.id,
        categoryId: category.id,
      }))
    }));

    return {
      ...restaurant,
      menu: {
        menu_categories: transformedMenuCategories
      }
    };
  } catch (error) {
    console.error(`Failed to fetch data for restaurant ${restaurantId}:`, error);
    return null;
  }
}
