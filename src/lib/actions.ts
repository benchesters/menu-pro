

'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import clientPromise from './mongodb';
import { ObjectId } from 'mongodb';
import { getRestaurants, searchRestaurants, getRestaurantHeaderData, getRestaurantData, getRestaurantChoiceGroups, getDeletedData } from './data';
import fs from 'fs/promises';
import path from 'path';
import type { ToppingOption, MenuItem as MenuItemType, ToppingGroup, MenuSection, MenuCategory } from './types';
import { parse } from 'papaparse';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { sessionOptions, type SessionData } from './session';
import { redirect } from 'next/navigation';
import bcrypt from 'bcryptjs';
import { unstable_noStore as noStore } from 'next/cache';
import { translateText } from '@/ai/flows/translate-text-flow';


// --- IMAGE HANDLING HELPERS ---

async function findAndDeleteExistingImage(imageDir: string, itemId: string) {
    try {
        const files = await fs.readdir(imageDir);
        const existingFiles = files.filter(f => f.startsWith(`${itemId}.`));
        for (const file of existingFiles) {
            await fs.unlink(path.join(imageDir, file));
        }
    } catch (error: any) {
        if (error.code !== 'ENOENT') {
            console.warn(`Could not check/delete existing images for item ${itemId}:`, error);
        }
    }
}

async function saveImageFromDataUri(restaurantId: number, itemId: string, dataUri: string): Promise<string | null> {
    if (!dataUri.startsWith('data:image')) return null;

    const imageDir = path.join(process.cwd(), 'public', 'images', String(restaurantId), 'foods');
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
  price: z.coerce.number().min(0, 'Price cannot be negative.'),
});

const ItemSchema = z.object({
  name: z.string().min(3, 'Name must be at least 3 characters.'),
  name_th: z.string().optional(),
  description: z.string().min(3, 'Description must be at least 3 characters.'),
  description_th: z.string().optional(),
  variations: z.array(VariationSchema).min(1, 'At least one variation is required.'),
  sectionId: z.string().min(1, 'Section is required.'),
  imageUrl: z.string().url().or(z.literal('')).optional(),
  topping_ids: z.array(z.number()).optional(),
});

const UpdateItemSchema = ItemSchema.partial();

export async function createItemAction(restaurantId: number, data: z.infer<typeof ItemSchema>, existingId?: number) {
  const validatedFields = ItemSchema.safeParse(data);

  if (!validatedFields.success) {
    return {
      error: "Invalid data provided."
    };
  }

  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');
    const { name, name_th, description, description_th, variations, sectionId, imageUrl, topping_ids } = validatedFields.data;
    
    const newProductId = existingId ?? Math.floor(Math.random() * 1000000000);

    const newVariations = variations.map(v => ({
        id: Math.floor(Math.random() * 1000000000),
        name: v.name,
        price: v.price,
        price_before_discount: v.price,
        code: new ObjectId().toString(),
        remote_code: '',
        container_price: 0,
        topping_ids: topping_ids || [],
        topping_properties: [],
        unit_pricing: null,
        total_price: 0,
        dietary_attributes: {}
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

    const result = await db.collection('restaurants').updateOne(
      { id: restaurantId },
      { $push: { "menu.foods": newProduct } }
    );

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

export async function updateItemAction(itemId: string, restaurantId: number, data: z.infer<typeof UpdateItemSchema>) {
  const validatedFields = UpdateItemSchema.safeParse(data);

  if (!validatedFields.success) {
    return {
      error: "Invalid data provided."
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
    const foodItem = restaurant.menu.foods.find((f: any) => f.id === numericItemId);
    if (!foodItem) {
        throw new Error('Food item not found');
    }

    const { name, name_th, description, description_th, sectionId, imageUrl, variations, topping_ids } = validatedFields.data;

    const updateFields: { [key: string]: any } = {};

    if (name !== undefined) updateFields['menu.foods.$.food_name'] = name;
    if (name_th !== undefined) updateFields['menu.foods.$.food_name_th'] = name_th;
    if (description !== undefined) updateFields['menu.foods.$.description'] = description;
    if (description_th !== undefined) updateFields['menu.foods.$.description_th'] = description_th;
    if (sectionId !== undefined) {
      updateFields['menu.foods.$.section'] = sectionId;
      updateFields['menu.foods.$.section_th'] = sectionId;
    }
    
    if (imageUrl !== undefined) {
        if (imageUrl.startsWith('data:image')) {
            const newPath = await saveImageFromDataUri(restaurantId, itemId, imageUrl);
            updateFields['menu.foods.$.food_image_url'] = newPath || '';
        } else if (imageUrl === '') {
            const imageDir = path.join(process.cwd(), 'public', 'images', String(restaurantId), 'foods');
            await findAndDeleteExistingImage(imageDir, itemId);
            updateFields['menu.foods.$.food_image_url'] = '';
        } else {
             if (imageUrl !== foodItem.food_image_url) {
                updateFields['menu.foods.$.food_image_url'] = imageUrl;
            }
        }
    }

    if (variations) {
        const existingVariationsMap = new Map(foodItem.variations.map((v: any) => [v.id, v]));
        const finalToppingIds = topping_ids !== undefined ? topping_ids : (foodItem.variations[0]?.topping_ids || []);

        const updatedVariations = variations.map(v => {
            const existingVar = v.id ? existingVariationsMap.get(v.id) : undefined;
            if (existingVar) {
                return { ...existingVar, name: v.name, price: v.price, topping_ids: finalToppingIds };
            }
            return {
                id: Math.floor(Math.random() * 1000000000),
                name: v.name,
                price: v.price,
                price_before_discount: v.price,
                code: new ObjectId().toString(),
                remote_code: '',
                container_price: 0,
                topping_ids: finalToppingIds,
                topping_properties: [],
                unit_pricing: null,
                total_price: 0,
                dietary_attributes: {}
            };
        });
        updateFields['menu.foods.$.variations'] = updatedVariations;
    } else if (topping_ids !== undefined) {
        const updatedVariations = foodItem.variations.map((v: any) => ({ ...v, topping_ids }));
        updateFields['menu.foods.$.variations'] = updatedVariations;
    }


    if (Object.keys(updateFields).length === 0) {
        return { success: true, message: "No fields to update." };
    }
    
    const result = await db.collection('restaurants').updateOne(
      { id: restaurantId, "menu.foods.id": numericItemId },
      { 
        $set: updateFields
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

export async function deleteItemAction(restaurantId: number, sectionId: string, productId: string) {
    if(!restaurantId || !productId) {
        return { error: 'Invalid ID.' };
    }
    const numericProductId = parseInt(productId, 10);
    if (isNaN(numericProductId)) {
        return { error: 'Invalid product ID format.' };
    }
    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');

        const result = await db.collection('restaurants').updateOne(
            { id: restaurantId, "menu.foods.id": numericProductId },
            { $set: { "menu.foods.$.deletedAt": new Date().toISOString() } }
        );

        if (result.modifiedCount === 0) {
            console.warn(`Could not find item ${numericProductId} in restaurant ${restaurantId} to soft-delete.`);
        }

        revalidatePath('/');
        revalidatePath('/trash');
        return { success: true };
    } catch (e) {
        console.error(e);
        return { error: 'Failed to delete item.' };
    }
}

export async function bulkDeleteItemsAction(restaurantId: number, productIds: string[]) {
    if (!restaurantId || !productIds || productIds.length === 0) {
        return { error: 'Invalid IDs provided.' };
    }
    const numericProductIds = productIds.map(id => parseInt(id, 10)).filter(id => !isNaN(id));
    if (numericProductIds.length !== productIds.length) {
        return { error: 'Some product IDs were invalid.' };
    }
    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');

        const result = await db.collection('restaurants').updateOne(
            { id: restaurantId },
            { $set: { "menu.foods.$[elem].deletedAt": new Date().toISOString() } },
            { arrayFilters: [{ "elem.id": { $in: numericProductIds } }] }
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
    if(!restaurantId || !productId) {
        return { error: 'Invalid ID.' };
    }
    const numericProductId = parseInt(productId, 10);
    if (isNaN(numericProductId)) {
        return { error: 'Invalid product ID format.' };
    }
    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        
        const restaurant = await db.collection('restaurants').findOne({ id: restaurantId }, { projection: { 'menu.foods': 1 } });
        if (!restaurant) {
            return { error: 'Restaurant not found.' };
        }
        
        const itemToRestore = restaurant.menu.foods.find((f: any) => f.id === numericProductId);
        if (!itemToRestore) {
            return { error: 'Item to restore not found.' };
        }

        const conflict = restaurant.menu.foods.find((f: any) => !f.deletedAt && f.food_name === itemToRestore.food_name);
        if (conflict) {
            return { error: `Cannot restore "${itemToRestore.food_name}". An active item with this name already exists.` };
        }

        const result = await db.collection('restaurants').updateOne(
            { id: restaurantId, "menu.foods.id": numericProductId },
            { $unset: { "menu.foods.$.deletedAt": "" } }
        );

        if (result.modifiedCount === 0) {
           console.warn(`Could not find item ${numericProductId} in restaurant ${restaurantId} to restore.`);
        }

        revalidatePath('/');
        return { success: true };
    } catch (e) {
        console.error(e);
        return { error: 'Failed to restore item.' };
    }
}

export async function bulkRestoreItemsAction(restaurantId: number, productIds: string[]) {
    if (!restaurantId || !productIds || productIds.length === 0) {
        return { error: 'Invalid IDs provided for restore.' };
    }
    const numericProductIds = productIds.map(id => parseInt(id, 10)).filter(id => !isNaN(id));
     if (numericProductIds.length !== productIds.length) {
        return { error: 'Some product IDs were invalid for restore.' };
    }

    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');

        const result = await db.collection('restaurants').updateOne(
            { id: restaurantId },
            { $unset: { "menu.foods.$[elem].deletedAt": "" } },
            { arrayFilters: [{ "elem.id": { $in: numericProductIds } }] }
        );
        
        revalidatePath('/');
        revalidatePath('/trash');
        return { success: true, count: result.modifiedCount };
    } catch (e) {
        console.error(e);
        return { error: 'Failed to bulk restore items.' };
    }
}

export async function permanentlyDeleteItemAction(restaurantId: number, productId: string) {
    if(!restaurantId || !productId) {
        return { error: 'Invalid ID.' };
    }
    const numericProductId = parseInt(productId, 10);
    if (isNaN(numericProductId)) {
        return { error: 'Invalid product ID format.' };
    }
    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');

        const imageDir = path.join(process.cwd(), 'public', 'images', String(restaurantId), 'foods');
        await findAndDeleteExistingImage(imageDir, productId);

        const result = await db.collection('restaurants').updateOne(
            { id: restaurantId },
            { $pull: { "menu.foods": { id: numericProductId } } }
        );

        if (result.modifiedCount === 0) {
            console.warn(`Could not find item ${numericProductId} in restaurant ${restaurantId} to permanently delete.`);
        }

        revalidatePath('/');
        revalidatePath('/trash');
        return { success: true };
    } catch (e) {
        console.error(e);
        return { error: 'Failed to permanently delete item.' };
    }
}


export async function updateMenuOrderAction(restaurantId: number, section: string, orderedIds: string[]) {
  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');

    const restaurant = await db.collection('restaurants').findOne({ id: restaurantId });

    if (!restaurant) {
      return { error: 'Restaurant not found.' };
    }
    
    const originalFoods = restaurant.menu.foods || [];
    
    const foodMap = new Map(originalFoods.map((food: any) => [String(food.id), food]));
    
    const allSections = [...new Map(originalFoods.map((f: any) => [f.section, f])).keys()];

    const newFoods: any[] = [];
    
    allSections.forEach(sectionName => {
      if (sectionName === section) {
        orderedIds.forEach(id => {
          const foodItem = foodMap.get(id);
          if (foodItem) {
            newFoods.push(foodItem);
            foodMap.delete(id);
          }
        });
      } else {
        const sectionItems = originalFoods.filter((f: any) => f.section === sectionName);
        newFoods.push(...sectionItems);
      }
    });

    await db.collection('restaurants').updateOne(
      { id: restaurantId },
      { $set: { "menu.foods": newFoods } }
    );

    revalidatePath('/');
    return { success: true };
  } catch (error) {
    console.error(error);
    return { error: 'Failed to update menu order.' };
  }
}

export async function updateSectionVisibilityAction(restaurantId: number, sectionName: string, visible: boolean, reason?: string, notes?: string) {
    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');

        const updateOperation: { [key: string]: any } = {};
        const setPayload: { [key: string]: any } = { 'menu.menu_sections.$.visible': visible };

        if (!visible && reason) {
            setPayload['menu.menu_sections.$.hide_reason'] = {
                reason,
                notes: notes || '',
                timestamp: new Date().toISOString(),
            };
            updateOperation['$set'] = setPayload;
        } else if (visible) {
            updateOperation['$set'] = setPayload;
            updateOperation['$unset'] = { 'menu.menu_sections.$.hide_reason': '' };
        } else {
            updateOperation['$set'] = setPayload;
        }

        const result = await db.collection('restaurants').updateOne(
            { id: restaurantId, 'menu.menu_sections.name': sectionName },
            updateOperation
        );

        if (result.matchedCount === 0) {
            const newSectionData: any = { name: sectionName, visible: visible };
            if (!visible && reason) {
                newSectionData.hide_reason = {
                    reason: reason,
                    notes: notes || '',
                    timestamp: new Date().toISOString(),
                };
            }
            await db.collection('restaurants').updateOne(
                { id: restaurantId },
                { $addToSet: { 'menu.menu_sections': newSectionData } }
            );
        }

        revalidatePath('/');
        return { success: true };

    } catch (e) {
        console.error('Failed to update section visibility:', e);
        return { error: 'Database operation failed.' };
    }
}

const UpdateChoiceGroupSchema = z.object({
  name: z.string().optional(),
  name_th: z.string().optional(),
  description: z.string().optional(),
  description_th: z.string().optional(),
  quantity_minimum: z.coerce.number().optional(),
  quantity_maximum: z.coerce.number().optional(),
});

export async function updateChoiceGroupAction(restaurantId: number, groupId: number, data: z.infer<typeof UpdateChoiceGroupSchema>) {
    const validatedFields = UpdateChoiceGroupSchema.safeParse(data);
    if (!validatedFields.success) {
        return { error: 'Invalid data.' };
    }

    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');

        const updateFields: { [key: string]: any } = {};
        for (const [key, value] of Object.entries(validatedFields.data)) {
            if (value !== undefined) {
                updateFields[`menu.toppings.${groupId}.${key}`] = value;
            }
        }
        
        if (Object.keys(updateFields).length === 0) {
            return { success: true };
        }

        await db.collection('restaurants').updateOne(
            { id: restaurantId },
            { $set: updateFields }
        );

        revalidatePath('/choice-groups');
        return { success: true };
    } catch (e) {
        console.error(e);
        return { error: 'Failed to update choice group.' };
    }
}

const UpdateChoiceGroupOptionSchema = z.object({
    name: z.string().optional(),
    name_th: z.string().optional(),
    price: z.coerce.number().optional(),
});

export async function updateChoiceGroupOptionAction(restaurantId: number, groupId: number, optionId: number, data: z.infer<typeof UpdateChoiceGroupOptionSchema>) {
    const validatedFields = UpdateChoiceGroupOptionSchema.safeParse(data);
    if (!validatedFields.success) {
        return { error: 'Invalid data.' };
    }

    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        
        const updateFields: { [key: string]: any } = {};
        for (const [key, value] of Object.entries(validatedFields.data)) {
            if (value !== undefined) {
                updateFields[`menu.toppings.${groupId}.options.$[opt].${key}`] = value;
            }
        }
        
        if (Object.keys(updateFields).length === 0) {
            return { success: true };
        }

        const result = await db.collection('restaurants').updateOne(
            { id: restaurantId },
            { $set: updateFields },
            { arrayFilters: [{ 'opt.id': optionId }] }
        );

        if (result.modifiedCount === 0) {
            console.warn(`Option ${optionId} in group ${groupId} for restaurant ${restaurantId} not updated. It might not exist or data was identical.`);
        }

        revalidatePath('/choice-groups');
        return { success: true };
    } catch (e) {
        console.error(e);
        return { error: 'Failed to update choice group option.' };
    }
}

export async function deleteChoiceGroupOptionAction(restaurantId: number, groupId: number, optionId: number) {
    if (!restaurantId || !groupId || !optionId) {
        return { error: 'Invalid IDs provided.' };
    }

    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');

        const restaurant = await db.collection('restaurants').findOne({ id: restaurantId }, { projection: { [`menu.toppings.${groupId}`]: 1 } });
        if (!restaurant || !restaurant.menu?.toppings?.[groupId]) {
            return { error: 'Group not found.' };
        }

        const group = restaurant.menu.toppings[groupId];
        if (group.options?.length <= 1) {
            return { error: 'Cannot delete the last option from a choice group.' };
        }

        const optionToDelete = group.options.find((opt: any) => opt.id === optionId);
        if (!optionToDelete) {
             return { error: 'Option not found to delete.' };
        }

        const result = await db.collection('restaurants').updateOne(
            { id: restaurantId },
            { $pull: { [`menu.toppings.${groupId}.options`]: { id: optionId } } }
        );

        if (result.modifiedCount === 0) {
            console.warn(`Option ${optionId} in group ${groupId} for restaurant ${restaurantId} not deleted. It might not exist.`);
        }

        revalidatePath('/choice-groups');
        return { success: true, deletedOption: optionToDelete };
    } catch (e) {
        console.error(e);
        return { error: 'Failed to delete choice group option.' };
    }
}

const ToppingOptionSchema = z.object({
  id: z.number(),
  product_id: z.number(),
  name: z.string(),
  name_th: z.string(),
  description: z.string(),
  description_th: z.string(),
  price: z.number(),
});

export async function addChoiceGroupOptionAction(restaurantId: number, groupId: number, optionData: ToppingOption) {
    const validatedFields = ToppingOptionSchema.safeParse(optionData);
    if (!validatedFields.success) {
        return { error: 'Invalid option data for restore.' };
    }

    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        await db.collection('restaurants').updateOne(
            { id: restaurantId },
            { $push: { [`menu.toppings.${groupId}.options`]: validatedFields.data } }
        );
        revalidatePath('/choice-groups');
        return { success: true };
    } catch (e) {
        console.error(e);
        return { error: 'Failed to restore choice group option.' };
    }
}


