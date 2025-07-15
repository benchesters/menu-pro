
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
    return data ? JSON.parse(JSON.stringify(Object.values(data.menu.toppings || {}))) : [];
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
    choiceGroupData: ChoiceGroupImportData[],
    options: { wipeData?: boolean, duplicateHandling?: 'overwrite' | 'skip' } = {}
) {
    const validatedMenuData = z.array(MenuItemImportSchema).safeParse(menuData);
    if (!validatedMenuData.success) {
        return { error: 'Invalid menu data format passed to server action.' };
    }
    
    const { wipeData = false, duplicateHandling = 'overwrite' } = options;

    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        
        // Use the just-imported choice group data directly
        const choiceGroupMap = new Map<string, number>();
        let currentRestaurant = await db.collection('restaurants').findOne({ id: restaurantId }, { projection: { 'menu.toppings': 1 } });
        if (currentRestaurant?.menu?.toppings) {
            Object.values(currentRestaurant.menu.toppings).forEach((g: any) => {
                if(g && g.name && !g.deletedAt) choiceGroupMap.set(normalizeName(g.name), g.id);
            });
        }
        choiceGroupData.forEach(g => {
            if (!choiceGroupMap.has(normalizeName(g.group_name))) {
                // This is a new group from the CSV, assign it a temporary ID if needed or look it up
                // For simplicity, we assume the import action for choice groups handled creation and we can look it up.
                // A more robust system might need to create them here if they don't exist.
            }
        });


        const missingGroups = new Set<string>();
        validatedMenuData.data.forEach(item => {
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
                error: `The following choice groups were not found: ${formattedList}. Please ensure they are in your Choice Groups sheet and refresh again.`
            };
        }

        let createdCount = 0;
        let updatedCount = 0;
        let skippedCount = 0;
        
        const foodsFromCsv = validatedMenuData.data.map((item) => {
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
        const existingRestaurant = await db.collection('restaurants').findOne({ id: restaurantId }, { projection: { 'menu.foods': 1 } });
        const existingFoods = (existingRestaurant?.menu?.foods || []).filter((food: any) => !food.deletedAt && food.food_name);

        if (wipeData) {
            finalFoodList = foodsFromCsv;
            createdCount = foodsFromCsv.length;
        } else {
            const newFoodMap = new Map(foodsFromCsv.map(f => [normalizeName(f.food_name), f]));
            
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
        return { error: 'Failed to write to translations file.' };
    }
}

const SettingsFormSchema = z.object({
  restaurant_name: z.string().min(1, 'Restaurant name is required.'),
  restaurant_name_th: z.string().optional(),
  contactName: z.string().optional(),
  contact_email: z.string().email('Invalid email address.').or(z.literal('')),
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
type SettingsFormValues = z.infer<typeof SettingsFormSchema>;

export async function updateRestaurantSettingsAction(restaurantId: number, data: SettingsFormValues) {
    const validatedFields = SettingsFormSchema.partial().safeParse(data);
    if (!validatedFields.success) {
        return { error: 'Invalid data provided.' };
    }
    
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');
    
    const updatePayload: any = {};
    const clientDetailsPayload: any = {};

    Object.entries(validatedFields.data).forEach(([key, value]) => {
        if (key === 'contactName' || key === 'contact_email') {
            const mappedKey = key === 'contactName' ? 'contactName' : 'contactEmail';
            clientDetailsPayload[`clientDetails.${mappedKey}`] = value;
        } else {
            updatePayload[key] = value;
        }
    });

    const finalUpdate: any = {};
    if (Object.keys(updatePayload).length > 0) {
        finalUpdate.$set = { ...finalUpdate.$set, ...updatePayload };
    }
    if (Object.keys(clientDetailsPayload).length > 0) {
        finalUpdate.$set = { ...finalUpdate.$set, ...clientDetailsPayload };
    }

    if (Object.keys(finalUpdate).length === 0) {
        return { success: true };
    }
    
    try {
        await db.collection('restaurants').updateOne({ id: restaurantId }, finalUpdate);
        revalidatePath('/', 'layout');
        return { success: true };
    } catch (e) {
        console.error(e);
        return { error: 'Failed to save settings.' };
    }
}


export async function refreshAllFromSheetsAction(restaurantId: number) {
    noStore();
    let menuStatus = 'Not Attempted';
    let choiceStatus = 'Not Attempted';
    let errors: string[] = [];

    const restaurant = await getRestaurantHeaderData(restaurantId);
    if (!restaurant) {
        return { success: false, menuStatus, choiceStatus, errors: ['Restaurant not found.'] };
    }
    
    // --- CHOICE GROUP IMPORT ---
    if (restaurant.choiceGroupImportUrl) {
        try {
            const response = await fetch(restaurant.choiceGroupImportUrl, { cache: 'no-store' });
            if (!response.ok) throw new Error(`Could not fetch Choice Group URL. Status: ${response.status}`);
            const csvText = await response.text();
            
            await new Promise<void>((resolve, reject) => {
                parse(csvText, {
                    header: true, skipEmptyLines: true,
                    complete: async (results) => {
                        const parsedData = processChoiceGroupData(results.data);
                        if ('error' in parsedData) {
                            reject(new Error(parsedData.error));
                            return;
                        }
                        const importResult = await importChoiceGroupsAction(restaurantId, parsedData.data, { wipeData: true });
                        if (importResult.error) {
                             reject(new Error(importResult.error));
                        } else {
                            choiceStatus = `Success: Wiped ${importResult.wipedCount}, Imported ${importResult.count}.`;
                            resolve();
                        }
                    },
                    error: (err) => reject(new Error(`Error parsing Choice Group CSV: ${err.message}`))
                });
            });
        } catch (e: any) {
            choiceStatus = 'Failed';
            errors.push(`Choice Groups: ${e.message}`);
        }
    } else {
        choiceStatus = 'Skipped (No URL)';
    }

    // --- MENU IMPORT ---
    if (restaurant.menuImportUrl) {
        try {
             // Only proceed with menu if choice groups didn't hard-fail
            if (!errors.some(e => e.startsWith('Choice Groups'))) {
                const response = await fetch(restaurant.menuImportUrl, { cache: 'no-store' });
                if (!response.ok) throw new Error(`Could not fetch Menu URL. Status: ${response.status}`);
                const csvText = await response.text();

                await new Promise<void>((resolve, reject) => {
                    parse(csvText, {
                        header: true, skipEmptyLines: true,
                        complete: async (results) => {
                            const parsedMenuData = processMenuImportData(results.data as any[]);
                             if ('error' in parsedMenuData) {
                                reject(new Error(parsedMenuData.error));
                                return;
                            }
                            // Pass empty array for choice groups since we rely on the DB state now
                            const menuImportResult = await importMenuItemsAction(restaurantId, parsedMenuData.data, [], { wipeData: true });
                            if (menuImportResult.error) {
                                reject(new Error(menuImportResult.error));
                            } else {
                                menuStatus = `Success: Imported ${menuImportResult.created} items.`;
                                resolve();
                            }
                        },
                        error: (err) => reject(new Error(`Error parsing Menu CSV: ${err.message}`))
                    });
                });
            }
        } catch (e: any) {
            menuStatus = 'Failed';
            errors.push(`Menu: ${e.message}`);
        }
    } else {
        menuStatus = 'Skipped (No URL)';
    }

    revalidatePath('/', 'layout');
    return { success: errors.length === 0, menuStatus, choiceStatus, errors };
}

// Extracted processing function for Choice Groups
function processChoiceGroupData(rawData: any[]): { error: string } | { data: ChoiceGroupImportData[] } {
    if (!rawData || rawData.length === 0) {
        return { error: 'Choice group CSV is empty or invalid.' };
    }
    const requiredHeaders = ['group_name', 'quantity_minimum', 'quantity_maximum', 'option_name', 'option_price'];
    if (!requiredHeaders.every(h => Object.keys(rawData[0]).includes(h))) {
        return { error: `Choice group CSV is missing required headers. Must include: ${requiredHeaders.join(', ')}.` };
    }

    const groupsMap = new Map<string, ChoiceGroupImportData>();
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
    return { data: Array.from(groupsMap.values()) };
}

// Extracted processing function for Menu Items
function processMenuImportData(rawData: any[]): { error: string } | { data: MenuItemImportData[] } {
    if (!rawData || rawData.length === 0 || typeof rawData[0] !== 'object' || rawData[0] === null) {
        return { error: 'Menu CSV appears to be empty or invalid.' };
    }
    const requiredHeaders = ['Dish No', 'item_name', 'section', 'price'];
    if (!requiredHeaders.every(h => Object.keys(rawData[0]).includes(h))) {
        return { error: `Menu CSV is missing required headers. Must include: ${requiredHeaders.join(', ')}.` };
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
        if (!baseItemName) continue;

        const variations = rows.map(row => {
            const variationMatch = (row.item_name || '').match(/\(([^)]+)\)/);
            const variationName = variationMatch ? variationMatch[1].trim() : 'Regular';
            return { name: variationName, price: parseFloat(row.price) };
        }).filter(v => v.name && !isNaN(v.price));
        if (variations.length === 0) continue;

        finalItems.push({
            item_name: baseItemName, item_name_th: baseItemNameTh,
            item_description: firstRow.item_description || '', item_description_th: firstRow.item_description_th || '',
            section: firstRow.section, image_url: firstRow.image_url || '',
            variations: variations, choice_groups: firstRow.choice_groups || '',
        });
    }
    if (finalItems.length === 0) {
        return { error: "No valid menu items found in CSV. Check 'Dish No' and 'price' columns." };
    }
    return { data: finalItems };
}


// --- AUTHENTICATION ACTIONS ---
const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1, 'Password is required.'),
  redirect_to: z.string().optional(),
});

