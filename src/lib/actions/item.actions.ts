
'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import clientPromise from '../mongodb';
import { ObjectId } from 'mongodb';
import fs from 'fs/promises';
import path from 'path';
import { translateText } from '@/ai/flows/translate-text-flow';
import { unstable_noStore as noStore } from 'next/cache';

// --- IMAGE HANDLING HELPERS ---

async function findAndDeleteExistingImage(imageDir: string, itemId: string) {
  try {
    const files = await fs.readdir(imageDir);
    const existingFiles = files.filter((f) => f.startsWith(`${itemId}.`));
    for (const file of existingFiles) {
      await fs.unlink(path.join(imageDir, file));
    }
  } catch (error: any) {
    if (error.code !== 'ENOENT') {
      console.warn(`Could not check/delete existing images for item ${itemId}:`, error);
    }
  }
}

async function saveImageFromDataUri(
  restaurantId: number,
  itemId: string,
  dataUri: string
): Promise<string | null> {
  if (!dataUri.startsWith('data:image')) return null;

  const imageDir = path.join(
    process.cwd(),
    'public',
    'images',
    String(restaurantId),
    'foods'
  );
  await fs.mkdir(imageDir, { recursive: true });

  const matches = dataUri.match(/^data:(image\/([a-zA-Z]+));base64,(.*)$/);
  if (!matches || matches.length !== 4) {
    console.warn(`Invalid data URI format for item ${itemId}`);
    return null;
  }

  const extension = matches[2].toLowerCase();
  const base64Data = matches[3];
  const imageBuffer = Buffer.from(base64Data, 'base64');
  const imageName = `${itemId}.${extension}`;
  const imagePath = path.join(imageDir, imageName);

  await findAndDeleteExistingImage(imageDir, itemId);
  await fs.writeFile(imagePath, imageBuffer);
  return `/images/${restaurantId}/foods/${imageName}`;
}

const VariationSchema = z.object({
  id: z.number().optional(),
  name: z.string().min(1, 'Variation name cannot be empty.'),
  price: z.coerce.number().refine(val => !isNaN(val) && val >= 0, { message: 'Price must be a positive number.' }),
});

const ItemSchema = z.object({
  name: z.string().min(3, 'Name must be at least 3 characters.'),
  name_th: z.string().optional(),
  description: z.string().min(3, 'Description must be at least 3 characters.'),
  description_th: z.string().optional(),
  variations: z
    .array(VariationSchema)
    .min(1, 'At least one variation is required.'),
  sectionId: z.string().min(1, 'Section is required.'),
  imageUrl: z.string().url().or(z.literal('')).optional(),
  topping_ids: z.array(z.number()).optional(),
});

const UpdateItemSchema = ItemSchema.partial();

export async function createItemAction(
  restaurantId: number,
  data: z.infer<typeof ItemSchema>,
  existingId?: number
) {
  const validatedFields = ItemSchema.safeParse(data);

  if (!validatedFields.success) {
    return {
      error: 'Invalid data provided.',
    };
  }

  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');
    const {
      name,
      name_th,
      description,
      description_th,
      variations,
      sectionId,
      imageUrl,
      topping_ids,
    } = validatedFields.data;

    const newProductId = existingId ?? Math.floor(Math.random() * 1000000000);

    const newVariations = variations.map((v) => ({
      id: Math.floor(Math.random() * 1000000000),
      name: v.name,
      price: Number(v.price),
      price_before_discount: Number(v.price),
      code: new ObjectId().toString(),
      remote_code: '',
      container_price: 0,
      topping_ids: topping_ids || [],
      topping_properties: [],
      unit_pricing: null,
      total_price: 0,
      dietary_attributes: {},
    }));

    const newProduct = {
      id: newProductId,
      restaurant_url: '',
      section: sectionId,
      food_name: name,
      description: description,
      food_image_filename: '',
      food_image_url: imageUrl || '',
      variations: newVariations,
      section_th: sectionId,
      food_name_th: name_th || '',
      description_th: description_th || '',
    };

    const result = await db
      .collection('restaurants')
      .updateOne({ id: restaurantId }, { $push: { 'menu.foods': newProduct } });

    if (result.modifiedCount === 0) {
      throw new Error('Could not find the restaurant to add the item to.');
    }

    revalidatePath('/');
    return { success: true, newId: newProductId, newVariations: newVariations };
  } catch (error) {
    console.error(error);
    return { error: 'Failed to create item.' };
  }
}