const ChoiceOptionInputSchema = z.object({
    id: z.number().optional(),
    name: z.string().min(1, 'Option name cannot be empty.'),
    name_th: z.string().optional().default(''),
    price: z.coerce.number().min(0, 'Price must be a positive number.'),
});

const ChoiceGroupFormSchema = z.object({
    id: z.number().optional(), // For edit mode
    name: z.string().min(1, 'Name is required.'),
    name_th: z.string().optional().default(''),
    description: z.string().optional().default(''),
    description_th: z.string().optional().default(''),
    isRequired: z.boolean().default(false),
    quantity_minimum: z.coerce.number().min(0),
    quantity_maximum: z.coerce.number().min(0),
    options: z.array(ChoiceOptionInputSchema).min(1, 'At least one option is required.'),
}).refine(data => data.quantity_maximum === 0 || data.quantity_maximum >= data.quantity_minimum, {
    message: "Max choices must be >= min choices (or 0 for unlimited).",
    path: ["quantity_maximum"],
});

export async function saveChoiceGroupAction(restaurantId: number, data: z.infer<typeof ChoiceGroupFormSchema>) {
    const validatedFields = ChoiceGroupFormSchema.safeParse(data);
    if (!validatedFields.success) {
        return { error: 'Invalid data.', details: validatedFields.error.flatten() };
    }

    const { id, isRequired, ...groupData } = validatedFields.data;
    const isEditMode = id !== undefined;

    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');

        const groupId = isEditMode ? id : Math.floor(1000 + Math.random() * 9000);

        const newOptions = groupData.options.map(opt => ({
            id: opt.id ?? Math.floor(Math.random() * 1000000000),
            product_id: 0,
            name: opt.name,
            name_th: opt.name_th || '',
            description: '',
            description_th: '',
            price: opt.price,
        }));
        
        const newGroupPayload = {
            id: groupId,
            name: groupData.name,
            name_th: groupData.name_th,
            description: groupData.description,
            description_th: groupData.description_th,
            quantity_minimum: isRequired ? 1 : groupData.quantity_minimum,
            quantity_maximum: isRequired ? 1 : groupData.quantity_maximum,
            options: newOptions,
        };

        await db.collection('restaurants').updateOne(
            { id: restaurantId },
            { $set: { [`menu.toppings.${groupId}`]: newGroupPayload } }
        );
        
        revalidatePath('/');
        return { success: true, newId: groupId };
    } catch (e) {
        console.error(e);
        return { error: `Failed to ${isEditMode ? 'update' : 'create'} choice group.` };
    }
}

