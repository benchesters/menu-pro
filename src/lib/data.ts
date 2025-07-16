/**
 * @file This file serves as the primary data access layer for the application.
 * It is responsible for all direct communication with the MongoDB database.
 * Functions in this file fetch raw data from the database and, crucially,
 * transform it into the structured types that the rest of the application (UI components, etc.) expects.
 *
 * The most important function here is `getRestaurantData`, which is the source of all
 * restaurant-specific information displayed in the UI.
 */

import { unstable_noStore as noStore } from 'next/cache';
import clientPromise from './mongodb';
import type { Restaurant, MenuCategory, MenuItem, Product, ProductVariation, ToppingGroup, MenuSection } from './types';

async function getRestaurantsCollection() {
    const client = await clientPromise;
    const db = client.db("Deegwa");
    return db.collection('restaurants');
}

export async function getRestaurantList(): Promise<Pick<Restaurant, 'id' | 'restaurant_name' | 'menuImportUrl' | 'choiceGroupImportUrl' | 'clientDetails'>[]> {
  noStore();
  try {
    const restaurantsCollection = await getRestaurantsCollection();
    const restaurants = await restaurantsCollection.find({ 
      clientDetails: { $exists: true, $ne: null },
      "clientDetails.deletedAt": { $exists: false }
    }, {
      projection: { 
          id: 1, 
          restaurant_name: 1, 
          menuImportUrl: 1, 
          choiceGroupImportUrl: 1, 
          clientDetails: 1, 
          _id: 0 
        }
    }).toArray();

    restaurants.sort((a, b) => (a.restaurant_name || '').localeCompare(b.restaurant_name || ''));

    return JSON.parse(JSON.stringify(restaurants));
  } catch (error) {
    console.error('Failed to fetch restaurants:', error);
    return [];
  }
}

interface RestaurantDataOptions {
    includeDeleted?: boolean;
    includeMenu?: boolean;
    includeChoiceGroups?: boolean;
}

/**
 * Fetches and transforms all data for a single restaurant from the database.
 * This is the central function for retrieving menu, choice groups, and restaurant details.
 *
 * @param {number} restaurantId - The ID of the restaurant to fetch.
 * @param {RestaurantDataOptions} options - Options to control what data to include (e.g., deleted items).
 * @returns {Promise<Restaurant | null>} A promise that resolves to the fully structured Restaurant object, or null if not found.
 */