export async function loginAction(formData: FormData) {
    const validatedFields = LoginSchema.safeParse(Object.fromEntries(formData.entries()));
    if (!validatedFields.success) {
      redirect('/login?error=Invalid%20fields');
    }

    const { email, password, redirect_to } = validatedFields.data;

    const usersCollection = (await clientPromise).db('Deegwa').collection('users');
    const user = await usersCollection.findOne({ email });

    if (!user || !(await bcrypt.compare(password, user.password))) {
        redirect('/login?error=Invalid%20credentials');
    }

    const session = await getIronSession<SessionData>(cookies(), sessionOptions);
    session.isLoggedIn = true;
    session.username = user.name;
    session.role = user.role;
    session.restaurantId = user.restaurantId;
    await session.save();

    redirect(redirect_to || '/admin');
}

export async function logoutAction() {
    const session = await getIronSession<SessionData>(cookies(), sessionOptions);
    session.destroy();
    redirect('/login');
}

const SignUpSchema = z.object({
    name: z.string().min(1, 'Your name is required.'),
    email: z.string().email('Please enter a valid email.'),
    password: z.string().min(8, 'Password must be at least 8 characters.'),
    restaurantId: z.number().optional(),
    newRestaurantData: z.object({
        name: z.string().min(2),
        address: z.string().optional(),
        city: z.string().optional(),
    }).optional(),
}).refine(data => data.restaurantId || data.newRestaurantData, {
    message: "Either an existing restaurant must be selected or a new one created.",
});

