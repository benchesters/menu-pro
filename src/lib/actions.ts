'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import clientPromise from './mongodb';
import { ObjectId } from 'mongodb';

const ItemSchema = z.object({
  name: z.string().min(3, 'Name must be at least 3 characters.'),
  description: z.string().min(10, 'Description must be at least 10 characters.'),
  price: z.coerce.number().positive('Price must be a positive number.'),
  categoryId: z.string().min(1, 'Category is required.'),
  imageUrl: z.string().url('Must be a valid image URL.').optional().or(z.literal('')),
});

export async function createItemAction(restaurantId: number, data: z.infer<typeof ItemSchema>) {
  const validatedFields = ItemSchema.safeParse(data);

  if (!validatedFields.success) {
    return {
      error: "Invalid data provided."
    };
  }

  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');
    const { name, description, price, categoryId, imageUrl } = validatedFields.data;
    
    const newProductId = Math.floor(Math.random() * 1000000000);

    const newProduct = {
        id: newProductId,
        food_name: name,
        description: description,
        section: categoryId,
        food_image_url: imageUrl || '',
        variations: [
            {
                id: Math.floor(Math.random() * 1000000000),
                price: price,
                price_before_discount: price,
                code: new ObjectId().toString(),
                remote_code: '',
                container_price: 0,
                topping_ids: [],
                topping_properties: [],
                unit_pricing: null,
                total_price: 0,
                dietary_attributes: {}
            }
        ],
        section_th: categoryId,
        food_name_th: name,
        description_th: description,
    };

    const result = await db.collection('restaurants').updateOne(
      { id: restaurantId },
      { $push: { "menu.foods": newProduct } }
    );

    if (result.modifiedCount === 0) {
        throw new Error('Could not find the restaurant to add the item to.');
    }

    revalidatePath('/');
    return { success: true };
  } catch (error) {
    console.error(error);
    return { error: 'Failed to create item.' };
  }
}

export async function updateItemAction(id: string, field: string, value: string | number) {
    return { error: 'Update functionality is not implemented yet.' };
}

export async function deleteItemAction(restaurantId: number, categoryId: string, productId: string) {
    if(!restaurantId || !productId) {
        return { error: 'Invalid ID.' };
    }
    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');

        const numericProductId = parseInt(productId, 10);
        if (isNaN(numericProductId)) {
            return { error: 'Invalid product ID format.' };
        }

        const result = await db.collection('restaurants').updateOne(
            { id: restaurantId },
            { $pull: { "menu.foods": { id: numericProductId } } }
        );

        if (result.modifiedCount === 0) {
            console.warn(`Could not find item ${numericProductId} in restaurant ${restaurantId} to delete. It might have been deleted already.`);
        }

        revalidatePath('/');
        return { success: true };
    } catch (e) {
        console.error(e);
        return { error: 'Failed to delete item.' };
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
    
    const sectionsInOrder = [...new Set(originalFoods.map((f: any) => f.section))];

    const newFoods: any[] = [];
    sectionsInOrder.forEach(sectionName => {
      if (sectionName === section) {
        orderedIds.forEach(id => {
          const foodItem = foodMap.get(id);
          if (foodItem) {
            newFoods.push(foodItem);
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
