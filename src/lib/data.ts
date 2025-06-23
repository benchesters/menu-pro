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
    const restaurants = await restaurantsCollection.find({ id: 99999 }, {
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
    console.log("Fetching restaurant data for ID:", restaurantId, "Type:", typeof restaurantId);
    const restaurantsCollection = await getRestaurantsCollection();
    
    const restaurant = await restaurantsCollection.findOne({ id: restaurantId });
    console.log("Query result:", JSON.stringify(restaurant, null, 2));

    if (!restaurant) {
      console.log("Restaurant not found in DB for ID:", restaurantId);
      return null;
    }

    // The raw data from the DB has menu categories under the 'foods' key.
    const menuCategoriesSource: any[] = restaurant.menu?.foods || [];

    // We transform the raw product data into the flat MenuItem structure our components expect.
    const transformedMenuCategories = menuCategoriesSource.map((category: any) => {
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
    });

    // We return a Restaurant object where the menu data is under the `menu_categories` key,
    // as this is what the rest of our application components expect.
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