export async function deleteChoiceGroupAction(restaurantId: number, groupId: number) {
    if (!groupId) {
        return { error: 'Invalid Group ID.' };
    }
    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');

        await db.collection('restaurants').updateOne(
            { id: restaurantId },
            { $set: { [`menu.toppings.${groupId}.deletedAt`]: new Date().toISOString() } }
        );

        revalidatePath('/');
        return { success: true };
    } catch (e) {
        console.error(e);
        return { error: 'Failed to delete choice group.' };
    }
}

export async function restoreChoiceGroupAction(restaurantId: number, groupId: number) {
    if (!groupId) {
        return { error: 'Invalid Group ID.' };
    }
    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');

        const restaurant = await db.collection('restaurants').findOne({ id: restaurantId }, { projection: { 'menu.toppings': 1 } });
        if (!restaurant) {
            return { error: 'Restaurant not found.' };
        }
        
        const groupToRestore = Object.values(restaurant.menu.toppings || {}).find((g: any) => g.id === groupId);
        if (!groupToRestore) {
            return { error: 'Group to restore not found.' };
        }

        const conflict = Object.values(restaurant.menu.toppings || {}).find((g: any) => !g.deletedAt && g.name === (groupToRestore as any).name);
        if (conflict) {
            return { error: `Cannot restore "${(groupToRestore as any).name}". An active group with this name already exists.` };
        }

        await db.collection('restaurants').updateOne(
            { id: restaurantId },
            { $unset: { [`menu.toppings.${groupId}.deletedAt`]: "" } }
        );

        revalidatePath('/');
        return { success: true };
    } catch (e) {
        console.error(e);
        return { error: 'Failed to restore choice group.' };
    }
}

export async function permanentlyDeleteChoiceGroupAction(restaurantId: number, groupId: number) {
    if (!groupId) {
        return { error: 'Invalid Group ID.' };
    }
    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');

        await db.collection('restaurants').updateOne(
            { id: restaurantId },
            { $unset: { [`menu.toppings.${groupId}`]: "" } }
        );

        revalidatePath('/');
        return { success: true };
    } catch (e) {
        console.error(e);
        return { error: 'Failed to permanently delete choice group.' };
    }
}

export async function bulkDeleteChoiceGroupsAction(restaurantId: number, groupIds: number[]) {
    if (!restaurantId || !groupIds || groupIds.length === 0) {
        return { error: 'Invalid IDs provided.' };
    }

    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');

        const updatePayload: { [key: string]: any } = {};
        const now = new Date().toISOString();
        for (const groupId of groupIds) {
            updatePayload[`menu.toppings.${groupId}.deletedAt`] = now;
        }

        const result = await db.collection('restaurants').updateOne(
            { id: restaurantId },
            { $set: updatePayload }
        );

        revalidatePath('/');
        return { success: true, count: groupIds.length };
    } catch (e) {
        console.error(e);
        return { error: 'Failed to bulk delete choice groups.' };
    }
}

export async function bulkRestoreChoiceGroupsAction(restaurantId: number, groupIds: number[]) {
    if (!restaurantId || !groupIds || groupIds.length === 0) {
        return { error: 'Invalid IDs provided for restore.' };
    }

    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');

        const unsetPayload: { [key: string]: string } = {};
        for (const groupId of groupIds) {
            unsetPayload[`menu.toppings.${groupId}.deletedAt`] = "";
        }

        await db.collection('restaurants').updateOne(
            { id: restaurantId },
            { $unset: unsetPayload }
        );
        
        revalidatePath('/');
        return { success: true, count: groupIds.length };
    } catch (e) {
        console.error(e);
        return { error: 'Failed to bulk restore choice groups.' };
    }
}

export async function getRestaurantListAction() {
    const restaurants = await getRestaurants();
    return JSON.parse(JSON.stringify(restaurants));
}

export async function getRestaurantChoiceGroupsAction(id: number) {
    const data = await getRestaurantChoiceGroups(id);
    return data ? JSON.parse(JSON.stringify(data.menu.toppings)) : null;
}

export async function getDeletedDataAction(id: number) {
    const data = await getDeletedData(id);
    return data ? JSON.parse(JSON.stringify(data)) : null;
}

export async function searchRestaurantsAction(query: string) {
    const restaurants = await searchRestaurants(query);
    return JSON.parse(JSON.stringify(restaurants));
}

export async function getRestaurantHeaderDataAction(id: number) {
    const data = await getRestaurantHeaderData(id);
    return data ? JSON.parse(JSON.stringify(data)) : null;
}


const ScheduleSchema = z.object({
  opening_time: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM format."),
  closing_time: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM format."),
});

const OpeningTimesFormSchema = z.object({
  schedules: z.array(ScheduleSchema).length(14, "There must be exactly 14 schedule entries."),
});

export async function updateOpeningTimesAction(restaurantId: number, data: z.infer<typeof OpeningTimesFormSchema>) {
    const validatedFields = OpeningTimesFormSchema.safeParse(data);
    if (!validatedFields.success) {
        return { error: 'Invalid data provided.', details: validatedFields.error.flatten() };
    }

    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');

        const result = await db.collection('restaurants').updateOne(
            { id: restaurantId },
            { $set: { schedules: validatedFields.data.schedules } }
        );

        if (result.modifiedCount === 0) {
            // This can happen if the data is identical, which is not an error.
        }
        
        revalidatePath('/');
        return { success: true };
    } catch (e) {
        console.error(e);
        return { error: 'Failed to update opening times.' };
    }
}

const ChoiceGroupImportSchema = z.object({
    group_name: z.string(),
    group_name_th: z.string().optional(),
    group_description: z.string().optional(),
    group_description_th: z.string().optional(),
    quantity_minimum: z.number(),
    quantity_maximum: z.number(),
    options: z.array(z.object({
        option_name: z.string(),
        option_name_th: z.string().optional(),
        option_price: z.number(),
    })),
});

const normalizeName = (name: string | undefined): string => {
  if (!name) return '';
  return name.replace(/\s+/g, ' ').trim().toLowerCase();
};

export async function importChoiceGroupsAction(
    restaurantId: number, 
    data: z.infer<typeof ChoiceGroupImportSchema>[], 
    options: { wipeData?: boolean, overwriteTrashed?: string[] } = {}
) {
    const validatedFields = z.array(ChoiceGroupImportSchema).safeParse(data);
    if (!validatedFields.success) {
        return { error: 'Invalid data format received for choice groups.' };
    }

    const { wipeData = false, overwriteTrashed = [] } = options;

    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        let restaurant = await db.collection('restaurants').findOne({ id: restaurantId }, { projection: { 'menu.toppings': 1 } });
        if (!restaurant) return { error: 'Restaurant not found.' };

        const importedGroupNames = new Set(validatedFields.data.map(g => normalizeName(g.group_name)));
        
        if (!wipeData) {
            const allExistingGroups = Object.values(restaurant.menu.toppings || {});
            const activeConflicts = allExistingGroups.filter((g: any) => !g.deletedAt && importedGroupNames.has(normalizeName(g.name))).map((g: any) => g.name);
            if (activeConflicts.length > 0) {
                return { error: `Cannot import. The following active groups already exist: ${activeConflicts.join(', ')}. Please rename them in your CSV or use the Wipe & Replace option.` };
            }
            const trashedConflicts = allExistingGroups.filter((g: any) => g.deletedAt && importedGroupNames.has(normalizeName(g.name))).map((g: any) => g.name);
            const unhandledTrashedConflicts = trashedConflicts.filter(name => !overwriteTrashed.includes(name));

            if (unhandledTrashedConflicts.length > 0) {
                return { success: false, conflicts: { trashed: unhandledTrashedConflicts } };
            }
        }
        
        if (overwriteTrashed.length > 0) {
            const unsetPayload: { [key: string]: string } = {};
            const restaurantToppings = restaurant.menu.toppings || {};
            for (const groupName of overwriteTrashed) {
                const groupId = Object.keys(restaurantToppings).find(key => normalizeName(restaurantToppings[key].name) === normalizeName(groupName) && restaurantToppings[key].deletedAt);
                if (groupId) unsetPayload[`menu.toppings.${groupId}`] = "";
            }
            if (Object.keys(unsetPayload).length > 0) {
                await db.collection('restaurants').updateOne({ id: restaurantId }, { $unset: unsetPayload });
                restaurant = await db.collection('restaurants').findOne({ id: restaurantId }, { projection: { 'menu.toppings': 1 } });
                if (!restaurant) return { error: 'Restaurant re-fetch failed.' };
            }
        }

        const updatePayload: { [key: string]: any } = {};
        let wipedCount = 0;
        if (wipeData) {
            const now = new Date().toISOString();
            const toppings = restaurant.menu.toppings || {};
            for (const groupId in toppings) {
                if (toppings[groupId] && !toppings[groupId].deletedAt) {
                    updatePayload[`menu.toppings.${groupId}.deletedAt`] = now;
                    wipedCount++;
                }
            }
        }
        
        const finalExistingGroupNames = new Set(Object.values(restaurant.menu.toppings || {}).filter((g: any) => !g.deletedAt).map((g: any) => normalizeName(g.name)));
        const groupsToImport = validatedFields.data.filter(g => !finalExistingGroupNames.has(normalizeName(g.group_name)));

        for (const group of groupsToImport) {
             const groupId = Math.floor(100000 + Math.random() * 900000);
            const newOptions = group.options.map(opt => ({
                id: Math.floor(Math.random() * 1000000000), product_id: 0, name: opt.option_name,
                name_th: opt.option_name_th || '', description: '', description_th: '', price: opt.option_price,
            }));
            updatePayload[`menu.toppings.${groupId}`] = {
                id: groupId, name: group.group_name, name_th: group.group_name_th || '',
                description: group.group_description || '', description_th: group.group_description_th || '',
                quantity_minimum: group.quantity_minimum, quantity_maximum: group.quantity_maximum, options: newOptions,
            };
        }

        if (Object.keys(updatePayload).length > 0) {
            await db.collection('restaurants').updateOne({ id: restaurantId }, { $set: updatePayload });
        }
        
        revalidatePath('/');
        return { success: true, count: groupsToImport.length, wipedCount };

    } catch (e) {
        console.error(e);
        return { error: 'An unexpected error occurred during import.' };
    }
}

const MenuItemImportSchema = z.object({
  item_name: z.string().min(1),
  item_name_th: z.string().optional(),
  item_description: z.string().optional(),
  item_description_th: z.string().optional(),
  section: z.string().min(1),
  image_url: z.string().url().or(z.literal('')).optional(),
  variations: z.array(z.object({
    name: z.string().min(1),
    price: z.number().min(0),
  })).min(1),
  choice_groups: z.string().optional(),
});
type MenuItemImportData = z.infer<typeof MenuItemImportSchema>;