export async function updateItemAction(
  itemId: string,
  restaurantId: number,
  data: z.infer<typeof UpdateItemSchema>
) {
  const validatedFields = UpdateItemSchema.safeParse(data);

  if (!validatedFields.success) {
    return {
      error: 'Invalid data provided.',
    };
  }

  const numericItemId = parseInt(itemId, 10);
  if (isNaN(numericItemId)) {
    return { error: 'Invalid item ID.' };
  }

  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');

    const restaurant = await db.collection('restaurants').findOne({ id: restaurantId });
    if (!restaurant) {
      throw new Error('Restaurant not found');
    }
    const foodItem = restaurant.menu.foods.find(
      (f: any) => f.id === numericItemId
    );
    if (!foodItem) {
      throw new Error('Food item not found');
    }

    const {
      name,
      name_th,
      description,
      description_th,
      sectionId,
      imageUrl,
      variations,
      topping_ids,
    } = validatedFields.data;

    const updateFields: { [key: string]: any } = {};

    if (name !== undefined) updateFields['menu.foods.$.food_name'] = name;
    if (name_th !== undefined)
      updateFields['menu.foods.$.food_name_th'] = name_th;
    if (description !== undefined)
      updateFields['menu.foods.$.description'] = description;
    if (description_th !== undefined)
      updateFields['menu.foods.$.description_th'] = description_th;
    if (sectionId !== undefined) {
      updateFields['menu.foods.$.section'] = sectionId;
      updateFields['menu.foods.$.section_th'] = sectionId;
    }

    if (imageUrl !== undefined) {
      if (imageUrl.startsWith('data:image')) {
        const newPath = await saveImageFromDataUri(restaurantId, itemId, imageUrl);
        updateFields['menu.foods.$.food_image_url'] = newPath || '';
      } else if (imageUrl === '') {
        const imageDir = path.join(
          process.cwd(),
          'public',
          'images',
          String(restaurantId),
          'foods'
        );
        await findAndDeleteExistingImage(imageDir, itemId);
        updateFields['menu.foods.$.food_image_url'] = '';
      } else {
        if (imageUrl !== foodItem.food_image_url) {
          updateFields['menu.foods.$.food_image_url'] = imageUrl;
        }
      }
    }

    if (variations) {
      const existingVariationsMap = new Map(
        foodItem.variations.map((v: any) => [v.id, v])
      );
      const finalToppingIds =
        topping_ids !== undefined
          ? topping_ids
          : foodItem.variations[0]?.topping_ids || [];

      const updatedVariations = variations.map((v) => {
        const existingVar = v.id ? existingVariationsMap.get(v.id) : undefined;
        if (existingVar) {
          return {
            ...existingVar,
            name: v.name,
            price: Number(v.price),
            topping_ids: finalToppingIds,
          };
        }
        return {
          id: Math.floor(Math.random() * 1000000000),
          name: v.name,
          price: Number(v.price),
          price_before_discount: Number(v.price),
          code: new ObjectId().toString(),
          remote_code: '',
          container_price: 0,
          topping_ids: finalToppingIds,
          topping_properties: [],
          unit_pricing: null,
          total_price: 0,
          dietary_attributes: {},
        };
      });
      updateFields['menu.foods.$.variations'] = updatedVariations;
    } else if (topping_ids !== undefined) {
      const updatedVariations = foodItem.variations.map((v: any) => ({
        ...v,
        topping_ids,
      }));
      updateFields['menu.foods.$.variations'] = updatedVariations;
    }

    if (Object.keys(updateFields).length === 0) {
      return { success: true, message: 'No fields to update.' };
    }

    const result = await db.collection('restaurants').updateOne(
      { id: restaurantId, 'menu.foods.id': numericItemId },
      {
        $set: updateFields,
      }
    );

    if (result.modifiedCount === 0) {
      // No modification might be ok if data is identical.
    }

    revalidatePath('/');
    revalidatePath('/choice-groups');
    return { success: true };
  } catch (error) {
    console.error(error);
    return { error: 'Failed to update item.' };
  }
}

