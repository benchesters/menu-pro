
import { unstable_noStore as noStore } from 'next/cache';
import clientPromise from './mongodb';
import type { Restaurant, MenuCategory, MenuItem, Product, ProductVariation, ToppingGroup, MenuSection } from './types';

async function getRestaurantsCollection() {
    const client = await clientPromise;
    const db = client.db("Deegwa");
    return db.collection('restaurants');
}

export async function getRestaurants(): Promise<Pick<Restaurant, 'id' | 'restaurant_name'>[]> {
  noStore();
  try {
    const restaurantsCollection = await getRestaurantsCollection();
    // Only fetch the two specified restaurants to prevent a slow query on a large database.
    const restaurants = await restaurantsCollection.find({ id: { $in: [99999, 398123] } }, {
      projection: { id: 1, restaurant_name: 1, _id: 0 }
    }).toArray();

    // Sort in the application to reduce database load.
    restaurants.sort((a, b) => (a.restaurant_name || '').localeCompare(b.restaurant_name || ''));

    return restaurants.map(r => ({ id: r.id, restaurant_name: r.restaurant_name || 'Unnamed Restaurant' }));
  } catch (error) {
    console.error('Failed to fetch restaurants:', error);
    return [];
  }
}

/**
 * Performs a professional-grade, multi-field text search for restaurants.
 * 
 * --- IMPORTANT DATABASE REQUIREMENT ---
 * For this search to function correctly, a text index MUST be created on the `restaurants` collection.
 * This is a one-time setup. Run the following command in your MongoDB shell:
 * 
 * db.restaurants.createIndex(
 *   {
 *     restaurant_name: "text",
 *     restaurant_name_th: "text",
 *     city: "text",
 *     street_address: "text",
 *     cuisine: "text",
 *     cuisine_th: "text"
 *   },
 *   {
 *     name: "RestaurantTextIndex"
 *   }
 * )
 * 
 * This creates a single compound text index that enables efficient, relevance-ranked searching across all specified fields.
 */
export async function searchRestaurants(query: string): Promise<Pick<Restaurant, 'id' | 'restaurant_name'>[]> {
  noStore();
  if (!query || query.trim().length < 2) {
    return [];
  }
  try {
    const restaurantsCollection = await getRestaurantsCollection();

    // This performs a text search using the dedicated text index.
    // It's the most efficient way to search across multiple fields for multiple words.
    // The query string `\"word1\" \"word2\"` ensures that all terms must be present in the matched documents.
    const searchTerms = query.split(' ').filter(Boolean).map(term => `"${term}"`).join(' ');

    const finalQuery = { $text: { $search: searchTerms } };

    const restaurants = await restaurantsCollection.find(
      finalQuery,
      {
        projection: {
          id: 1,
          restaurant_name: 1,
          _id: 0,
          score: { $meta: "textScore" }
        }
      }
    )
    .sort({ score: { $meta: "textScore" } })
    .limit(50)
    .toArray();

    return restaurants.map(r => ({ id: r.id, restaurant_name: r.restaurant_name || 'Unnamed Restaurant' }));
  } catch (error) {
    console.error('Failed to search restaurants:', error);
    if ((error as Error).message.includes('text index required')) {
      console.error('---');
      console.error('TEXT INDEX MISSING: The search failed because the required text index does not exist on the `restaurants` collection. Please see the instructions in the `searchRestaurants` function in `src/lib/data.ts`.');
      console.error('---');
      return [];
    }
    // Fallback to a slower, more robust regex search if text search fails for other reasons.
    console.warn("Text search failed, falling back to slower regex search. Error:", error);
    try {
      const restaurantsCollection = await getRestaurantsCollection();
      const searchTerms = query.split(' ').filter(Boolean);
      const andClauses = searchTerms.map(term => {
        const regex = new RegExp(term, 'i');
        return {
          $or: [
            { restaurant_name: regex },
            { restaurant_name_th: regex },
            { city: regex },
            { street_address: regex },
            { cuisine: regex },
            { cuisine_th: regex },
          ]
        };
      });
      const regexQuery = { $and: andClauses };
      const restaurants = await restaurantsCollection.find(regexQuery, {
        projection: { id: 1, restaurant_name: 1, _id: 0 }
      }).limit(50).toArray();
      return restaurants.map(r => ({ id: r.id, restaurant_name: r.restaurant_name || 'Unnamed Restaurant' }));
    } catch (regexError) {
      console.error('Fallback regex search also failed:', regexError);
      return [];
    }
  }
}