export async function signUpAndOnboardClientAction(data: z.infer<typeof SignUpSchema>) {
    noStore();
    const validatedFields = SignUpSchema.safeParse(data);
    if (!validatedFields.success) {
        return { error: 'Invalid sign-up data.' };
    }

    const { name, email, password, restaurantId, newRestaurantData } = validatedFields.data;
    
    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        const usersCollection = db.collection('users');
        const restaurantsCollection = db.collection('restaurants');
        
        const existingUser = await usersCollection.findOne({ email });
        if (existingUser) {
            return { error: 'A user with this email already exists.' };
        }

        let finalRestaurantId = restaurantId;

        if (newRestaurantData) {
            const result = await createRestaurantAction(newRestaurantData);
            if (result.error || !result.newRestaurant) {
                return { error: result.error || 'Failed to create new restaurant.' };
            }
            finalRestaurantId = result.newRestaurant.id;
        }

        if (!finalRestaurantId) {
            return { error: 'Restaurant ID is missing.' };
        }

        const restaurant = await restaurantsCollection.findOne({ id: finalRestaurantId });
        if (!restaurant) {
            return { error: 'Selected restaurant could not be found.' };
        }
        if (restaurant.clientDetails) {
            return { error: 'This restaurant has already been onboarded.' };
        }
        
        const hashedPassword = await bcrypt.hash(password, 10);
        
        // Onboard client with pending approval
        const clientDetails = {
            isLive: false,
            isApproved: false, // Explicitly set to pending
            contactName: name,
            contactEmail: email,
            subscription: {
                amount: 0,
                frequency: 'monthly' as const,
                lengthInMonths: 1,
            }
        };

        const [userResult, restaurantResult] = await Promise.all([
            usersCollection.insertOne({
                name,
                email,
                password: hashedPassword,
                role: 'client',
                restaurantId: finalRestaurantId,
                createdAt: new Date(),
            }),
             restaurantsCollection.updateOne(
                { id: finalRestaurantId },
                { $set: { clientDetails } }
            )
        ]);

        if (!userResult.acknowledged || !restaurantResult.acknowledged) {
            // Rollback logic might be needed here in a real app
            return { error: 'Failed to complete sign-up.' };
        }
        
        return { success: true };
        
    } catch (e) {
        console.error(e);
        return { error: 'An unexpected error occurred.' };
    }
}