export async function importMenuItemsAction(
    restaurantId: number,
    menuData: MenuItemImportData[],
    choiceData: z.infer<typeof ChoiceGroupImportSchema>[],
    options: { wipeData?: boolean, duplicateHandling?: 'overwrite' | 'skip' } = {}
) {
    const { wipeData = false, duplicateHandling = 'overwrite' } = options;

    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        const restaurantsCollection = db.collection('restaurants');

        // First, process and update choice groups
        const choiceResult = await importChoiceGroupsAction(restaurantId, choiceData, { wipeData });
        if (choiceResult.error) return choiceResult;
        
        // Then, process menu items
        const restaurant = await restaurantsCollection.findOne({ id: restaurantId }, { projection: { 'menu.foods': 1, 'menu.toppings': 1 } });
        if (!restaurant) return { error: 'Restaurant not found after choice group import.' };
        
        const choiceGroupMap = new Map<string, number>();
        Object.values(restaurant.menu.toppings || {}).forEach((g: any) => {
            if (g && g.name && !g.deletedAt) {
                choiceGroupMap.set(normalizeName(g.name), g.id);
            }
        });
        
        const missingGroups = new Set<string>();
        menuData.forEach(item => {
            (item.choice_groups || '').split('|').forEach(rawName => {
                const name = rawName.trim();
                if (name && !choiceGroupMap.has(normalizeName(name))) {
                    missingGroups.add(name);
                }
            });
        });

        if (missingGroups.size > 0) {
            const missingGroupsArray = Array.from(missingGroups).map(name => `"${name}"`);
            const formattedList = new Intl.ListFormat('en').format(missingGroupsArray);
            return {
                error: `Menu Import Failed: The following choice groups were not found: ${formattedList}. Please import them first or correct the names in your file.`
            };
        }

        let createdCount = 0;
        let updatedCount = 0;
        let skippedCount = 0;
        
        const foodsFromCsv = menuData.map((item) => {
            const itemId = Math.floor(Math.random() * 1000000000);
            
            const topping_ids = (item.choice_groups || '')
                .split('|')
                .map(name => normalizeName(name.trim()))
                .filter(Boolean)
                .map(name => choiceGroupMap.get(name))
                .filter((id): id is number => id !== undefined);

            const newVariations = item.variations.map(v => ({
                id: Math.floor(Math.random() * 1000000000), name: v.name, price: v.price,
                price_before_discount: v.price, code: new ObjectId().toString(), remote_code: '',
                container_price: 0, topping_ids, topping_properties: [],
                unit_pricing: null, total_price: 0, dietary_attributes: {}
            }));
            
            return {
                id: itemId,
                restaurant_url: '',
                section: item.section,
                food_name: item.item_name,
                description: item.item_description || '',
                food_image_filename: '',
                food_image_url: item.image_url || '',
                variations: newVariations,
                section_th: item.section,
                food_name_th: item.item_name_th || '',
                description_th: item.item_description_th || '',
            };
        });

        let finalFoodList;
        if (wipeData) {
            finalFoodList = foodsFromCsv;
            createdCount = foodsFromCsv.length;
        } else {
            const newFoodMap = new Map(foodsFromCsv.map(f => [normalizeName(f.food_name), f]));
            const existingFoods = (restaurant.menu.foods || []).filter((food: any) => !food.deletedAt && food.food_name);
            
            finalFoodList = existingFoods.map((existingFood: any) => {
                const normalizedName = normalizeName(existingFood.food_name);
                if (newFoodMap.has(normalizedName)) {
                    if (duplicateHandling === 'overwrite') {
                        updatedCount++;
                        const updatedFoodData = newFoodMap.get(normalizedName)!;
                        newFoodMap.delete(normalizedName);
                        return { ...existingFood, ...updatedFoodData, id: existingFood.id };
                    } else { // skip
                        skippedCount++;
                        newFoodMap.delete(normalizedName);
                        return existingFood;
                    }
                }
                return existingFood;
            });
            
            finalFoodList.push(...Array.from(newFoodMap.values()));
            createdCount = newFoodMap.size;
        }

        await db.collection('restaurants').updateOne(
            { id: restaurantId },
            { $set: { "menu.foods": finalFoodList } }
        );

        revalidatePath('/');
        return { success: true, created: createdCount, updated: updatedCount, skipped: skippedCount, wiped: wipeData };

    } catch (e) {
        console.error(e);
        return { error: 'An unexpected error occurred during menu import.' };
    }
}

export async function bulkDeleteChoiceGroupOptionsAction(restaurantId: number, groupId: number, optionIds: number[]) {
    if (!restaurantId || !groupId || !optionIds || optionIds.length === 0) {
        return { error: 'Invalid IDs provided.' };
    }

    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');

        const restaurant = await db.collection('restaurants').findOne({ id: restaurantId }, { projection: { [`menu.toppings.${groupId}`]: 1 } });
        if (!restaurant || !restaurant.menu?.toppings?.[groupId]) {
            return { error: 'Group not found.' };
        }

        const group = restaurant.menu.toppings[groupId];
        if (group.options?.length - optionIds.length < 1) {
            return { error: 'Cannot delete all options from a choice group.' };
        }

        const optionsToDelete = group.options.filter((opt: any) => optionIds.includes(opt.id));
        if (optionsToDelete.length !== optionIds.length) {
            console.warn('Some options to delete were not found.');
        }

        const result = await db.collection('restaurants').updateOne(
            { id: restaurantId },
            { $pull: { [`menu.toppings.${groupId}.options`]: { id: { $in: optionIds } } } }
        );

        if (result.modifiedCount === 0) {
            console.warn(`No options were deleted. They may not have existed.`);
        }

        revalidatePath('/choice-groups');
        return { success: true, count: optionsToDelete.length, deletedOptions: optionsToDelete };
    } catch (e) {
        console.error(e);
        return { error: 'Failed to bulk delete choice group options.' };
    }
}


export async function bulkRestoreChoiceGroupOptionsAction(restaurantId: number, groupId: number, options: ToppingOption[]) {
    if (!restaurantId || !groupId || !options || options.length === 0) {
        return { error: 'Invalid data for restore.' };
    }
    
    if (!options.every(opt => typeof opt.id === 'number' && typeof opt.name === 'string')) {
         return { error: 'Invalid option data for restore.' };
    }

    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        await db.collection('restaurants').updateOne(
            { id: restaurantId },
            { $push: { [`menu.toppings.${groupId}.options`]: { $each: options } } }
        );
        revalidatePath('/choice-groups');
        return { success: true };
    } catch (e) {
        console.error(e);
        return { error: 'Failed to bulk restore choice group options.' };
    }
}

export async function bulkUpdateItemPricesAction(
    restaurantId: number,
    itemIds: string[],
    adjustment: { type: 'increase' | 'decrease'; valueType: 'fixed' | 'percentage'; amount: number }
) {
    if (!itemIds || itemIds.length === 0) {
        return { error: 'No items selected.' };
    }
    const numericItemIds = itemIds.map(id => parseInt(id, 10));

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
                originalItems.push({ itemId: food.id, variations: JSON.parse(JSON.stringify(food.variations)) });

                const newVariations = food.variations.map((variation: any) => {
                    let newPrice = variation.price;
                    if (adjustment.valueType === 'fixed') {
                        newPrice = adjustment.type === 'increase' ? newPrice + adjustment.amount : newPrice - adjustment.amount;
                    } else { // percentage
                        const multiplier = 1 + (adjustment.type === 'increase' ? adjustment.amount / 100 : -adjustment.amount / 100);
                        newPrice *= multiplier;
                    }
                    
                    newPrice = Math.max(0, Math.round(newPrice * 100) / 100);

                    return { ...variation, price: newPrice };
                });
                return { ...food, variations: newVariations };
            }
            return food;
        });

        await db.collection('restaurants').updateOne(
          { id: restaurantId },
          { $set: { "menu.foods": foodsToUpdate } }
        );

        revalidatePath('/');
        return { success: true, originalItems };
    } catch (e) {
        console.error(e);
        return { error: 'Failed to bulk update prices.' };
    }
}

export async function bulkRestoreItemPricesAction(restaurantId: number, originalItems: { itemId: number; variations: any[] }[]) {
    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        
        const restaurant = await db.collection('restaurants').findOne({ id: restaurantId });
        if (!restaurant) {
          return { error: 'Restaurant not found for undo.' };
        }

        const originalItemsMap = new Map(originalItems.map(item => [item.itemId, item.variations]));

        const foodsToRestore = restaurant.menu.foods.map((food: any) => {
            if (originalItemsMap.has(food.id)) {
                return { ...food, variations: originalItemsMap.get(food.id) };
            }
            return food;
        });

        await db.collection('restaurants').updateOne(
          { id: restaurantId },
          { $set: { "menu.foods": foodsToRestore } }
        );
        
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
    const numericItemIds = itemIds.map(id => parseInt(id, 10));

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

        await db.collection('restaurants').updateOne(
          { id: restaurantId },
          { $set: { "menu.foods": foodsToUpdate } }
        );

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

        const originalItemsMap = new Map(originalItems.map(item => [parseInt(item.itemId, 10), item.sectionId]));

        const foodsToRestore = restaurant.menu.foods.map((food: any) => {
            if (originalItemsMap.has(food.id)) {
                const oldSectionId = originalItemsMap.get(food.id)!;
                return { ...food, section: oldSectionId, section_th: oldSectionId };
            }
            return food;
        });

        await db.collection('restaurants').updateOne(
          { id: restaurantId },
          { $set: { "menu.foods": foodsToRestore } }
        );
        
        revalidatePath('/');
        return { success: true };
    } catch (e) {
        console.error(e);
        return { error: 'Failed to restore item sections.' };
    }
}

export async function saveTranslationsAction(updatedTranslations: Record<string, any>) {
    try {
        const filePath = path.join(process.cwd(), 'src/lib/translations.json');
        
        const sortedTranslations: Record<string, any> = {};
        Object.keys(updatedTranslations).sort().forEach(key => {
            sortedTranslations[key] = updatedTranslations[key];
        });
        
        await fs.writeFile(filePath, JSON.stringify(sortedTranslations, null, 2), 'utf-8');
        
        revalidatePath('/', 'layout');
        return { success: true };
    } catch (e) {
        console.error('Failed to save translations:', e);
        return { error: 'Failed to write to translations file.' };
    }
}