export async function deleteItemAction(
  restaurantId: number,
  sectionId: string,
  productId: string
) {
  if (!restaurantId || !productId) {
    return { error: 'Invalid ID.' };
  }
  const numericProductId = parseInt(productId, 10);
  if (isNaN(numericProductId)) {
    return { error: 'Invalid product ID format.' };
  }
  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');

    const result = await db
      .collection('restaurants')
      .updateOne(
        { id: restaurantId, 'menu.foods.id': numericProductId },
        { $set: { 'menu.foods.$.deletedAt': new Date().toISOString() } }
      );

    if (result.modifiedCount === 0) {
      console.warn(
        `Could not find item ${numericProductId} in restaurant ${restaurantId} to soft-delete.`
      );
    }

    revalidatePath('/');
    revalidatePath('/trash');
    return { success: true };
  } catch (e) {
    console.error(e);
    return { error: 'Failed to delete item.' };
  }
}

export async function bulkDeleteItemsAction(
  restaurantId: number,
  productIds: string[]
) {
  if (!restaurantId || !productIds || productIds.length === 0) {
    return { error: 'Invalid IDs provided.' };
  }
  const numericProductIds = productIds
    .map((id) => parseInt(id, 10))
    .filter((id) => !isNaN(id));
  if (numericProductIds.length !== productIds.length) {
    return { error: 'Some product IDs were invalid.' };
  }
  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');

    const result = await db.collection('restaurants').updateOne(
      { id: restaurantId },
      { $set: { 'menu.foods.$[elem].deletedAt': new Date().toISOString() } },
      { arrayFilters: [{ 'elem.id': { $in: numericProductIds } }] }
    );

    revalidatePath('/');
    revalidatePath('/trash');
    return { success: true, count: result.modifiedCount };
  } catch (e) {
    console.error(e);
    return { error: 'Failed to bulk delete items.' };
  }
}

export async function restoreItemAction(restaurantId: number, productId: string) {
  if (!restaurantId || !productId) {
    return { error: 'Invalid ID.' };
  }
  const numericProductId = parseInt(productId, 10);
  if (isNaN(numericProductId)) {
    return { error: 'Invalid product ID format.' };
  }
  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');

    const restaurant = await db
      .collection('restaurants')
      .findOne({ id: restaurantId }, { projection: { 'menu.foods': 1 } });
    if (!restaurant) {
      return { error: 'Restaurant not found.' };
    }

    const itemToRestore = restaurant.menu.foods.find(
      (f: any) => f.id === numericProductId
    );
    if (!itemToRestore) {
      return { error: 'Item to restore not found.' };
    }

    const conflict = restaurant.menu.foods.find(
      (f: any) => !f.deletedAt && f.food_name === itemToRestore.food_name
    );
    if (conflict) {
      return {
        error: `Cannot restore "${itemToRestore.food_name}". An active item with this name already exists.`,
      };
    }

    const result = await db.collection('restaurants').updateOne(
      { id: restaurantId, 'menu.foods.id': numericProductId },
      { $unset: { 'menu.foods.$.deletedAt': '' } }
    );

    if (result.modifiedCount === 0) {
      console.warn(
        `Could not find item ${numericProductId} in restaurant ${restaurantId} to restore.`
      );
    }

    revalidatePath('/');
    return { success: true };
  } catch (e) {
    console.error(e);
    return { error: 'Failed to restore item.' };
  }
}