export async function getRestaurantData(restaurantId: number, options: RestaurantDataOptions = {}): Promise<Restaurant | null> {
  noStore();
  try {
    const restaurantsCollection = await getRestaurantsCollection();
    
    // Define which fields to retrieve from MongoDB.
    const projection: any = {
        _id: 1, id: 1, restaurant_name: 1, restaurant_name_th: 1,
        schedules: 1, menuImportUrl: 1, choiceGroupImportUrl: 1,
        translationsImportUrl: 1, contact_email: 1, phone_number: 1,
        street_address: 1, street_address_th: 1, city: 1, city_th: 1,
        postal_code: 1, cuisine: 1, cuisine_th: 1, clientDetails: 1,
    };
    if (options.includeMenu || options.includeDeleted) {
        projection["menu.foods"] = 1;
        projection["menu.menu_sections"] = 1;
    }
    if (options.includeChoiceGroups || options.includeDeleted) {
        projection["menu.toppings"] = 1;
    }

    const restaurantDoc = await restaurantsCollection.findOne({ id: restaurantId }, { projection });

    if (!restaurantDoc) {
      console.log("Restaurant not found in DB for ID:", restaurantId);
      return null;
    }
    
    // --- Toppings (Choice Groups) Transformation ---
    // The database stores toppings as an object where keys are group IDs.
    // We transform this into an array of ToppingGroup objects for easier use in the UI.
    let transformedToppings: ToppingGroup[] | undefined = undefined;
    const validChoiceGroupIds = new Set<number>();
    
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
            quantity_minimum: group.quantity_minimum ?? 1,
            quantity_maximum: group.quantity_maximum ?? 1,
            options: (group.options || [])
                .filter(Boolean)
                .filter((opt: any) => opt && opt.id != null)
                .map((opt: any) => ({
                    id: opt.id,
                    product_id: opt.product_id || 0,
                    name: opt.name || 'Unnamed Option',
                    name_th: opt.name_th || '',
                    description: opt.description || '',
                    description_th: opt.description_th || '',
                    price: opt.price || 0,
                })),
            deletedAt: group.deletedAt,
        }));

        // Create a set of valid, non-deleted choice group IDs for filtering.
        if (!options.includeDeleted) {
            transformedToppings.forEach(group => validChoiceGroupIds.add(group.id));
        }
    }

    // --- Menu Items & Categories Transformation ---
    let transformedMenuCategories: MenuCategory[] = [];
    if (options.includeMenu || (options.includeDeleted && restaurantDoc.menu?.foods)) {
        const allFoods: Product[] = restaurantDoc.menu?.foods || [];
        
        const foodsToProcess = options.includeDeleted 
            ? allFoods.filter((food: any) => food && food.deletedAt)
            : allFoods.filter((food: any) => food && !food.deletedAt);

        const sectionsMap = new Map<string, { name: string; name_th: string; visible: boolean; products: MenuItem[] }>();
        const menuSectionsSource = restaurantDoc.menu?.menu_sections || [];

        menuSectionsSource.forEach((s: any) => {
            if (s && s.name) {
                sectionsMap.set(s.name, {
                    name: s.name, name_th: s.name_th || '',
                    visible: s.visible ?? true, products: []
                });
            }
        });

        const processedIds = new Set<string>();
        foodsToProcess.forEach((item: Product) => {
            if (!item || !item.section || item.id == null) return;
            const itemIdStr = String(item.id);
            if (processedIds.has(itemIdStr)) return;
            processedIds.add(itemIdStr);

            const sectionName = item.section;
            if (!sectionsMap.has(sectionName)) {
                 sectionsMap.set(sectionName, { name: sectionName, name_th: item.section_th || '', visible: true, products: [] });
            } else {
                const section = sectionsMap.get(sectionName)!;
                if (!section.name_th && item.section_th) section.name_th = item.section_th;
            }
            
            let variations: ProductVariation[] = (item.variations || []).filter(Boolean).map((v: any) => ({
                id: v.id, name: v.name || 'Regular', price: v.price ?? 0,
                code: v.code || '', remote_code: v.remote_code || '', container_price: v.container_price ?? 0,
                price_before_discount: v.price_before_discount ?? 0, topping_ids: v.topping_ids || [],
                topping_properties: v.topping_properties || [], unit_pricing: v.unit_pricing || null,
                total_price: v.total_price ?? 0, dietary_attributes: v.dietary_attributes || {},
            }));

            if (variations.length === 0) {
                 variations.push({
                    id: Math.floor(Math.random() * 1000000000), name: 'Regular', price: (item as any).price ?? 0,
                    topping_ids: (item as any).topping_ids || [], code: '', remote_code: '', container_price: 0,
                    price_before_discount: 0, topping_properties: [], unit_pricing: null,
                    total_price: 0, dietary_attributes: {},
                });
            }
            
            // --- Topping ID Aggregation and Filtering ---
            // This is crucial. It gathers all topping_ids from the parent item and all its variations,
            // then filters them to ensure they link to an existing, non-deleted choice group.
            const allToppingIdsForProduct = new Set<number>();
            if (Array.isArray((item as any).topping_ids)) {
              (item as any).topping_ids.forEach((id: number) => allToppingIdsForProduct.add(id));
            }
            variations.forEach(v => {
              if (Array.isArray(v.topping_ids)) v.topping_ids.forEach(id => allToppingIdsForProduct.add(id));
            });

            const uniqueToppingIds = Array.from(allToppingIdsForProduct)
                .filter(id => options.includeDeleted || validChoiceGroupIds.has(id));

            const menuItem: MenuItem = {
              id: String(item.id), name: item.food_name || '', name_th: item.food_name_th || '',
              description: item.description || '', description_th: item.description_th || '',
              price: variations[0]?.price ?? 0, variations: variations,
              imageUrl: item.food_image_url || '', restaurantId: restaurantDoc.id,
              sectionId: sectionName, topping_ids: uniqueToppingIds, deletedAt: item.deletedAt,
            };

            sectionsMap.get(sectionName)!.products.push(menuItem);
        });

        transformedMenuCategories = Array.from(sectionsMap.entries()).map(([sectionName, sectionData]) => ({
            id: sectionName,
            ...sectionData
        }));
    }

    const transformedMenuSections: MenuSection[] = (restaurantDoc.menu?.menu_sections || [])
      .filter(Boolean)
      .map((s: any) => ({
        name: s.name, name_th: s.name_th, visible: s.visible ?? true,
        hide_reason: s.hide_reason ? { reason: s.hide_reason.reason, notes: s.hide_reason.notes || '', timestamp: s.hide_reason.timestamp } : undefined,
      }));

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
        cuisineThString = cuisineData; // Corrected typo from cuisineString=cuisineData
    }

    // Assemble the final, clean Restaurant object to be returned to the application.
    return {
      _id: restaurantDoc._id.toString(), id: restaurantDoc.id,
      restaurant_name: restaurantDoc.restaurant_name || 'Unnamed Restaurant',
      restaurant_name_th: restaurantDoc.restaurant_name_th || '',
      schedules: (restaurantDoc.schedules || []).map((s: any) => ({ opening_time: s.opening_time, closing_time: s.closing_time })),
      menu: { menu_categories: transformedMenuCategories, menu_sections: transformedMenuSections, toppings: transformedToppings },
      menuImportUrl: restaurantDoc.menuImportUrl, choiceGroupImportUrl: restaurantDoc.choiceGroupImportUrl, translationsImportUrl: restaurantDoc.translationsImportUrl,
      contact_email: restaurantDoc.contact_email, phone_number: restaurantDoc.phone_number, street_address: restaurantDoc.street_address,
      street_address_th: restaurantDoc.street_address_th, city: restaurantDoc.city, city_th: restaurantDoc.city_th,
      postal_code: restaurantDoc.postal_code, cuisine: cuisineString, cuisine_th: cuisineThString,
      clientDetails: restaurantDoc.clientDetails,
    };
  } catch (error) {
    console.error(`Failed to fetch data for restaurant ${restaurantId}:`, error);
    return null;
  }
}

export async function getOnboardedClients() {
  noStore();
  try {
    const restaurantsCollection = await getRestaurantsCollection();
    const clientRestaurants = await restaurantsCollection.find(
      { 
        clientDetails: { $exists: true, $ne: null },
        "clientDetails.deletedAt": { $exists: false }
      },
      {
        projection: {
          id: 1,
          restaurant_name: 1,
          clientDetails: 1,
          _id: 0,
        },
      }
    ).toArray();
    
    return JSON.parse(JSON.stringify(clientRestaurants));
  } catch (error) {
    console.error('Failed to fetch onboarded clients:', error);
    return [];
  }
}

export async function getRestaurantHeaderData(restaurantId: number) {
  noStore();
  return getRestaurantData(restaurantId, {
    includeMenu: false,
    includeChoiceGroups: false,
  });
}
