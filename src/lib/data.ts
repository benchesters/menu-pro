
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

export async function searchRestaurants(query: string, limit: number = 50): Promise<Pick<Restaurant, 'id' | 'restaurant_name' | 'street_address' | 'city'>[]> {
  noStore();
  if (!query || query.trim().length < 2) {
    return [];
  }

  const restaurantsCollection = await getRestaurantsCollection();

  try {
    // Correctly format the query for a text index "AND" search.
    // Each term is wrapped in escaped quotes to ensure all terms must be present.
    const searchTerms = query.split(/\s+/).filter(Boolean).map(term => `"${term}"`).join(' ');

    const mongoQuery = { $text: { $search: searchTerms } };

    const projection = {
      id: 1,
      restaurant_name: 1,
      street_address: 1,
      city: 1,
      _id: 0,
      score: { $meta: "textScore" } // Project the text search score for sorting
    };
    
    const sortOrder = {
        score: { $meta: "textScore" } // Sort by relevance score
    };

    const results = await restaurantsCollection.find(mongoQuery, {
        projection,
        limit
    }).sort(sortOrder).toArray();
    
    return results.map((r: any) => ({
      id: r.id,
      restaurant_name: r.restaurant_name || 'Unnamed Restaurant',
      street_address: r.street_address || 'No address provided',
      city: r.city || 'No city provided'
    }));

  } catch (err: any) {
    console.error('Restaurant search failed:', err.message);
    // As a fallback for environments where the text index might not be set up,
    // we can use a slower but more reliable regex search.
    try {
        console.warn('Text search failed, falling back to regex search. Ensure a text index exists for optimal performance.');
        const words = query.split(/\s+/).filter(Boolean);
        const andClauses = words.map(word => {
          const escapedWord = word.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
          const regex = new RegExp(escapedWord, 'i');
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
        const projection = { id: 1, restaurant_name: 1, street_address: 1, city: 1, _id: 0 };
        const results = await restaurantsCollection.find(regexQuery, { projection, limit }).toArray();
        
        return results.map((r: any) => ({
            id: r.id,
            restaurant_name: r.restaurant_name || 'Unnamed Restaurant',
            street_address: r.street_address || 'No address provided',
            city: r.city || 'No city provided'
        }));
    } catch (fallbackErr: any) {
        console.error('Fallback regex search also failed:', fallbackErr.message);
        return [];
    }
  }
}


export async function getRestaurantHeaderData(id: number): Promise<Pick<Restaurant, 'id' | 'restaurant_name' | 'street_address' | 'city'> | null> {
    noStore();
    try {
        const restaurantsCollection = await getRestaurantsCollection();
        const restaurant = await restaurantsCollection.findOne({ id: id }, {
            projection: { id: 1, restaurant_name: 1, street_address: 1, city: 1, _id: 0 }
        });
        if (!restaurant) return null;
        return {
            id: restaurant.id,
            restaurant_name: restaurant.restaurant_name || 'Unnamed Restaurant',
            street_address: restaurant.street_address || 'No address',
            city: restaurant.city || 'No city'
        };
    } catch (error) {
        console.error(`Failed to fetch header data for restaurant id ${id}:`, error);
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
        cuisineThString = cuisineData;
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
