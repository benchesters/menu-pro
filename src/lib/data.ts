
import clientPromise from './mongodb';
import type { Restaurant, MenuCategory, MenuItem, Product, ProductVariation, ToppingGroup, MenuSection } from './types';

async function getRestaurantsCollection() {
    const client = await clientPromise;
    const db = client.db("Deegwa");
    return db.collection('restaurants');
}

export async function getRestaurants(): Promise<Pick<Restaurant, 'id' | 'restaurant_name'>[]> {
  try {
    const restaurantsCollection = await getRestaurantsCollection();
    // Only fetch the two specified restaurants to prevent a slow query on a large database.
    const restaurants = await restaurantsCollection.find({ id: { $in: [99999, 398123] } }, {
      projection: { id: 1, restaurant_name: 1, _id: 0 }
    }).sort({ restaurant_name: 1 }).toArray();

    return restaurants.map(r => ({ id: r.id, restaurant_name: r.restaurant_name || 'Unnamed Restaurant' }));
  } catch (error) {
    console.error('Failed to fetch restaurants:', error);
    return [];
  }
}

interface RestaurantDataOptions {
    includeDeleted?: boolean;
}

async function getRestaurantDataInternal(restaurantId: number, options: RestaurantDataOptions = {}): Promise<Restaurant | null> {
  try {
    const restaurantsCollection = await getRestaurantsCollection();
    
    const restaurantDoc = await restaurantsCollection.findOne({ id: restaurantId }, {
        projection: {
            _id: 1,
            id: 1,
            restaurant_name: 1,
            restaurant_name_th: 1,
            schedules: 1,
            "menu.foods": 1,
            "menu.toppings": 1,
            "menu.menu_sections": 1,
        }
    });

    if (!restaurantDoc) {
      console.log("Restaurant not found in DB for ID:", restaurantId);
      return null;
    }
    
    // Process Menu Items
    const menuCategories = new Map<string, MenuItem[]>();
    const sectionThMap = new Map<string, string>();
    const allFoods: Product[] = restaurantDoc.menu?.foods || [];
    
    const foods = options.includeDeleted 
        ? allFoods.filter((food: any) => food && food.deletedAt)
        : allFoods.filter((food: any) => food && !food.deletedAt);

    for (const item of foods) {
        if (!item || !item.section || item.id == null) {
          continue; 
        }

        const sectionName = item.section;
        const sectionNameTh = item.section_th || sectionName;
        
        const variations: ProductVariation[] = (item.variations || [])
            .filter(Boolean)
            .map((v: any) => ({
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
        }));

        const allToppingIds = variations.flatMap(v => v.topping_ids || []);
        const uniqueToppingIds = [...new Set(allToppingIds)];

        const menuItem: MenuItem = {
          id: String(item.id),
          name: item.food_name || '',
          name_th: item.food_name_th || '',
          description: item.description || '',
          description_th: item.description_th || '',
          price: variations[0]?.price ?? 0,
          variations: variations,
          category: sectionName,
          imageUrl: item.food_image_url ? item.food_image_url.replace('%s', '100') : 'https://placehold.co/100x100.png',
          restaurantId: restaurantDoc.id,
          categoryId: sectionName,
          topping_ids: uniqueToppingIds,
          deletedAt: item.deletedAt ? new Date(item.deletedAt).toISOString() : undefined,
        };
        
        if (!menuCategories.has(sectionName)) {
          menuCategories.set(sectionName, []);
          sectionThMap.set(sectionName, sectionNameTh);
        }
        menuCategories.get(sectionName)!.push(menuItem);
    }

    const originalFoods = (restaurantDoc.menu?.foods || []).filter((f:any) => f && f.section);
    const sectionsInOrder = [...new Map(originalFoods.map((f: any) => [f.section, f])).keys()];
    const visibilityMap = new Map(
      (restaurantDoc.menu?.menu_sections || [])
        ?.filter(Boolean)
        .map((s: any) => [s.name, s.visible]) || []
    );

    const transformedMenuCategories: MenuCategory[] = sectionsInOrder
      .map(sectionName => {
          const products = menuCategories.get(sectionName) || [];
          return {
              id: sectionName,
              name: sectionName,
              name_th: sectionThMap.get(sectionName) || sectionName,
              products: products,
              visible: visibilityMap.get(sectionName) ?? true,
          };
      })
      .filter(category => category.products.length > 0 || options.includeDeleted);

    // Process Toppings / Choice Groups
    const rawToppings = restaurantDoc.menu?.toppings || {};
    const allToppings = Object.values(rawToppings);
    
    const validToppings = allToppings.filter((group): group is object => group && typeof group === 'object' && group.id != null);
    
    const toppingsToProcess = options.includeDeleted
        ? validToppings.filter((group: any) => group.deletedAt)
        : validToppings.filter((group: any) => !group.deletedAt);

    const transformedToppings: ToppingGroup[] = toppingsToProcess
      .map((group: any) => ({
        id: group.id,
        name: group.name || '',
        name_th: group.name_th || '',
        description: group.description || '',
        description_th: group.description_th || '',
        quantity_minimum: group.quantity_minimum || 0,
        quantity_maximum: group.quantity_maximum ?? 1,
        options: (group.options || [])
            .filter(Boolean)
            .filter((opt: any) => opt.id != null)
            .map((opt: any) => ({
                id: opt.id,
                product_id: opt.product_id || 0,
                name: opt.name || '',
                name_th: opt.name_th || '',
                description: opt.description || '',
                description_th: opt.description_th || '',
                price: opt.price || 0,
            })),
        deletedAt: group.deletedAt ? new Date(group.deletedAt).toISOString() : undefined,
    }));

    const transformedMenuSections: MenuSection[] = (restaurantDoc.menu?.menu_sections || [])
      .filter(Boolean)
      .map((s: any) => ({
        ...s,
        hide_reason: s.hide_reason
          ? {
              ...s.hide_reason,
              timestamp: s.hide_reason.timestamp ? new Date(s.hide_reason.timestamp).toISOString() : '',
            }
          : undefined,
      }));

    return {
      _id: restaurantDoc._id.toString(),
      id: restaurantDoc.id,
      restaurant_name: restaurantDoc.restaurant_name || 'Unnamed Restaurant',
      restaurant_name_th: restaurantDoc.restaurant_name_th || '',
      schedules: restaurantDoc.schedules || [],
      menu: {
        menu_categories: transformedMenuCategories,
        menu_sections: transformedMenuSections,
        toppings: transformedToppings,
      }
    };
  } catch (error) {
    console.error(`Failed to fetch data for restaurant ${restaurantId}:`, error);
    return null;
  }
}

export async function getRestaurantData(restaurantId: number): Promise<Restaurant | null> {
    return getRestaurantDataInternal(restaurantId, { includeDeleted: false });
}

export async function getDeletedData(restaurantId: number): Promise<{deletedDishes: MenuItem[], deletedChoiceGroups: ToppingGroup[]} | null> {
    const data = await getRestaurantDataInternal(restaurantId, { includeDeleted: true });
    if (!data) return null;
    
    const deletedDishes = data.menu.menu_categories.flatMap(cat => cat.products);
    const deletedChoiceGroups = data.menu.toppings || [];
    
    return { deletedDishes, deletedChoiceGroups };
}