const AddRestaurantSchema = z.object({
    name: z.string().min(2, "Restaurant name must be at least 2 characters."),
    address: z.string().optional(),
    city: z.string().optional(),
});
type AddRestaurantValues = z.infer<typeof AddRestaurantSchema>;

export async function createRestaurantAction(data: AddRestaurantValues) {
    const validatedFields = AddRestaurantSchema.safeParse(data);
    if (!validatedFields.success) {
        return { error: 'Invalid restaurant data.' };
    }

    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        const restaurantsCollection = db.collection('restaurants');
        
        const existing = await restaurantsCollection.findOne({ restaurant_name: validatedFields.data.name });
        if(existing) {
            return { error: 'A restaurant with this name already exists.' };
        }

        // Find the highest existing ID to increment from
        const lastRestaurant = await restaurantsCollection.find().sort({ id: -1 }).limit(1).toArray();
        const newId = (lastRestaurant[0]?.id || 0) + 1;
        
        const newRestaurant = {
            id: newId,
            restaurant_name: validatedFields.data.name,
            street_address: validatedFields.data.address || 'No address provided',
            city: validatedFields.data.city || 'No city provided',
            menu: { foods: [], menu_sections: [], toppings: {} },
            createdAt: new Date()
        };

        await restaurantsCollection.insertOne(newRestaurant);

        revalidatePath('/admin');
        return { success: true, newRestaurant: { id: newRestaurant.id, restaurant_name: newRestaurant.restaurant_name } };

    } catch (e) {
        console.error(e);
        return { error: 'Failed to create restaurant.' };
    }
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
        return { error: 'Invalid onboarding data.' };
    }
    
    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        const restaurantsCollection = db.collection('restaurants');

        const existing = await restaurantsCollection.findOne({ id: restaurantId });
        if (!existing) {
            return { error: 'Restaurant not found.' };
        }
        if (existing.clientDetails && !existing.clientDetails.deletedAt) {
            return { error: 'This restaurant has already been onboarded.' };
        }
        
        const clientDetails = {
            ...validatedFields.data,
            isApproved: true, // Admin onboarding bypasses pending approval
            onboardedAt: new Date()
        };

        await restaurantsCollection.updateOne(
            { id: restaurantId },
            { $set: { clientDetails } }
        );
        
        revalidatePath('/admin');
        return { success: true };
    } catch (e) {
        console.error(e);
        return { error: 'Failed to onboard client.' };
    }
}


export async function getOnboardedClientsAction() {
    const clients = await getOnboardedClients();
    return JSON.parse(JSON.stringify(clients));
}