export async function bulkRestoreItemsAction(
  restaurantId: number,
  productIds: string[]
) {
  if (!restaurantId || !productIds || productIds.length === 0) {
    return { error: 'Invalid IDs provided for restore.' };
  }
  const numericProductIds = productIds
    .map((id) => parseInt(id, 10))
    .filter((id) => !isNaN(id));
  if (numericProductIds.length !== productIds.length) {
    return { error: 'Some product IDs were invalid for restore.' };
  }

  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');

    const result = await db.collection('restaurants').updateOne(
      { id: restaurantId },
      { $unset: { 'menu.foods.$[elem].deletedAt': '' } },
      { arrayFilters: [{ 'elem.id': { $in: numericProductIds } }] }
    );

    revalidatePath('/');
    revalidatePath('/trash');
    return { success: true, count: result.modifiedCount };
  } catch (e) {
    console.error(e);
    return { error: 'Failed to bulk restore items.' };
  }
}

export async function permanentlyDeleteItemAction(
  restaurantId: number,
  productId: string
) {
  if (!restaurantId || !productId) {
    return { error: 'Invalid ID.' };
  }
  const numericProductId = parseInt(productId, 10);
  if (isNaN(numericProductId)) {
    return { error: 'Invalid product ID format.' };
  }
  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');

    const imageDir = path.join(
      process.cwd(),
      'public',
      'images',
      String(restaurantId),
      'foods'
    );
    await findAndDeleteExistingImage(imageDir, productId);

    const result = await db
      .collection('restaurants')
      .updateOne(
        { id: restaurantId },
        { $pull: { 'menu.foods': { id: numericProductId } } }
      );

    if (result.modifiedCount === 0) {
      console.warn(
        `Could not find item ${numericProductId} in restaurant ${restaurantId} to permanently delete.`
      );
    }

    revalidatePath('/');
    revalidatePath('/trash');
    return { success: true };
  } catch (e) {
    console.error(e);
    return { error: 'Failed to permanently delete item.' };
  }
}

export async function updateMenuOrderAction(
  restaurantId: number,
  section: string,
  orderedIds: string[]
) {
  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');

    const restaurant = await db.collection('restaurants').findOne({ id: restaurantId });

    if (!restaurant) {
      return { error: 'Restaurant not found.' };
    }

    const originalFoods = restaurant.menu.foods || [];

    const foodMap = new Map(originalFoods.map((food: any) => [String(food.id), food]));

    const allSections = [
      ...new Map(originalFoods.map((f: any) => [f.section, f])).keys(),
    ];

    const newFoods: any[] = [];

    allSections.forEach((sectionName) => {
      if (sectionName === section) {
        orderedIds.forEach((id) => {
          const foodItem = foodMap.get(id);
          if (foodItem) {
            newFoods.push(foodItem);
            foodMap.delete(id);
          }
        });
      } else {
        const sectionItems = originalFoods.filter(
          (f: any) => f.section === sectionName
        );
        newFoods.push(...sectionItems);
      }
    });

    await db
      .collection('restaurants')
      .updateOne({ id: restaurantId }, { $set: { 'menu.foods': newFoods } });

    revalidatePath('/');
    return { success: true };
  } catch (error) {
    console.error(error);
    return { error: 'Failed to update menu order.' };
  }
}

export async function bulkUpdateItemPricesAction(
  restaurantId: number,
  itemIds: string[],
  adjustment: {
    type: 'increase' | 'decrease';
    valueType: 'fixed' | 'percentage';
    amount: number;
  }
) {
  if (!itemIds || itemIds.length === 0) {
    return { error: 'No items selected.' };
  }
  const numericItemIds = itemIds.map((id) => parseInt(id, 10));

  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');

    const restaurant = await db.collection('restaurants').findOne({ id: restaurantId });
    if (!restaurant) {
      return { error: 'Restaurant not found.' };
    }

    const originalItems: { itemId: number; variations: any[] }[] = [];

    const foodsToUpdate = restaurant.menu.foods.map((food: any) => {
      if (numericItemIds.includes(food.id)) {
        originalItems.push({
          itemId: food.id,
          variations: JSON.parse(JSON.stringify(food.variations)),
        });

        const newVariations = food.variations.map((variation: any) => {
          let newPrice = variation.price;
          if (adjustment.valueType === 'fixed') {
            newPrice =
              adjustment.type === 'increase'
                ? newPrice + adjustment.amount
                : newPrice - adjustment.amount;
          } else {
            // percentage
            const multiplier =
              1 +
              (adjustment.type === 'increase'
                ? adjustment.amount / 100
                : -adjustment.amount / 100);
            newPrice *= multiplier;
          }

          newPrice = Math.max(0, Math.round(newPrice * 100) / 100);

          return { ...variation, price: newPrice };
        });
        return { ...food, variations: newVariations };
      }
      return food;
    });

    await db
      .collection('restaurants')
      .updateOne({ id: restaurantId }, { $set: { 'menu.foods': foodsToUpdate } });

    revalidatePath('/');
    return { success: true, originalItems };
  } catch (e) {
    console.error(e);
    return { error: 'Failed to bulk update prices.' };
  }
}