export async function saveImportUrlAction(restaurantId: number, urlType: 'menu' | 'choiceGroup' | 'translation', url: string) {
    if (!restaurantId || !urlType) {
        return { error: 'Invalid data provided.' };
    }
    
    const trimmedUrl = url.trim();

    if (!trimmedUrl) {
        return { error: 'URL cannot be blank.' };
    }
    
    try {
        new URL(trimmedUrl);
    } catch (_) {
        return { error: 'Invalid URL format. Please provide a full URL including http/https.' };
    }
    
    return updateRestaurantSettingsAction(restaurantId, {
        [`${urlType}ImportUrl`]: trimmedUrl,
    } as any);
}

const TranslationImportRowSchema = z.object({
    key: z.string().min(1),
    en: z.string(),
    th: z.string(),
});

export async function importTranslationsAction(data: z.infer<typeof TranslationImportRowSchema>[]) {
    const validatedData = z.array(TranslationImportRowSchema).safeParse(data);
    if (!validatedData.success) {
        return { error: 'Invalid data format passed to server action.' };
    }

    const newTranslations: Record<string, { en: string; th: string }> = {};
    for (const row of validatedData.data) {
        newTranslations[row.key] = {
            en: row.en,
            th: row.th,
        };
    }

    try {
        const filePath = path.join(process.cwd(), 'src/lib/translations.json');
        
        const sortedTranslations: Record<string, any> = {};
        Object.keys(newTranslations).sort().forEach(key => {
            sortedTranslations[key] = newTranslations[key];
        });
        
        await fs.writeFile(filePath, JSON.stringify(sortedTranslations, null, 2), 'utf-8');
        
        revalidatePath('/', 'layout');
        return { success: true, count: validatedData.data.length };
    } catch (e) {
        console.error('Failed to import translations:', e);
        return { error: 'Failed to write to translations file during import.' };
    }
}

const RestaurantSettingsSchema = z.object({
  restaurant_name: z.string().min(1, 'Restaurant name is required.').optional(),
  restaurant_name_th: z.string().optional(),
  contactName: z.string().optional(),
  contact_email: z.string().email('Invalid email address.').or(z.literal('')).optional(),
  phone_number: z.string().optional(),
  street_address: z.string().optional(),
  street_address_th: z.string().optional(),
  city: z.string().optional(),
  city_th: z.string().optional(),
  postal_code: z.string().optional(),
  cuisine: z.string().optional(),
  cuisine_th: z.string().optional(),
  menuImportUrl: z.string().url('Invalid URL.').or(z.literal('')).optional(),
  choiceGroupImportUrl: z.string().url('Invalid URL.').or(z.literal('')).optional(),
  translationsImportUrl: z.string().url('Invalid URL.').or(z.literal('')).optional(),
});

export async function updateRestaurantSettingsAction(restaurantId: number, data: z.infer<typeof RestaurantSettingsSchema>) {
    const validatedFields = RestaurantSettingsSchema.safeParse(data);
    if (!validatedFields.success) {
        return { error: 'Invalid data provided.', details: validatedFields.error.flatten() };
    }

    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        
        const { contactName, contact_email, ...rootData } = validatedFields.data;
        
        const updatePayload: { [key: string]: any } = {};

        // Handle root-level fields
        for (const [key, value] of Object.entries(rootData)) {
            if (value !== undefined) {
                updatePayload[key] = value;
            }
        }
        
        // Handle nested clientDetails fields
        if (contactName !== undefined) {
            updatePayload['clientDetails.contactName'] = contactName;
        }
        if (contact_email !== undefined) {
            updatePayload['clientDetails.contactEmail'] = contact_email;
        }

        if (Object.keys(updatePayload).length === 0) {
            return { success: true, message: "No settings to update." };
        }
        
        const result = await db.collection('restaurants').updateOne(
            { id: restaurantId },
            { $set: updatePayload }
        );

        if (result.matchedCount === 0) {
            return { error: 'Restaurant not found.' };
        }

        revalidatePath('/');
        return { success: true };
    } catch (e) {
        console.error('Failed to update settings:', e);
        return { error: 'Database operation failed.' };
    }
}

async function parseCsvFromUrl(url: string): Promise<{ error?: string, data?: any[] }> {
    try {
        const response = await fetch(url, { cache: 'no-store' });
        if (!response.ok) {
            return { error: `Could not fetch the URL. Status: ${response.status} ${response.statusText}.` };
        }
        const contentType = response.headers.get('content-type');
        if (!contentType || !contentType.includes('text/csv')) {
            return { error: "The provided URL does not point to a valid CSV file. Please ensure the link ends with `output=csv`." };
        }
        const csvText = await response.text();
        return new Promise((resolve) => {
            parse(csvText, {
                header: true,
                skipEmptyLines: true,
                complete: (results) => resolve({ data: results.data }),
                error: (err) => resolve({ error: `Error parsing CSV from URL: ${err.message}` }),
            });
        });
    } catch (e: any) {
        return { error: `Failed to fetch from URL: ${e.message}` };
    }
}

function processMenuImportData(rawData: any[]): { error?: string, data?: MenuItemImportData[] } {
    if (!rawData || rawData.length === 0 || typeof rawData[0] !== 'object' || rawData[0] === null) {
        return { error: 'The CSV file appears to be empty or invalid.' };
    }

    const requiredHeaders = ['Dish No', 'item_name', 'section', 'price'];
    const headers = Object.keys(rawData[0]);
    if (!requiredHeaders.every(h => headers.includes(h))) {
        return { error: `CSV is missing required headers: ${requiredHeaders.join(', ')}.` };
    }
    
    const itemsByDishNo = new Map<string, any[]>();
    for (const row of rawData) {
        const dishNo = row['Dish No'];
        if (!dishNo || String(dishNo).trim() === '') continue;

        if (!itemsByDishNo.has(dishNo)) {
            itemsByDishNo.set(dishNo, []);
        }
        itemsByDishNo.get(dishNo)!.push(row);
    }
    
    const finalItems: MenuItemImportData[] = [];
    for (const [dishNo, rows] of itemsByDishNo.entries()) {
        const firstRow = rows[0];
        
        const baseItemName = (firstRow.item_name || '').replace(/\s*\([^)]*\)\s*$/, '').trim();
        const baseItemNameTh = (firstRow.item_name_th || '').replace(/\s*\([^)]*\)\s*$/, '').trim();

        if (!baseItemName) {
            console.warn(`Skipping Dish No ${dishNo} due to missing base item name.`);
            continue;
        }

        const variations = rows.map(row => {
            const variationMatch = (row.item_name || '').match(/\(([^)]+)\)/);
            const variationName = variationMatch ? variationMatch[1].trim() : 'Regular';
            return {
                name: variationName,
                price: parseFloat(row.price)
            };
        }).filter(v => v.name && !isNaN(v.price));

        if (variations.length === 0) {
            console.warn(`Skipping Dish No ${dishNo} due to no valid variations.`);
            continue;
        };

        finalItems.push({
            item_name: baseItemName,
            item_name_th: baseItemNameTh,
            item_description: firstRow.item_description || '',
            item_description_th: firstRow.item_description_th || '',
            section: firstRow.section,
            image_url: firstRow.image_url || '',
            variations: variations,
            choice_groups: firstRow.choice_groups || '',
        });
    }
    
    if (finalItems.length === 0) {
        return { error: "No valid menu items could be extracted. Check 'Dish No' and 'price' columns." };
    }

    return { data: finalItems };
}

function processChoiceGroupImportData(rawData: any[]): { error?: string; data?: z.infer<typeof ChoiceGroupImportSchema>[] } {
    if (!rawData || rawData.length === 0) {
        return { error: 'CSV file for choice groups is empty or invalid.' };
    }
    const requiredHeaders = ['group_name', 'quantity_minimum', 'quantity_maximum', 'option_name', 'option_price'];
    const headers = Object.keys(rawData[0]);
    if (!requiredHeaders.every(h => headers.includes(h))) {
        return { error: `Choice group CSV is missing required headers. Required: ${requiredHeaders.join(', ')}` };
    }

    const groupsMap = new Map<string, z.infer<typeof ChoiceGroupImportSchema>>();

    for (const row of rawData) {
        if (!row.group_name) continue;

        if (!groupsMap.has(row.group_name)) {
            groupsMap.set(row.group_name, {
                group_name: row.group_name,
                group_name_th: row.group_name_th || '',
                group_description: row.group_description || '',
                group_description_th: row.group_description_th || '',
                quantity_minimum: parseInt(row.quantity_minimum, 10) || 1,
                quantity_maximum: parseInt(row.quantity_maximum, 10) || 1,
                options: [],
            });
        }

        const group = groupsMap.get(row.group_name)!;
        if (row.option_name) {
             group.options.push({
                option_name: row.option_name,
                option_name_th: row.option_name_th || '',
                option_price: parseFloat(row.option_price) || 0,
            });
        }
    }

    const finalData = Array.from(groupsMap.values());
    if (finalData.length === 0) {
        return { error: 'No valid group data found in the choice group CSV.' };
    }
    return { data: finalData };
}

export async function refreshAllFromSheetsAction(restaurantId: number) {
    try {
        const restaurantDetails = await getRestaurantHeaderData(restaurantId);
        if (!restaurantDetails) {
            return { errors: ['Restaurant not found.'] };
        }
        
        const { menuImportUrl, choiceGroupImportUrl } = restaurantDetails;
        
        if (!menuImportUrl && !choiceGroupImportUrl) {
            return { errors: ['No import URLs are configured in Settings.'] };
        }
        
        const errors: string[] = [];
        let menuStatus = "Not attempted.";
        let choiceStatus = "Not attempted.";
        let choiceData: z.infer<typeof ChoiceGroupImportSchema>[] = [];

        // Import Choice Groups FIRST
        if (choiceGroupImportUrl) {
            const choiceCsv = await parseCsvFromUrl(choiceGroupImportUrl);
            if (choiceCsv.error || !choiceCsv.data) {
                errors.push(`Choice Group Import Failed: ${choiceCsv.error || 'No data found'}`);
            } else {
                const processedChoiceData = processChoiceGroupImportData(choiceCsv.data);
                if (processedChoiceData.error || !processedChoiceData.data) {
                    errors.push(`Choice Group Import Failed: ${processedChoiceData.error || 'Processing resulted in no data'}`);
                } else {
                    choiceData = processedChoiceData.data; // Store for menu import
                    const choiceResult = await importChoiceGroupsAction(restaurantId, choiceData, { wipeData: true });
                    if (choiceResult?.error) {
                        errors.push(`Choice Group Import Failed: ${choiceResult.error}`);
                    } else {
                        choiceStatus = `Success (${choiceResult.count} groups imported).`;
                    }
                }
            }
        }

        // Then Import Menu
        if (menuImportUrl) {
            const menuCsv = await parseCsvFromUrl(menuImportUrl);
            if (menuCsv.error || !menuCsv.data) {
                errors.push(`Menu Import Failed: ${menuCsv.error || 'No data found'}`);
            } else {
                const processingResult = processMenuImportData(menuCsv.data);
                if (processingResult.error || !processingResult.data) {
                    errors.push(`Menu Import Failed: ${processingResult.error || 'Processing resulted in no data.'}`);
                } else {
                    const menuResult = await importMenuItemsAction(restaurantId, processingResult.data, choiceData, { wipeData: true });
                    if (menuResult?.error) {
                        errors.push(menuResult.error);
                    } else {
                        menuStatus = `Success (${menuResult.created} items imported).`;
                    }
                }
            }
        }

        revalidatePath('/');
        
        if (errors.length > 0) {
            return { success: false, menuStatus, choiceStatus, errors };
        }
        return { success: true, menuStatus, choiceStatus };

    } catch (e: any) {
        console.error('Refresh from sheets failed:', e);
        return { errors: [e.message || 'An unexpected error occurred during refresh.'] };
    }
}