const ClientDetailsUpdateSchema = z.object({
    contactName: z.string().optional(),
    contactEmail: z.string().email().optional(),
    isLive: z.boolean().optional(),
    isApproved: z.boolean().optional(),
    subscription: z.object({
        amount: z.coerce.number().optional(),
        frequency: z.enum(['monthly', 'annual']).optional(),
        lengthInMonths: z.coerce.number().int().optional(),
    }).deepPartial().optional(),
}).deepPartial();

export async function updateClientDetailsAction(restaurantId: number, data: any) {
    const validatedFields = ClientDetailsUpdateSchema.safeParse(data);
    if (!validatedFields.success) {
        return { error: 'Invalid update data.' };
    }

    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        const restaurantsCollection = db.collection('restaurants');
        
        const updateFields: { [key: string]: any } = {};
        for (const [key, value] of Object.entries(validatedFields.data)) {
            if (value !== undefined) {
                 if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
                    for (const [subKey, subValue] of Object.entries(value)) {
                        updateFields[`clientDetails.${key}.${subKey}`] = subValue;
                    }
                } else {
                    updateFields[`clientDetails.${key}`] = value;
                }
            }
        }
        
        if (Object.keys(updateFields).length === 0) {
            return { success: true };
        }

        const result = await db.collection('restaurants').updateOne(
            { id: restaurantId },
            { $set: updateFields }
        );

        if (result.modifiedCount === 0) {
            console.warn(`Client details for restaurant ${restaurantId} not updated.`);
        }

        revalidatePath('/admin');
        return { success: true };
    } catch (e) {
        console.error(e);
        return { error: 'Failed to update client details.' };
    }
}

const ClientImportDataSchema = z.object({
    restaurant_id: z.number(),
    contact_name: z.string(),
    contact_email: z.string().email(),
    is_live: z.boolean(),
    is_approved: z.boolean().optional(),
    subscription_amount: z.number(),
    subscription_frequency: z.enum(['monthly', 'annual']),
    subscription_length_in_months: z.number().int(),
});
type ClientImportData = z.infer<typeof ClientImportDataSchema>;

export async function importClientsAction(
    data: ClientImportData[],
    options: { wipeData?: boolean, duplicateHandling?: 'overwrite' | 'skip' }
) {
    const validatedData = z.array(ClientImportDataSchema).safeParse(data);
    if (!validatedData.success) {
        return { error: 'Invalid import data structure.' };
    }
    const { wipeData, duplicateHandling } = options;

    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        const restaurantsCollection = db.collection('restaurants');

        let wipedCount = 0;
        if (wipeData) {
            const result = await restaurantsCollection.updateMany(
                { "clientDetails": { $exists: true } },
                { $set: { "clientDetails.deletedAt": new Date() } }
            );
            wipedCount = result.modifiedCount;
        }

        const existingClients = new Map(
            (await restaurantsCollection.find({ "clientDetails": { $exists: true } }).toArray())
            .map(r => [r.id, r.clientDetails])
        );
        
        let createdCount = 0;
        let updatedCount = 0;
        let skippedCount = 0;

        for (const client of validatedData.data) {
            const clientDetails = {
                isLive: client.is_live,
                isApproved: client.is_approved ?? true,
                contactName: client.contact_name,
                contactEmail: client.contact_email,
                subscription: {
                    amount: client.subscription_amount,
                    frequency: client.subscription_frequency,
                    lengthInMonths: client.subscription_length_in_months,
                }
            };
            
            if (existingClients.has(client.restaurant_id)) {
                if (duplicateHandling === 'skip') {
                    skippedCount++;
                    continue;
                }
                // Overwrite
                await restaurantsCollection.updateOne(
                    { id: client.restaurant_id },
                    { $set: { clientDetails }, $unset: { "clientDetails.deletedAt": "" } }
                );
                updatedCount++;
            } else {
                // New client
                await restaurantsCollection.updateOne(
                    { id: client.restaurant_id },
                    { $set: { clientDetails } }
                );
                createdCount++;
            }
        }
        
        revalidatePath('/admin');
        return { success: true, created: createdCount, updated: updatedCount, skipped: skippedCount, wipedCount };
    } catch (e: any) {
        console.error(e);
        return { error: e.message || 'An unexpected error occurred during import.' };
    }
}