export async function bulkRestoreItemPricesAction(
  restaurantId: number,
  originalItems: { itemId: number; variations: any[] }[]
) {
  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');

    const restaurant = await db.collection('restaurants').findOne({ id: restaurantId });
    if (!restaurant) {
      return { error: 'Restaurant not found for undo.' };
    }

    const originalItemsMap = new Map(
      originalItems.map((item) => [item.itemId, item.variations])
    );

    const foodsToRestore = restaurant.menu.foods.map(
      (opt: any) => originalItemsMap.get(opt.id) || opt
    );

    await db
      .collection('restaurants')
      .updateOne({ id: restaurantId }, { $set: { 'menu.foods': foodsToRestore } });

    revalidatePath('/');
    return { success: true };
  } catch (e) {
    console.error(e);
    return { error: 'Failed to restore prices.' };
  }
}

export async function bulkMoveItemsAction(
  restaurantId: number,
  itemIds: string[],
  newSectionId: string
) {
  if (!itemIds || itemIds.length === 0) {
    return { error: 'No items selected.' };
  }
  const numericItemIds = itemIds.map((id) => parseInt(id, 10));

  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');

    const restaurant = await db.collection('restaurants').findOne({ id: restaurantId });
    if (!restaurant) {
      return { error: 'Restaurant not found.' };
    }

    const originalItems: { itemId: string; sectionId: string }[] = [];

    const foodsToUpdate = restaurant.menu.foods.map((food: any) => {
      if (numericItemIds.includes(food.id)) {
        originalItems.push({ itemId: String(food.id), sectionId: food.section });
        return { ...food, section: newSectionId, section_th: newSectionId };
      }
      return food;
    });

    await db
      .collection('restaurants')
      .updateOne({ id: restaurantId }, { $set: { 'menu.foods': foodsToUpdate } });

    revalidatePath('/');
    return { success: true, originalItems };
  } catch (e) {
    console.error(e);
    return { error: 'Failed to bulk move items.' };
  }
}

export async function bulkRestoreItemsSectionAction(
  restaurantId: number,
  originalItems: { itemId: string; sectionId: string }[]
) {
  if (!originalItems || originalItems.length === 0) {
    return { error: 'No items to restore.' };
  }

  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');

    const restaurant = await db.collection('restaurants').findOne({ id: restaurantId });
    if (!restaurant) {
      return { error: 'Restaurant not found for undo.' };
    }

    const originalItemsMap = new Map(
      originalItems.map((item) => [parseInt(item.itemId, 10), item.sectionId])
    );

    const foodsToRestore = restaurant.menu.foods.map((food: any) => {
      if (originalItemsMap.has(food.id)) {
        const oldSectionId = originalItemsMap.get(food.id)!;
        return { ...food, section: oldSectionId, section_th: oldSectionId };
      }
      return food;
    });

    await db
      .collection('restaurants')
      .updateOne({ id: restaurantId }, { $set: { 'menu.foods': foodsToRestore } });

    revalidatePath('/');
    return { success: true };
  } catch (e) {
    console.error(e);
    return { error: 'Failed to restore item sections.' };
  }
}