export async function loginAction(formData: FormData) {
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;
  const redirectToPath = formData.get('redirect_to') as string;

  const mongo = await clientPromise;
  const db = mongo.db('Deegwa');
  const usersCollection = db.collection('users');

  let user = await usersCollection.findOne({ email });

  if (!user && email === 'admin@menuaid.com' && password === 'password123') {
    const hashedPassword = await bcrypt.hash(password, 10);
    const result = await usersCollection.insertOne({
      email: 'admin@menuaid.com',
      password: hashedPassword,
      name: 'Admin',
      role: 'admin',
      createdAt: new Date(),
    });
    user = await usersCollection.findOne({ _id: result.insertedId });
  }

  if (user && (await bcrypt.compare(password, user.password))) {
    
    if (user.role === 'client') {
        const restaurant = await db.collection('restaurants').findOne({ id: user.restaurantId });
        if (!restaurant?.clientDetails?.isApproved) {
            return redirect('/login?status=pending_approval');
        }
    }
    
    const session = await getIronSession<SessionData>(cookies(), sessionOptions);
    session.isLoggedIn = true;
    session.username = user.name;
    session.role = user.role as 'admin' | 'client';
    session.restaurantId = user.restaurantId;
    await session.save();
    
    let finalRedirectTo = redirectToPath && !redirectToPath.startsWith('/login') ? redirectToPath : '/admin';
    if (user.role === 'client' && user.restaurantId) {
        finalRedirectTo = `/?restaurant_id=${user.restaurantId}`;
    }

    return redirect(finalRedirectTo);
  }

  return redirect('/login');
}

export async function logoutAction() {
  const session = await getIronSession<SessionData>(cookies(), sessionOptions);
  session.destroy();
  redirect('/login');
}

const OnboardingFormSchema = z.object({
    contactName: z.string().min(1, 'Contact name is required.'),
    contactEmail: z.string().email('Please enter a valid email.'),
    isLive: z.boolean().default(false),
    subscription: z.object({
        amount: z.coerce.number().min(0, 'Amount must be positive.'),
        frequency: z.enum(['monthly', 'annual']),
        lengthInMonths: z.coerce.number().int().min(1, 'Subscription must be at least 1 month.'),
    })
});

type OnboardingFormValues = z.infer<typeof OnboardingFormSchema>;

export async function onboardClientAction(restaurantId: number, data: OnboardingFormValues) {
    const validatedFields = OnboardingFormSchema.safeParse(data);
    if (!validatedFields.success) {
        return { error: 'Invalid data provided.' };
    }

    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        
        const clientDetailsPayload = { ...validatedFields.data, isApproved: true };

        const result = await db.collection('restaurants').updateOne(
            { id: restaurantId },
            { $set: { clientDetails: clientDetailsPayload } }
        );

        if (result.matchedCount === 0) {
            return { error: 'Restaurant not found to onboard.' };
        }

        revalidatePath('/admin');
        return { success: true };
    } catch (e) {
        console.error(e);
        return { error: 'Failed to onboard client.' };
    }
}

const UpdateClientDetailsSchema = z.object({
    contactName: z.string(),
    contactEmail: z.string().email(),
    isLive: z.boolean(),
    isApproved: z.boolean(),
    subscription: z.object({
        amount: z.coerce.number(),
        frequency: z.enum(['monthly', 'annual']),
        lengthInMonths: z.coerce.number().int(),
    })
}).deepPartial();

export async function updateClientDetailsAction(restaurantId: number, data: z.infer<typeof UpdateClientDetailsSchema>) {
    const validatedFields = UpdateClientDetailsSchema.safeParse(data);
    if (!validatedFields.success) {
        return { error: 'Invalid data provided.' };
    }

    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');

        const updateFields: { [key: string]: any } = {};
        for (const [key, value] of Object.entries(validatedFields.data)) {
            if (value !== undefined) {
                if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
                    for (const [subKey, subValue] of Object.entries(value)) {
                         if (subValue !== undefined) {
                             updateFields[`clientDetails.${key}.${subKey}`] = subValue;
                         }
                    }
                } else {
                    updateFields[`clientDetails.${key}`] = value;
                }
            }
        }
        
        if (Object.keys(updateFields).length === 0) {
            return { success: true, message: 'No fields to update.' };
        }

        const result = await db.collection('restaurants').updateOne(
            { id: restaurantId, clientDetails: { $exists: true } },
            { $set: updateFields }
        );

        if (result.matchedCount === 0) {
            return { error: 'Client not found or no changes made.' };
        }

        revalidatePath('/admin');
        return { success: true };
    } catch (e) {
        console.error(e);
        return { error: 'Failed to update client details.' };
    }
}

export async function deonboardClientsAction(restaurantIds: number[]) {
    if (!restaurantIds || restaurantIds.length === 0) {
        return { error: 'No clients selected for de-onboarding.' };
    }

    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        const restaurantsCollection = db.collection('restaurants');
        
        const clientsToDeonboard = await restaurantsCollection.find(
            { id: { $in: restaurantIds } },
            { projection: { id: 1, _id: 0, clientDetails: 1 } }
        ).toArray();

        const result = await restaurantsCollection.updateMany(
            { id: { $in: restaurantIds }, "clientDetails.deletedAt": { $exists: false } },
            { $set: { "clientDetails.deletedAt": new Date().toISOString() } }
        );

        if (result.modifiedCount === 0) {
            console.warn(`No clients were marked as deleted. They might have already been deleted.`);
        }

        revalidatePath('/admin');
        
        const deonboardedClients = clientsToDeonboard.map(c => c.clientDetails);

        return { success: true, count: result.modifiedCount, deonboardedClients };
    } catch (e) {
        console.error(e);
        return { error: 'Failed to de-onboard clients.' };
    }
}

export async function bulkRestoreClientsAction(clientDetailsList: any[]) {
     if (!clientDetailsList || clientDetailsList.length === 0) {
        return { error: 'No clients to restore.' };
    }
    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        const restaurantsCollection = db.collection('restaurants');

        const bulkOps = clientDetailsList.map(clientDetails => ({
            updateOne: {
                filter: { "clientDetails.contactEmail": clientDetails.contactEmail },
                update: { $set: { clientDetails: clientDetails } }
            }
        }));

        if (bulkOps.length > 0) {
            const result = await restaurantsCollection.bulkWrite(bulkOps, { ordered: false });
        }
        
        revalidatePath('/admin');
        return { success: true, count: clientDetailsList.length };
    } catch (e) {
        console.error(e);
        return { error: 'Failed to restore clients.' };
    }
}


const ClientImportSchema = z.object({
    restaurant_id: z.number(),
    contact_name: z.string(),
    contact_email: z.string().email(),
    is_live: z.boolean(),
    is_approved: z.boolean().optional(),
    subscription_amount: z.number(),
    subscription_frequency: z.enum(['monthly', 'annual']),
    subscription_length_in_months: z.number().int(),
});
type ClientImportData = z.infer<typeof ClientImportSchema>;


export async function importClientsAction(
    data: ClientImportData[],
    options: { wipeData?: boolean, duplicateHandling?: 'overwrite' | 'skip' } = {}
) {
    const validatedData = z.array(ClientImportSchema).safeParse(data);
    if (!validatedData.success) {
        console.error(validatedData.error);
        return { error: 'Invalid data format passed to server action.' };
    }
    
    const { wipeData = false, duplicateHandling = 'overwrite' } = options;

    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        const restaurantsCollection = db.collection('restaurants');
        let wipedCount = 0;

        if (wipeData) {
            const result = await restaurantsCollection.updateMany(
                { clientDetails: { $exists: true } },
                { $set: { "clientDetails.deletedAt": new Date().toISOString() } }
            );
            wipedCount = result.modifiedCount;
        }

        const existingClientIds = new Set(
            (await restaurantsCollection.find({ clientDetails: { $exists: true, $ne: null }, "clientDetails.deletedAt": { $exists: false } }, { projection: { id: 1 } }).toArray()).map(r => r.id)
        );

        const clientsToCreate: any[] = [];
        const clientsToUpdate: any[] = [];
        let skippedCount = 0;

        for (const clientData of validatedData.data) {
            const clientDetailsPayload = {
                contactName: clientData.contact_name,
                contactEmail: clientData.contact_email,
                isLive: clientData.is_live,
                isApproved: clientData.is_approved ?? true,
                subscription: {
                    amount: clientData.subscription_amount,
                    frequency: clientData.subscription_frequency,
                    lengthInMonths: clientData.subscription_length_in_months,
                },
            };

            if (existingClientIds.has(clientData.restaurant_id)) {
                if (duplicateHandling === 'skip') {
                    skippedCount++;
                    continue;
                }
                // overwrite
                clientsToUpdate.push({
                    filter: { id: clientData.restaurant_id },
                    update: { $set: { clientDetails: clientDetailsPayload } }
                });
            } else {
                // new client
                clientsToCreate.push({
                    filter: { id: clientData.restaurant_id },
                    update: { $set: { clientDetails: clientDetailsPayload } }
                });
            }
        }
        
        const bulkOps = [
            ...clientsToCreate.map(c => ({ updateOne: c })),
            ...clientsToUpdate.map(u => ({ updateOne: u })),
        ];

        let createdCount = clientsToCreate.length;
        let updatedCount = clientsToUpdate.length;
        
        if (bulkOps.length > 0) {
            const result = await restaurantsCollection.bulkWrite(bulkOps, { ordered: false });
            if (result.isOk()) {
                // ok
            } else {
                 return { error: 'Bulk write operation failed.' };
            }
        }
        
        revalidatePath('/admin');
        return { success: true, created: createdCount, updated: updatedCount, skipped: skippedCount, wipedCount };

    } catch (e: any) {
        console.error(e);
        return { error: e.message || 'An unexpected error occurred during client import.' };
    }
}