export async function deonboardClientsAction(restaurantIds: number[]) {
    if (!restaurantIds || restaurantIds.length === 0) {
        return { error: 'No clients selected.' };
    }
    
    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        const restaurantsCollection = db.collection('restaurants');
        
        const clientsToDeonboard = await restaurantsCollection.find(
            { id: { $in: restaurantIds } },
            { projection: { id: 1, clientDetails: 1 } }
        ).toArray();

        const result = await restaurantsCollection.updateMany(
            { id: { $in: restaurantIds } },
            { $set: { "clientDetails.deletedAt": new Date() } }
        );

        if (result.modifiedCount !== restaurantIds.length) {
            console.warn("Mismatch in deonboarding count.");
        }

        revalidatePath('/admin');
        return { success: true, count: result.modifiedCount, deonboardedClients: JSON.parse(JSON.stringify(clientsToDeonboard)) };
    } catch (e) {
        console.error(e);
        return { error: 'Failed to de-onboard clients.' };
    }
}

export async function bulkRestoreClientsAction(clients: any[]) {
    if (!clients || clients.length === 0) {
        return { error: 'No clients to restore.' };
    }
    const clientIds = clients.map(c => c.id);

    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        const restaurantsCollection = db.collection('restaurants');
        
        await restaurantsCollection.updateMany(
            { id: { $in: clientIds } },
            { $unset: { "clientDetails.deletedAt": "" } }
        );
        
        revalidatePath('/admin');
        return { success: true };
    } catch (e) {
        console.error(e);
        return { error: 'Failed to restore clients.' };
    }
}

const BulkUpdateClientsSchema = z.object({
  field: z.enum(['isLive', 'subscription.amount']),
  value: z.any(),
});

export async function bulkUpdateClientsAction(
    restaurantIds: number[],
    data: { field: 'isLive' | 'subscription.amount', value: any }
) {
    const validatedData = BulkUpdateClientsSchema.safeParse(data);
    if (!validatedData.success) {
        return { error: "Invalid bulk update data." };
    }

    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        const restaurantsCollection = db.collection('restaurants');
        
        const originalClients = await restaurantsCollection.find(
            { id: { $in: restaurantIds } },
            { projection: { id: 1, clientDetails: 1 } }
        ).toArray();
        
        await restaurantsCollection.updateMany(
            { id: { $in: restaurantIds } },
            { $set: { [`clientDetails.${validatedData.data.field}`]: validatedData.data.value } }
        );
        
        revalidatePath('/admin');
        return { success: true, originalClients: JSON.parse(JSON.stringify(originalClients)) };

    } catch (e: any) {
        return { error: e.message || 'Failed to bulk update clients.' };
    }
}

export async function bulkRestoreClientDetailsAction(originalClients: any[]) {
    if (!originalClients || originalClients.length === 0) {
        return { error: 'No clients to restore.' };
    }
    
    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        const restaurantsCollection = db.collection('restaurants');

        const bulkOps = originalClients.map(client => ({
            updateOne: {
                filter: { id: client.id },
                update: { $set: { clientDetails: client.clientDetails } }
            }
        }));
        
        await restaurantsCollection.bulkWrite(bulkOps);

        revalidatePath('/admin');
        return { success: true };
    } catch (e) {
        console.error(e);
        return { error: 'Failed to restore client details.' };
    }
}