export async function getRestaurantNameById(id: number): Promise<string | null> {
    noStore();
    try {
        const restaurantsCollection = await getRestaurantsCollection();
        const restaurant = await restaurantsCollection.findOne({ id: id }, {
            projection: { restaurant_name: 1, _id: 0 }
        });
        return restaurant?.restaurant_name || null;
    } catch (error) {
        console.error(`Failed to fetch restaurant name for id ${id}:`, error);
        return null;
    }
}


interface RestaurantDataOptions {
    includeDeleted?: boolean;
    includeMenu?: boolean;
    includeChoiceGroups?: boolean;
}

async function getRestaurantDataInternal(restaurantId: number, options: RestaurantDataOptions = {}): Promise<Restaurant | null> {
  noStore();
  try {
    const restaurantsCollection = await getRestaurantsCollection();
    
    const projection: any = {
        _id: 1,
        id: 1,
        restaurant_name: 1,
        restaurant_name_th: 1,
        schedules: 1,
        menuImportUrl: 1,
        choiceGroupImportUrl: 1,
        translationsImportUrl: 1,
        contact_email: 1,
        phone_number: 1,
        customer_phone: 1, // Fetch this field
        street_address: 1,
        city: 1,
        postal_code: 1,
        cuisine: 1,
        cuisine_th: 1,
    };
    if (options.includeMenu || options.includeDeleted) {
        projection["menu.foods"] = 1;
        projection["menu.menu_sections"] = 1;
    }
    if (options.includeChoiceGroups || options.includeDeleted) {
        projection["menu.toppings"] = 1;
    }

    const restaurantDoc = await restaurantsCollection.findOne({ id: restaurantId }, {
        projection
    });

    if (!restaurantDoc) {
      console.log("Restaurant not found in DB for ID:", restaurantId);
      return null;
    }
    
    let transformedMenuCategories: MenuCategory[] = [];
    if (options.includeMenu || options.includeDeleted) {
        const allFoods: Product[] = restaurantDoc.menu?.foods || [];
        
        const foodsToProcess = options.includeDeleted 
            ? allFoods.filter((food: any) => food && food.deletedAt)
            : allFoods.filter((food: any) => food && !food.deletedAt);

        const foodItemsBySection = new Map<string, MenuItem[]>();
        const processedIds = new Set<string>();

        for (const item of foodsToProcess) {
            if (!item || !item.section || item.id == null) {
              continue; 
            }
            
            const itemIdStr = String(item.id);
            if (processedIds.has(itemIdStr)) {
                continue; // Skip duplicate ID
            }
            processedIds.add(itemIdStr);
            
            const sectionName = item.section;
            
            const variations: ProductVariation[] = (item.variations || [])
                .filter(Boolean)
                .map((v: any) => ({
                    id: v.id,
                    name: v.name || 'Regular',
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
              imageUrl: item.food_image_url || '',
              restaurantId: restaurantDoc.id,
              sectionId: sectionName,
              topping_ids: uniqueToppingIds,
              deletedAt: item.deletedAt,
            };
            
            if (!foodItemsBySection.has(sectionName)) {
              foodItemsBySection.set(sectionName, []);
            }
            foodItemsBySection.get(sectionName)!.push(menuItem);
        }
        
        const definedSectionsMap = new Map(
            (restaurantDoc.menu?.menu_sections || [])
                .filter(Boolean)
                .map((s: any) => [s.name, s])
        );

        const allKnownSectionNames = new Set([
            ...definedSectionsMap.keys(),
            ...foodItemsBySection.keys()
        ]);
        
        const allSections = Array.from(allKnownSectionNames).map((sectionName): MenuCategory => {
            const definedSection = definedSectionsMap.get(sectionName);
            const products = foodItemsBySection.get(sectionName) || [];
            
            return {
                id: sectionName,
                name: sectionName,
                name_th: definedSection?.name_th || sectionName,
                products: products,
                visible: definedSection ? (definedSection.visible ?? true) : true,
            };
        });
        
        transformedMenuCategories = allSections;
    }

    let transformedToppings: ToppingGroup[] = [];
    if (options.includeChoiceGroups || options.includeDeleted) {
        const rawToppings = restaurantDoc.menu?.toppings || {};
        const allToppings = Object.values(rawToppings);
        
        const validToppings = allToppings.filter((group): group is object => group && typeof group === 'object' && 'id' in group && group.id != null);
        
        const toppingsToProcess = options.includeDeleted
            ? validToppings.filter((group: any) => group.deletedAt)
            : validToppings.filter((group: any) => !group.deletedAt);

        transformedToppings = toppingsToProcess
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
                .filter((opt: any) => opt && opt.id != null)
                .map((opt: any) => ({
                    id: opt.id,
                    product_id: opt.product_id || 0,
                    name: opt.name || '',
                    name_th: opt.name_th || '',
                    description: opt.description || '',
                    description_th: opt.description_th || '',
                    price: opt.price || 0,
                })),
            deletedAt: group.deletedAt,
        }));
    }

    const transformedMenuSections: MenuSection[] = (restaurantDoc.menu?.menu_sections || [])
      .filter(Boolean)
      .map((s: any) => ({
        name: s.name,
        visible: s.visible ?? true,
        hide_reason: s.hide_reason
          ? {
              reason: s.hide_reason.reason,
              notes: s.hide_reason.notes || '',
              timestamp: s.hide_reason.timestamp,
            }
          : undefined,
      }));

    // Handle cuisine data transformation
    const cuisineData = restaurantDoc.cuisine;
    let cuisineString = '';
    if (Array.isArray(cuisineData)) {
        cuisineString = cuisineData.map(c => (typeof c === 'object' && c !== null && (c as any).name) ? (c as any).name : String(c)).join(', ');
    } else if (typeof cuisineData === 'string') {
        cuisineString = cuisineData;
    }

    const cuisineThData = restaurantDoc.cuisine_th;
    let cuisineThString = '';
    if (Array.isArray(cuisineThData)) {
        cuisineThString = cuisineThData.map(c => (typeof c === 'object' && c !== null && (c as any).name) ? (c as any).name : String(c)).join(', ');
    } else if (typeof cuisineThData === 'string') {
        cuisineThString = cuisineThData;
    }

    return {
      _id: restaurantDoc._id.toString(),
      id: restaurantDoc.id,
      restaurant_name: restaurantDoc.restaurant_name || 'Unnamed Restaurant',
      restaurant_name_th: restaurantDoc.restaurant_name_th || '',
      schedules: (restaurantDoc.schedules || []).map((s: any) => ({ 
        opening_time: s.opening_time, 
        closing_time: s.closing_time 
      })),
      menu: {
        menu_categories: transformedMenuCategories,
        menu_sections: transformedMenuSections,
        toppings: transformedToppings,
      },
      menuImportUrl: restaurantDoc.menuImportUrl,
      choiceGroupImportUrl: restaurantDoc.choiceGroupImportUrl,
      translationsImportUrl: restaurantDoc.translationsImportUrl,
      contact_email: restaurantDoc.contact_email,
      phone_number: restaurantDoc.phone_number || restaurantDoc.customer_phone, // Use customer_phone as fallback
      street_address: restaurantDoc.street_address,
      city: restaurantDoc.city,
      postal_code: restaurantDoc.postal_code,
      cuisine: cuisineString, // Use transformed string
      cuisine_th: cuisineThString,
    };
  } catch (error) {
    console.error(`Failed to fetch data for restaurant ${restaurantId}:`, error);
    return null;
  }
}

export async function getRestaurantData(restaurantId: number, options?: RestaurantDataOptions): Promise<Restaurant | null> {
    return getRestaurantDataInternal(restaurantId, options);
}

export async function getRestaurantChoiceGroups(restaurantId: number): Promise<Restaurant | null> {
    return getRestaurantDataInternal(restaurantId, { includeChoiceGroups: true });
}

export async function getDeletedData(restaurantId: number): Promise<{deletedDishes: MenuItem[], deletedChoiceGroups: ToppingGroup[]} | null> {
    const data = await getRestaurantDataInternal(restaurantId, { includeDeleted: true, includeChoiceGroups: true, includeMenu: true });
    if (!data) return null;
    
    const deletedDishes = data.menu.menu_categories.flatMap(cat => cat.products);
    const deletedChoiceGroups = data.menu.toppings || [];
    
    return { deletedDishes, deletedChoiceGroups };
}