export async function bulkTranslateItemsAction(
  restaurantId: number,
  itemIds: string[]
) {
  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');
    const restaurant = await db
      .collection('restaurants')
      .findOne({ id: restaurantId }, { projection: { 'menu.foods': 1 } });
    if (!restaurant) {
      return { error: 'Restaurant not found.' };
    }

    const numericItemIds = itemIds.map((id) => parseInt(id, 10));

    const itemsToTranslate = restaurant.menu.foods.filter(
      (item: any) =>
        numericItemIds.includes(item.id) && (!item.food_name_th || !item.description_th)
    );

    if (itemsToTranslate.length === 0) {
      return { count: 0 };
    }

    const originalItemsForUndo = JSON.parse(JSON.stringify(itemsToTranslate));

    const textsToTranslate = itemsToTranslate.flatMap((item: any) => [
      item.food_name,
      item.description,
    ]);

    const translationResult = await translateText({
      texts: textsToTranslate,
      targetLanguage: 'Thai',
    });

    if (
      !translationResult.translations ||
      translationResult.translations.length !== textsToTranslate.length
    ) {
      return { error: 'AI translation failed or returned incomplete data.' };
    }

    let translationIndex = 0;
    const bulkOps = itemsToTranslate.map((item: any) => {
      const name_th = translationResult.translations[translationIndex++];
      const description_th = translationResult.translations[translationIndex++];
      return {
        updateOne: {
          filter: { id: restaurantId, 'menu.foods.id': item.id },
          update: {
            $set: {
              'menu.foods.$.food_name_th': name_th,
              'menu.foods.$.description_th': description_th,
            },
          },
        },
      };
    });

    await db.collection('restaurants').bulkWrite(bulkOps);

    revalidatePath('/');
    return {
      success: true,
      count: itemsToTranslate.length,
      originalItems: originalItemsForUndo,
    };
  } catch (e: any) {
    console.error(e);
    return { error: 'An unexpected error occurred during bulk translation.' };
  }
}

export async function bulkRestoreItemTranslationsAction(
  restaurantId: number,
  originalItems: any[]
) {
  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');

    const bulkOps = originalItems.map((item) => ({
      updateOne: {
        filter: { id: restaurantId, 'menu.foods.id': item.id },
        update: {
          $set: {
            'menu.foods.$.food_name_th': item.food_name_th,
            'menu.foods.$.description_th': item.description_th,
          },
        },
      },
    }));

    await db.collection('restaurants').bulkWrite(bulkOps);

    revalidatePath('/');
    return { success: true };
  } catch (e) {
    console.error(e);
    return { error: 'Failed to restore item translations.' };
  }
}