export async function bulkTranslateItemsAction(restaurantId: number, itemIds: string[]) {
    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        const restaurant = await db.collection('restaurants').findOne({ id: restaurantId }, { projection: { 'menu.foods': 1 } });
        if (!restaurant) {
            return { error: 'Restaurant not found.' };
        }
        
        const numericItemIds = itemIds.map(id => parseInt(id, 10));
        
        const itemsToTranslate = restaurant.menu.foods.filter((item: any) => 
            numericItemIds.includes(item.id) && (!item.name_th || !item.description_th)
        );
        
        if (itemsToTranslate.length === 0) {
            return { count: 0 };
        }
        
        const originalItemsForUndo = JSON.parse(JSON.stringify(itemsToTranslate));

        const textsToTranslate = itemsToTranslate.flatMap((item: any) => [item.food_name, item.description]);
        
        const translationResult = await translateText({
            texts: textsToTranslate,
            targetLanguage: 'Thai',
        });
        
        if (!translationResult.translations || translationResult.translations.length !== textsToTranslate.length) {
            return { error: 'AI translation failed or returned incomplete data.' };
        }
        
        let translationIndex = 0;
        const bulkOps = itemsToTranslate.map((item: any) => {
            const name_th = translationResult.translations[translationIndex++];
            const description_th = translationResult.translations[translationIndex++];
            return {
                updateOne: {
                    filter: { id: restaurantId, 'menu.foods.id': item.id },
                    update: { $set: { 'menu.foods.$.food_name_th': name_th, 'menu.foods.$.description_th': description_th } }
                }
            };
        });

        await db.collection('restaurants').bulkWrite(bulkOps);

        revalidatePath('/');
        return { success: true, count: itemsToTranslate.length, originalItems: originalItemsForUndo };

    } catch (e: any) {
        console.error(e);
        return { error: 'An unexpected error occurred during bulk translation.' };
    }
}

export async function bulkRestoreItemTranslationsAction(restaurantId: number, originalItems: any[]) {
    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');

        const bulkOps = originalItems.map(item => ({
            updateOne: {
                filter: { id: restaurantId, 'menu.foods.id': item.id },
                update: { $set: { 'menu.foods.$.food_name_th': item.food_name_th, 'menu.foods.$.description_th': item.description_th } }
            }
        }));

        await db.collection('restaurants').bulkWrite(bulkOps);

        revalidatePath('/');
        return { success: true };
    } catch (e: any) {
        console.error(e);
        return { error: 'Failed to restore item translations.' };
    }
}


export async function bulkTranslateChoiceGroupsAction(restaurantId: number, groupIds: number[], overwrite: boolean = false) {
    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        const restaurant = await db.collection('restaurants').findOne({ id: restaurantId }, { projection: { 'menu.toppings': 1 } });
        if (!restaurant || !restaurant.menu?.toppings) {
            return { error: 'Restaurant or choice groups not found.' };
        }
        
        const allGroups = Object.values(restaurant.menu.toppings);
        
        const groupsToProcess = allGroups.filter((group: any) => groupIds.includes(group.id));

        if (!overwrite) {
            const conflicts = groupsToProcess
                .filter((group: any) => group.name_th || group.options.some((opt: any) => opt.name_th))
                .map((group: any) => ({ name: group.name, current_th: group.name_th || '(options have translation)' }));
                
            if (conflicts.length > 0) {
                return { conflicts };
            }
        }
        
        const originalGroupsForUndo = JSON.parse(JSON.stringify(groupsToProcess));

        const textsToTranslate = groupsToProcess.flatMap((group: any) => [
            group.name,
            group.description,
            ...group.options.map((opt: any) => opt.name)
        ]);

        const result = await translateText({
            texts: textsToTranslate,
            targetLanguage: 'Thai',
        });
        
        if (!result.translations || result.translations.length !== textsToTranslate.length) {
            return { error: 'AI translation failed or returned incomplete data.' };
        }

        let translationIndex = 0;
        const updatePayload: { [key: string]: any } = {};

        for (const group of groupsToProcess) {
            const translatedGroupName = result.translations[translationIndex++];
            const translatedGroupDesc = result.translations[translationIndex++];
            updatePayload[`menu.toppings.${group.id}.name_th`] = translatedGroupName;
            updatePayload[`menu.toppings.${group.id}.description_th`] = translatedGroupDesc;

            const updatedOptions = group.options.map((opt: any) => ({
                ...opt,
                name_th: result.translations[translationIndex++]
            }));
            updatePayload[`menu.toppings.${group.id}.options`] = updatedOptions;
        }

        await db.collection('restaurants').updateOne(
            { id: restaurantId },
            { $set: updatePayload }
        );

        revalidatePath('/choice-groups');
        return { success: true, count: groupsToProcess.length, originalGroups: originalGroupsForUndo };
    } catch (e: any) {
        console.error(e);
        return { error: 'An unexpected error occurred during bulk translation.' };
    }
}


