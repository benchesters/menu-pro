import clientPromise from './mongodb';
import type { Restaurant, MenuCategory, MenuItem, Product, ProductVariation } from './types';

async function getRestaurantsCollection() {
    const client = await clientPromise;
    const db = client.db("Deegwa");
    return db.collection('restaurants');
}

export async function getRestaurants(): Promise<Pick<Restaurant, 'id' | 'restaurant_name'>[]> {
  try {
    const restaurantsCollection = await getRestaurantsCollection();
    // Only fetch the two specified restaurants
    const restaurants = await restaurantsCollection.find({ id: { $in: [99999, 398123] } }, {
      projection: { id: 1, restaurant_name: 1, _id: 0 }
    }).sort({ restaurant_name: 1 }).toArray();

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
    const sectionThMap = new Map<string, string>();

    const foods: Product[] = restaurantDoc.menu?.foods || [];

    for (const item of foods) {
        if (!item || !item.section) {
          continue; 
        }

        const sectionName = item.section;
        const sectionNameTh = item.section_th || sectionName;
        
        const variations: ProductVariation[] = item.variations?.map((v: any) => ({
            id: v.id,
            name: v.name || '',
            price: v.price ?? 0,
            code: v.code || '',
            remote_code: v.remote_code || '',
            container_price: v.container_price ?? 0,
            price_before_discount: v.price_before_discount ?? 0,
            topping_ids: v.topping_ids || [],
            topping_properties: v.topping_properties || [],
            unit_pricing: v.unit_pricing || null,
            total_price: v.total_price ?? 0,
            dietary_attributes: v.dietary_attributes || {},
        })) || [];

        const menuItem: MenuItem = {
          id: String(item.id),
          name: item.food_name,
          name_th: item.food_name_th || '',
          description: item.description || '',
          description_th: item.description_th || '',
          price: variations[0]?.price ?? 0,
          variations: variations,
          category: sectionName,
          imageUrl: item.food_image_url ? item.food_image_url.replace('%s', '100') : 'https://placehold.co/100x100.png',
          restaurantId: restaurantDoc.id,
          categoryId: sectionName,
        };
        
        if (!menuCategories.has(sectionName)) {
          menuCategories.set(sectionName, []);
          sectionThMap.set(sectionName, sectionNameTh);
        }
        menuCategories.get(sectionName)!.push(menuItem);
    }

    const originalFoods = restaurantDoc.menu?.foods || [];
    const sectionsInOrder = [...new Map(originalFoods.map((f: any) => [f.section, f])).keys()];

    const visibilityMap = new Map(restaurantDoc.menu.menu_sections?.map((s: any) => [s.name, s.visible]) || []);

    const transformedMenuCategories: MenuCategory[] = sectionsInOrder
      .map(sectionName => {
          const products = menuCategories.get(sectionName) || [];
          return {
              id: sectionName,
              name: sectionName,
              name_th: sectionThMap.get(sectionName) || sectionName,
              products: products,
              visible: visibilityMap.get(sectionName) ?? true, // Default to visible
          };
      })
      .filter(category => category.products.length > 0);


    return {
      _id: restaurantDoc._id,
      id: restaurantDoc.id,
      restaurant_name: restaurantDoc.restaurant_name,
      restaurant_name_th: restaurantDoc.restaurant_name_th,
      schedules: restaurantDoc.schedules,
      menu: {
        menu_categories: transformedMenuCategories,
        menu_sections: restaurantDoc.menu.menu_sections,
      }
    };
  } catch (error) {
    console.error(`Failed to fetch data for restaurant ${restaurantId}:`, error);
    return null;
  }
}