const AddRestaurantSchema = z.object({
    name: z.string().min(2, "Restaurant name is required."),
    address: z.string().optional(),
    city: z.string().optional(),
});
export async function createRestaurantAction(data: z.infer<typeof AddRestaurantSchema>) {
    const validatedFields = AddRestaurantSchema.safeParse(data);
    if (!validatedFields.success) {
        return { error: "Invalid restaurant data." };
    }
    
    const { name, address, city } = validatedFields.data;

    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        const restaurantsCollection = db.collection('restaurants');
        
        const existing = await restaurantsCollection.findOne({ restaurant_name: name, city: city });
        if (existing) {
            return { error: "A restaurant with this name and city already exists." };
        }
        
        const newId = Math.floor(100000 + Math.random() * 900000);
        
        const newRestaurant = {
            id: newId,
            restaurant_name: name,
            street_address: address,
            city: city,
            // Add other default fields for a new restaurant
            menu: { foods: [], toppings: {}, menu_sections: [] },
            schedules: [],
        };
        
        await restaurantsCollection.insertOne(newRestaurant);
        
        const result = {
            id: newRestaurant.id,
            restaurant_name: newRestaurant.restaurant_name,
            street_address: newRestaurant.street_address,
            city: newRestaurant.city,
        }

        return { success: true, newRestaurant: result };
    } catch (e: any) {
        console.error(e);
        return { error: "Failed to create new restaurant in database." };
    }
}

export async function bulkUpdateClientsAction(
    clientIds: number[],
    update: { field: 'isLive' | 'subscription.amount', value: boolean | number }
) {
    if (!clientIds || clientIds.length === 0) {
        return { error: 'No clients selected.' };
    }

    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        const restaurantsCollection = db.collection('restaurants');

        const originalClients = await restaurantsCollection.find(
            { id: { $in: clientIds } },
            { projection: { id: 1, clientDetails: 1 } }
        ).toArray();

        if (originalClients.length === 0) {
            return { error: 'No matching clients found to update.' };
        }

        const fieldPath = `clientDetails.${update.field}`;

        const result = await restaurantsCollection.updateMany(
            { id: { $in: clientIds } },
            { $set: { [fieldPath]: update.value } }
        );

        revalidatePath('/admin');
        return { success: true, count: result.modifiedCount, originalClients: JSON.parse(JSON.stringify(originalClients)) };
    } catch (e) {
        console.error(e);
        return { error: 'Failed to bulk update clients.' };
    }
}

export async function bulkRestoreClientDetailsAction(originalClients: any[]) {
    if (!originalClients || originalClients.length === 0) {
        return { error: 'No client details to restore.' };
    }
    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        const restaurantsCollection = db.collection('restaurants');

        const bulkOps = originalClients.map(client => ({
            updateOne: {
                filter: { id: client.id },
                update: { $set: { clientDetails: client.clientDetails } },
            }
        }));

        const result = await restaurantsCollection.bulkWrite(bulkOps);

        revalidatePath('/admin');
        return { success: true, count: result.modifiedCount };
    } catch (e) {
        console.error(e);
        return { error: 'Failed to restore client details.' };
    }
}

const passwordSchema = z.string().min(8, { message: 'Password must be at least 8 characters long.' })
  .regex(/[a-z]/, { message: 'Password must contain at least one lowercase letter.' })
  .regex(/[A-Z]/, { message: 'Password must contain at least one uppercase letter.' })
  .regex(/[0-9]/, { message: 'Password must contain at least one number.' });

const SignUpSchema = z.object({
  name: z.string(),
  email: z.string().email(),
  password: passwordSchema,
  restaurantId: z.number().optional(),
  newRestaurantData: z.object({
    name: z.string(),
    address: z.string().optional(),
    city: z.string().optional(),
  }).optional(),
}).refine(data => data.restaurantId || data.newRestaurantData, {
  message: "Restaurant information is required.",
});

export async function signUpAndOnboardClientAction(data: z.infer<typeof SignUpSchema>): Promise<{ error?: string; success?: boolean }> {
    try {
        const validatedFields = SignUpSchema.safeParse(data);
        if (!validatedFields.success) {
            return { error: 'Invalid sign-up data.' };
        }
        
        const { name, email, password, restaurantId, newRestaurantData } = validatedFields.data;
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        const usersCollection = db.collection('users');
        const restaurantsCollection = db.collection('restaurants');
        
        const existingUser = await usersCollection.findOne({ email });
        if (existingUser) {
            return { error: 'A user with this email address already exists.' };
        }
        
        let finalRestaurantId = restaurantId;
        if (newRestaurantData) {
            const creationResult = await createRestaurantAction(newRestaurantData);
            if (creationResult.error || !creationResult.newRestaurant) {
                return { error: creationResult.error || 'Failed to create new restaurant during sign-up.' };
            }
            finalRestaurantId = creationResult.newRestaurant.id;
        }

        if (!finalRestaurantId) {
             return { error: 'Could not determine the restaurant for this sign-up.' };
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        await usersCollection.insertOne({
            email,
            password: hashedPassword,
            name,
            role: 'client',
            createdAt: new Date(),
            restaurantId: finalRestaurantId,
        });
        
        const clientDetailsPayload = {
            contactName: name,
            contactEmail: email,
            isLive: false,
            isApproved: false,
            subscription: {
                amount: 0,
                frequency: 'monthly' as 'monthly' | 'annual',
                lengthInMonths: 1,
            },
        };

        await restaurantsCollection.updateOne(
            { id: finalRestaurantId },
            { $set: { clientDetails: clientDetailsPayload } }
        );

        return { success: true };

    } catch (e: any) {
        console.error(e);
        return { error: 'An unexpected error occurred. Please try again later.' };
    }
}

export async function bulkTranslateItemsAction(restaurantId: number, itemIds: string[]) {
    noStore();
    if (!itemIds || itemIds.length === 0) {
        return { error: 'No items selected for translation.' };
    }

    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        const restaurantsCollection = db.collection('restaurants');

        const restaurant = await restaurantsCollection.findOne({ id: restaurantId }, { projection: { 'menu.foods': 1 } });
        if (!restaurant) return { error: 'Restaurant not found.' };

        const numericItemIds = itemIds.map(id => parseInt(id, 10));
        const selectedItems = restaurant.menu.foods.filter((item: any) => numericItemIds.includes(item.id));

        const originalItemsForUndo = selectedItems.map((item: any) => ({
            id: item.id,
            food_name: item.food_name,
            description: item.description,
            food_name_th: item.food_name_th,
            description_th: item.description_th,
        }));

        const toTranslateToTh: { id: number, name: string, description: string }[] = [];
        const toTranslateToEn: { id: number, name_th: string, description_th: string }[] = [];

        for (const item of selectedItems) {
            const needsThTranslation = (item.food_name && !item.food_name_th) || (item.description && !item.description_th);
            const needsEnTranslation = (item.food_name_th && !item.food_name) || (item.description_th && !item.description);

            if (needsThTranslation) {
                toTranslateToTh.push({
                    id: item.id,
                    name: item.food_name || '',
                    description: item.description || ''
                });
            } else if (needsEnTranslation) {
                toTranslateToEn.push({
                    id: item.id,
                    name_th: item.food_name_th || '',
                    description_th: item.description_th || ''
                });
            }
        }
        
        if (toTranslateToTh.length === 0 && toTranslateToEn.length === 0) {
            return { success: true, message: 'No items with missing translations were selected.', count: 0 };
        }
        
        const bulkOps: any[] = [];
        let translatedCount = 0;

        // Translate to Thai
        if (toTranslateToTh.length > 0) {
            const texts = toTranslateToTh.flatMap(item => [item.name, item.description]);
            const { translations } = await translateText({ texts, targetLanguage: 'Thai' });

            if (translations && translations.length === texts.length) {
                for (let i = 0; i < toTranslateToTh.length; i++) {
                    const item = toTranslateToTh[i];
                    const translatedName = translations[i * 2];
                    const translatedDescription = translations[i * 2 + 1];

                    bulkOps.push({
                        updateOne: {
                            filter: { id: restaurantId, "menu.foods.id": item.id },
                            update: { $set: { "menu.foods.$.food_name_th": translatedName, "menu.foods.$.description_th": translatedDescription } }
                        }
                    });
                }
                translatedCount += toTranslateToTh.length;
            }
        }
        
        // Translate to English
        if (toTranslateToEn.length > 0) {
            const texts = toTranslateToEn.flatMap(item => [item.name_th, item.description_th]);
            const { translations } = await translateText({ texts, targetLanguage: 'English' });

            if (translations && translations.length === texts.length) {
                for (let i = 0; i < toTranslateToEn.length; i++) {
                    const item = toTranslateToEn[i];
                    const translatedName = translations[i * 2];
                    const translatedDescription = translations[i * 2 + 1];

                    bulkOps.push({
                        updateOne: {
                            filter: { id: restaurantId, "menu.foods.id": item.id },
                            update: { $set: { "menu.foods.$.food_name": translatedName, "menu.foods.$.description": translatedDescription } }
                        }
                    });
                }
                 translatedCount += toTranslateToEn.length;
            }
        }
        
        if (bulkOps.length > 0) {
            await restaurantsCollection.bulkWrite(bulkOps, { ordered: false });
        }

        revalidatePath('/');
        return { success: true, count: translatedCount, originalItems: originalItemsForUndo };

    } catch (e: any) {
        console.error(e);
        return { error: e.message || 'An unexpected error occurred during translation.' };
    }
}

export async function bulkRestoreItemTranslationsAction(
    restaurantId: number,
    originalItems: { id: number; food_name: string; description: string; food_name_th: string; description_th: string }[]
) {
    if (!originalItems || originalItems.length === 0) {
        return { error: 'No items to restore.' };
    }
    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        const restaurantsCollection = db.collection('restaurants');

        const bulkOps = originalItems.map(item => ({
            updateOne: {
                filter: { id: restaurantId, "menu.foods.id": item.id },
                update: {
                    $set: {
                        "menu.foods.$.food_name": item.food_name,
                        "menu.foods.$.description": item.description,
                        "menu.foods.$.food_name_th": item.food_name_th,
                        "menu.foods.$.description_th": item.description_th,
                    }
                }
            }
        }));

        if (bulkOps.length > 0) {
            await restaurantsCollection.bulkWrite(bulkOps, { ordered: false });
        }
        
        revalidatePath('/');
        return { success: true };

    } catch (e) {
        console.error(e);
        return { error: 'Failed to restore item translations.' };
    }
}