export async function bulkRestoreChoiceGroupTranslationsAction(restaurantId: number, originalGroups: any[]) {
     if (!originalGroups || originalGroups.length === 0) {
        return { error: 'No groups to restore.' };
    }
    
    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        
        const updatePayload: { [key: string]: any } = {};
        for(const group of originalGroups) {
            updatePayload[`menu.toppings.${group.id}.name_th`] = group.name_th;
            updatePayload[`menu.toppings.${group.id}.description_th`] = group.description_th;
            updatePayload[`menu.toppings.${group.id}.options`] = group.options;
        }

        await db.collection('restaurants').updateOne(
            { id: restaurantId },
            { $set: updatePayload }
        );

        revalidatePath('/choice-groups');
        return { success: true };
    } catch (e) {
        console.error(e);
        return { error: 'Failed to restore choice group translations.' };
    }
}


export async function translateAllSectionsAction(restaurantId: number, options?: { sections?: string[] }) {
    noStore();
    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        
        const restaurant = await db.collection('restaurants').findOne({ id: restaurantId }, { projection: { 'menu.menu_sections': 1 } });
        if (!restaurant || !restaurant.menu?.menu_sections) {
            return { error: 'Restaurant or sections not found.' };
        }
        
        const allSections = restaurant.menu.menu_sections;
        let sectionsToTranslate;
        let conflicts: { name: string; current_th: string }[] = [];
        
        if (options?.sections) {
            sectionsToTranslate = allSections.filter(s => options.sections!.includes(s.name));
        } else {
            conflicts = allSections.filter(s => s.name_th).map(s => ({ name: s.name, current_th: s.name_th }));
            if (conflicts.length > 0) {
                return { conflicts };
            }
            sectionsToTranslate = allSections.filter(s => !s.name_th);
        }

        if (sectionsToTranslate.length === 0) {
            if (options?.sections) return { message: 'Selected sections already have translations.' };
            return { translatedCount: 0 };
        }

        const originalSectionsForUndo = JSON.parse(JSON.stringify(sectionsToTranslate));

        const namesToTranslate = sectionsToTranslate.map(s => s.name);
        const result = await translateText({ texts: namesToTranslate, targetLanguage: 'Thai' });

        if (!result.translations || result.translations.length !== namesToTranslate.length) {
            return { error: 'AI translation failed.' };
        }
        
        const bulkOps = sectionsToTranslate.map((section, index) => ({
            updateOne: {
                filter: { id: restaurantId, 'menu.menu_sections.name': section.name },
                update: { $set: { 'menu.menu_sections.$.name_th': result.translations[index] } }
            }
        }));

        await db.collection('restaurants').bulkWrite(bulkOps);
        
        revalidatePath('/');
        return { 
            translatedCount: sectionsToTranslate.length, 
            overwrittenCount: options?.sections?.length || 0,
            originalSections: originalSectionsForUndo 
        };
    } catch (e: any) {
        return { error: e.message };
    }
}

export async function restoreAllSectionTranslationsAction(restaurantId: number, originalSections: any[]) {
    if (!originalSections || originalSections.length === 0) {
        return { error: 'No sections to restore.' };
    }
    
    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        
        const bulkOps = originalSections.map(section => ({
            updateOne: {
                filter: { id: restaurantId, 'menu.menu_sections.name': section.name },
                update: { $set: { 'menu.menu_sections.$.name_th': section.name_th } }
            }
        }));

        await db.collection('restaurants').bulkWrite(bulkOps);
        
        revalidatePath('/');
        return { success: true };
    } catch (e) {
        console.error(e);
        return { error: 'Failed to restore section translations.' };
    }
}