export async function importMenuItemsAction(
    restaurantId: number,
    parsedData: any[],
    options: { wipeData?: boolean, duplicateHandling?: 'overwrite' | 'skip' },
    choiceGroupsData?: any[]
) {
    noStore();
    
    if (!Array.isArray(parsedData)) {
      return { error: 'Invalid data format: expected array' };
    }
    
    const { wipeData = false, duplicateHandling = 'overwrite' } = options;
  
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');
    const restaurantsCollection = db.collection('restaurants');
  
    const restaurant = await restaurantsCollection.findOne({ id: restaurantId }, { projection: { 'menu.foods': 1, 'menu.toppings': 1 } });
    if (!restaurant) {
      return { error: 'Restaurant not found.' };
    }
    
    const finalChoiceGroups = Array.isArray(choiceGroupsData) ? choiceGroupsData : Object.values(restaurant?.menu?.toppings || {});
    const choiceGroupMap = new Map(finalChoiceGroups.map((g: any) => [g.group_name || g.name, g.id]));
  
    let existingFoods = Array.isArray(restaurant.menu?.foods) ? restaurant.menu.foods : [];
    
    if (wipeData) {
      existingFoods.forEach((food: any) => {
          if (!food.deletedAt) {
              food.deletedAt = new Date().toISOString();
          }
      });
    }
  
    const existingFoodMap = new Map(existingFoods.filter(f => !f.deletedAt).map((f: any) => [f.food_name, f]));
    let createdCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;
  
    for (const item of parsedData) {
        if (!item || !item.item_name) {
            continue;
        }
        
        const itemName = item.item_name;
        if (existingFoodMap.has(itemName) && !wipeData) {
            if (duplicateHandling === 'skip') {
                skippedCount++;
                continue;
            }
            
            const existingItem = existingFoodMap.get(itemName);
            existingItem.food_name_th = item.item_name_th || existingItem.food_name_th;
            existingItem.description = item.item_description || existingItem.description;
            existingItem.description_th = item.item_description_th || existingItem.description_th;
            existingItem.section = item.section || existingItem.section;
            existingItem.section_th = item.section || existingItem.section;
            existingItem.food_image_url = item.image_url || existingItem.food_image_url;
            
            const choiceGroupsString = item.choice_groups || '';
            const toppingIds = choiceGroupsString.split('|')
                .map((name: string) => choiceGroupMap.get(name?.trim()))
                .filter(Boolean);
            
            const variations = Array.isArray(item.variations) ? item.variations : [];
            existingItem.variations = variations.map((v: any) => ({
                ...(existingItem.variations.find((ev: any) => ev.name === v.name) || {
                    id: Math.floor(Math.random() * 1000000000),
                    code: new ObjectId().toString(),
                }),
                name: v.name,
                price: Number(v.price) || 0,
                topping_ids: toppingIds,
            }));
            
            if (existingItem.deletedAt) {
                delete existingItem.deletedAt;
            }
            updatedCount++;
        } else {
            const choiceGroupsString = item.choice_groups || '';
            const toppingIds = choiceGroupsString.split('|')
                .map((name: string) => choiceGroupMap.get(name?.trim()))
                .filter(Boolean);
                
            const variations = Array.isArray(item.variations) ? item.variations : [];
            const newVariations = variations.map((v: any) => ({
                id: Math.floor(Math.random() * 1000000000),
                name: v.name,
                price: Number(v.price) || 0,
                topping_ids: toppingIds
            }));
            
            const newFood = {
                id: Math.floor(Math.random() * 1000000000),
                food_name: item.item_name,
                food_name_th: item.item_name_th || '',
                description: item.item_description || '',
                description_th: item.item_description_th || '',
                section: item.section,
                section_th: item.section,
                food_image_url: item.image_url || '',
                variations: newVariations
            };
            
            const existingIndex = existingFoods.findIndex((f: any) => f.food_name === itemName);
            if (existingIndex > -1) {
                existingFoods[existingIndex] = newFood;
            } else {
                existingFoods.push(newFood);
            }
            createdCount++;
        }
    }
  
    await restaurantsCollection.updateOne({ id: restaurantId }, { $set: { 'menu.foods': existingFoods } });
    revalidatePath('/');
    return { success: true, created: createdCount, updated: updatedCount, skipped: skippedCount, wiped: wipeData };
}