export async function bulkTranslateChoiceGroupsAction(
    restaurantId: number,
    groupIds: number[],
    overwrite: boolean = false
) {
    noStore();
    if (!groupIds || groupIds.length === 0) {
        return { error: 'No choice groups selected for translation.' };
    }

    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        const restaurantsCollection = db.collection('restaurants');

        const restaurant = await restaurantsCollection.findOne({ id: restaurantId }, { projection: { 'menu.toppings': 1 } });
        if (!restaurant) return { error: 'Restaurant not found.' };

        const allGroups = Object.values(restaurant.menu.toppings || {}) as ToppingGroup[];
        const selectedGroups = allGroups.filter(group => groupIds.includes(group.id));
        const originalGroupsForUndo = JSON.parse(JSON.stringify(selectedGroups));

        if (!overwrite) {
            const conflicts: { name: string; current_th: string }[] = [];
            for (const group of selectedGroups) {
                if (group.name_th && group.name_th.trim() !== '') {
                    conflicts.push({ name: group.name, current_th: group.name_th });
                }
                for (const option of group.options) {
                    if (option.name_th && option.name_th.trim() !== '') {
                        conflicts.push({ name: `${group.name} > ${option.name}`, current_th: option.name_th });
                    }
                }
            }
            if (conflicts.length > 0) {
                return { success: true, count: 0, conflicts };
            }
        }
        
        const textsToTranslate: {
          original: string;
          type: 'groupName' | 'groupDesc' | 'optionName';
          groupId: number;
          optionId?: number;
        }[] = [];

        for (const group of selectedGroups) {
            if (group.name && (!group.name_th || overwrite)) {
                textsToTranslate.push({ original: group.name, type: 'groupName', groupId: group.id });
            }
            if (group.description && (!group.description_th || overwrite)) {
                 textsToTranslate.push({ original: group.description, type: 'groupDesc', groupId: group.id });
            }
            for (const option of group.options) {
                if (option.name && (!option.name_th || overwrite)) {
                    textsToTranslate.push({ original: option.name, type: 'optionName', groupId: group.id, optionId: option.id });
                }
            }
        }
        
        if (textsToTranslate.length === 0) {
            return { success: true, message: 'No fields with missing translations were found.', count: 0 };
        }

        const { translations } = await translateText({ texts: textsToTranslate.map(t => t.original), targetLanguage: 'Thai' });

        if (!translations || translations.length !== textsToTranslate.length) {
            return { error: 'AI translation failed to return the expected number of translations.' };
        }
        
        const groupUpdates = new Map<number, ToppingGroup>();
        for (const group of selectedGroups) {
            groupUpdates.set(group.id, JSON.parse(JSON.stringify(group)));
        }

        translations.forEach((translatedText, index) => {
            const mapping = textsToTranslate[index];
            const group = groupUpdates.get(mapping.groupId);
            if (!group) return;

            if (mapping.type === 'groupName') {
                group.name_th = translatedText;
            } else if (mapping.type === 'groupDesc') {
                group.description_th = translatedText;
            } else if (mapping.type === 'optionName' && mapping.optionId !== undefined) {
                const option = group.options.find(o => o.id === mapping.optionId);
                if (option) {
                    option.name_th = translatedText;
                }
            }
        });
        
        const updatePayload: { [key: string]: any } = {};
        for(const [groupId, updatedGroup] of groupUpdates.entries()) {
            updatePayload[`menu.toppings.${groupId}`] = updatedGroup;
        }

        if (Object.keys(updatePayload).length > 0) {
             await restaurantsCollection.updateOne({ id: restaurantId }, { $set: updatePayload });
        }

        revalidatePath('/');
        return { success: true, count: selectedGroups.length, originalGroups: originalGroupsForUndo };

    } catch (e: any) {
        console.error(e);
        if (e instanceof Error && e.message.includes('conflict')) {
            return { error: `Database path conflict detected. This is a bug. Error: ${e.message}`};
        }
        return { error: e.message || 'An unexpected error occurred during choice group translation.' };
    }
}


export async function bulkRestoreChoiceGroupTranslationsAction(restaurantId: number, originalGroups: ToppingGroup[]) {
    if (!originalGroups || originalGroups.length === 0) {
        return { error: 'No groups to restore.' };
    }
    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        
        const updatePayload: { [key: string]: any } = {};
        for(const group of originalGroups) {
            updatePayload[`menu.toppings.${group.id}`] = group;
        }

        await db.collection('restaurants').updateOne(
            { id: restaurantId },
            { $set: updatePayload }
        );
        
        revalidatePath('/');
        return { success: true };

    } catch (e) {
        console.error(e);
        return { error: 'Failed to restore section translations.' };
    }
}

export async function bulkUpdateChoiceGroupOptionPricesAction(
    restaurantId: number,
    groupId: number,
    optionIds: number[],
    adjustment: { type: 'increase' | 'decrease'; valueType: 'fixed' | 'percentage'; amount: number }
) {
    if (!optionIds || optionIds.length === 0) {
        return { error: 'No options selected.' };
    }

    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        
        const restaurant = await db.collection('restaurants').findOne({ id: restaurantId });
        if (!restaurant) return { error: 'Restaurant not found.' };

        const group = restaurant.menu.toppings?.[groupId];
        if (!group) return { error: 'Choice group not found.' };

        const originalOptions = JSON.parse(JSON.stringify(group.options.filter((opt: any) => optionIds.includes(opt.id))));

        const updatedOptions = group.options.map((option: any) => {
            if (optionIds.includes(option.id)) {
                let newPrice = option.price;
                if (adjustment.valueType === 'fixed') {
                    newPrice = adjustment.type === 'increase' ? newPrice + adjustment.amount : newPrice - adjustment.amount;
                } else { // percentage
                    const multiplier = 1 + (adjustment.type === 'increase' ? adjustment.amount / 100 : -adjustment.amount / 100);
                    newPrice *= multiplier;
                }
                option.price = Math.max(0, Math.round(newPrice * 100) / 100);
            }
            return option;
        });

        await db.collection('restaurants').updateOne(
          { id: restaurantId },
          { $set: { [`menu.toppings.${groupId}.options`]: updatedOptions } }
        );

        revalidatePath('/choice-groups');
        return { success: true, originalOptions };
    } catch (e) {
        console.error(e);
        return { error: 'Failed to bulk update option prices.' };
    }
}


export async function bulkRestoreChoiceGroupOptionPricesAction(
    restaurantId: number,
    groupId: number,
    originalOptions: ToppingOption[]
) {
     if (!originalOptions || originalOptions.length === 0) {
        return { error: 'No options to restore.' };
    }

    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        
        const restaurant = await db.collection('restaurants').findOne({ id: restaurantId });
        if (!restaurant) return { error: 'Restaurant not found for undo.' };

        const group = restaurant.menu.toppings?.[groupId];
        if (!group) return { error: 'Choice group not found for undo.' };

        const originalOptionsMap = new Map(originalOptions.map(opt => [opt.id, opt]));

        const restoredOptions = group.options.map((option: any) => {
            if (originalOptionsMap.has(option.id)) {
                return originalOptionsMap.get(option.id);
            }
            return option;
        });

        await db.collection('restaurants').updateOne(
          { id: restaurantId },
          { $set: { [`menu.toppings.${groupId}.options`]: restoredOptions } }
        );
        
        revalidatePath('/choice-groups');
        return { success: true };
    } catch (e) {
        console.error(e);
        return { error: 'Failed to restore option prices.' };
    }
}

export async function translateAllSectionsAction(restaurantId: number, options?: { sections: string[] }) {
    noStore();
    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        const restaurant = await db.collection('restaurants').findOne({ id: restaurantId }, { projection: { 'menu.menu_sections': 1 } });
        if (!restaurant || !restaurant.menu?.menu_sections) {
            return { error: 'Menu sections not found.' };
        }

        const originalSections = JSON.parse(JSON.stringify(restaurant.menu.menu_sections));
        let sectionsToProcess = restaurant.menu.menu_sections;
        
        if(options?.sections) {
            sectionsToProcess = sectionsToProcess.filter((s: any) => options.sections.includes(s.name));
        }

        const textsToTranslate: { original: string; name: string }[] = [];
        const conflicts: { name: string; current_th: string }[] = [];

        for (const section of sectionsToProcess) {
            if (section.name && (!section.name_th || options?.sections)) {
                if (section.name_th && options?.sections) {
                     conflicts.push({ name: section.name, current_th: section.name_th });
                } else if (section.name) {
                     textsToTranslate.push({ original: section.name, name: section.name });
                }
            }
        }
        
        if (conflicts.length > 0 && !options?.sections) {
            return { success: true, conflicts };
        }
        
        if (textsToTranslate.length === 0) {
            return { success: true, translatedCount: 0, overwrittenCount: options?.sections?.length };
        }

        const { translations } = await translateText({ texts: textsToTranslate.map(t => t.original), targetLanguage: 'Thai' });
        
        if (!translations || translations.length !== textsToTranslate.length) {
            return { error: 'AI translation failed to return expected number of translations.' };
        }

        const bulkOps = translations.map((translatedText, index) => {
            const sectionName = textsToTranslate[index].name;
            return {
                updateOne: {
                    filter: { id: restaurantId, 'menu.menu_sections.name': sectionName },
                    update: { $set: { 'menu.menu_sections.$.name_th': translatedText } }
                }
            };
        });

        if (bulkOps.length > 0) {
            await db.collection('restaurants').bulkWrite(bulkOps, { ordered: false });
        }

        revalidatePath('/');
        return { success: true, translatedCount: textsToTranslate.length, overwrittenCount: options?.sections?.length, originalSections };
    } catch (e: any) {
        console.error(e);
        return { error: e.message || 'An unexpected error occurred during section translation.' };
    }
}

export async function restoreAllSectionTranslationsAction(restaurantId: number, originalSections: MenuSection[]) {
     if (!originalSections || originalSections.length === 0) {
        return { error: 'No sections to restore.' };
    }
    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        
        await db.collection('restaurants').updateOne(
            { id: restaurantId },
            { $set: { 'menu.menu_sections': originalSections } }
        );
        
        revalidatePath('/');
        return { success: true };

    } catch (e) {
        console.error(e);
        return { error: 'Failed to restore section translations.' };
    }
}