// Add this wrapper function for the UI to use with progress callback
export async function importMenuItemsWithProgressAction(
    restaurantId: number,
    parsedData: any[],
    options: { wipeData?: boolean, duplicateHandling?: 'overwrite' | 'skip' },
    progressCallback?: (message: string) => void,
    choiceGroupsData?: any[]
) {
    progressCallback?.(`Starting menu import for ${parsedData.length} items...`);
    
    // The main logic is now inside this function, no need for a separate non-progress one
    // as the callback is optional.
    
    noStore();
    
    if (!Array.isArray(parsedData)) {
      progressCallback?.('Error: Invalid data format. Expected an array.');
      return { error: 'Invalid data format: expected array' };
    }
    
    const { wipeData = false, duplicateHandling = 'overwrite' } = options;
  
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');
    const restaurantsCollection = db.collection('restaurants');
  
    const restaurant = await restaurantsCollection.findOne({ id: restaurantId }, { projection: { 'menu.foods': 1, 'menu.toppings': 1 } });
    if (!restaurant) {
      progressCallback?.(`Error: Restaurant with ID ${restaurantId} not found.`);
      return { error: 'Restaurant not found.' };
    }
    
    const finalChoiceGroups = Array.isArray(choiceGroupsData) ? choiceGroupsData : Object.values(restaurant?.menu?.toppings || {});
    const choiceGroupMap = new Map(finalChoiceGroups.map((g: any) => [g.group_name || g.name, g.id]));
  
    let existingFoods = Array.isArray(restaurant.menu?.foods) ? restaurant.menu.foods : [];
    
    if (wipeData) {
      progressCallback?.('Wipe option is ON. Marking all active menu items as deleted...');
      existingFoods.forEach((food: any) => {
          if (!food.deletedAt) {
              food.deletedAt = new Date().toISOString();
          }
      });
    }
  
    const existingFoodMap = new Map(existingFoods.filter(f => !f.deletedAt).map((f: any) => [f.food_name, f]));
    let createdCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;
  
    for (const item of parsedData) {
        if (!item || !item.item_name) {
            progressCallback?.(`Skipping invalid row: ${JSON.stringify(item)}`);
            continue;
        }
        
        const itemName = item.item_name;
        if (existingFoodMap.has(itemName) && !wipeData) {
            if (duplicateHandling === 'skip') {
                skippedCount++;
                progressCallback?.(`Skipping duplicate item: "${itemName}"`);
                continue;
            }
            
            progressCallback?.(`Updating existing item: "${itemName}"`);
            const existingItem = existingFoodMap.get(itemName);
            existingItem.food_name_th = item.item_name_th || existingItem.food_name_th;
            existingItem.description = item.item_description || existingItem.description;
            existingItem.description_th = item.item_description_th || existingItem.description_th;
            existingItem.section = item.section || existingItem.section;
            existingItem.section_th = item.section || existingItem.section;
            existingItem.food_image_url = item.image_url || existingItem.food_image_url;
            
            const choiceGroupsString = item.choice_groups || '';
            const toppingIds = choiceGroupsString.split('|')
                .map((name: string) => choiceGroupMap.get(name?.trim()))
                .filter(Boolean);
            
            const variations = Array.isArray(item.variations) ? item.variations : [];
            existingItem.variations = variations.map((v: any) => ({
                ...(existingItem.variations.find((ev: any) => ev.name === v.name) || {
                    id: Math.floor(Math.random() * 1000000000),
                    code: new ObjectId().toString(),
                }),
                name: v.name,
                price: Number(v.price) || 0,
                topping_ids: toppingIds,
            }));
            
            if (existingItem.deletedAt) {
                delete existingItem.deletedAt;
            }
            updatedCount++;
        } else {
            progressCallback?.(`Creating new item: "${itemName}"`);
            const choiceGroupsString = item.choice_groups || '';
            const toppingIds = choiceGroupsString.split('|')
                .map((name: string) => choiceGroupMap.get(name?.trim()))
                .filter(Boolean);
                
            const variations = Array.isArray(item.variations) ? item.variations : [];
            const newVariations = variations.map((v: any) => ({
                id: Math.floor(Math.random() * 1000000000),
                name: v.name,
                price: Number(v.price) || 0,
                topping_ids: toppingIds
            }));
            
            const newFood = {
                id: Math.floor(Math.random() * 1000000000),
                food_name: item.item_name,
                food_name_th: item.item_name_th || '',
                description: item.item_description || '',
                description_th: item.item_description_th || '',
                section: item.section,
                section_th: item.section,
                food_image_url: item.image_url || '',
                variations: newVariations
            };
            
            const existingIndex = existingFoods.findIndex((f: any) => f.food_name === itemName);
            if (existingIndex > -1) {
                existingFoods[existingIndex] = newFood;
            } else {
                existingFoods.push(newFood);
            }
            createdCount++;
        }
    }
  
    await restaurantsCollection.updateOne({ id: restaurantId }, { $set: { 'menu.foods': existingFoods } });
    revalidatePath('/');
    
    const result = { success: true, created: createdCount, updated: updatedCount, skipped: skippedCount, wiped: wipeData };
    
    let description = `Created ${result.created} new items, updated ${result.updated}, and skipped ${result.skipped}.`;
    if (result.wiped) {
        description = `Replaced the entire menu with ${result.created} new items.`
    }
    progressCallback?.(`Import successful: ${description}`);

    return result;
}

