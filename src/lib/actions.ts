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

    const newProduct = {
        _id: new ObjectId(),
        id: new ObjectId().toString(), // Or generate a unique string ID
        name: validatedFields.data.name,
        description: validatedFields.data.description,
        file_path: validatedFields.data.imageUrl || null,
        product_variations: [
            {
                _id: new ObjectId(),
                id: new ObjectId().toString(),
                name: "Regular",
                price: validatedFields.data.price,
            }
        ],
        // Add other necessary fields for a product
    };

    const result = await db.collection('restaurants').updateOne(
      { id: restaurantId, "menu.menu_categories.id": validatedFields.data.categoryId },
      { $push: { "menu.menu_categories.$.products": newProduct } }
    );

    if (result.modifiedCount === 0) {
        throw new Error('Could not find the restaurant or category to add the item to.');
    }

    revalidatePath('/');
    return { success: true };
  } catch (error) {
    console.error(error);
    return { error: 'Failed to create item.' };
  }
}

export async function updateItemAction(id: string, field: string, value: string | number) {
    // This action is more complex with the new DB structure and needs more info
    // (restaurantId, categoryId, itemId). It's disabled for now.
    return { error: 'Update functionality is not implemented for the new database yet.' };
}


export async function deleteItemAction(restaurantId: number, categoryId: string, productId: string) {
    if(!restaurantId || !categoryId || !productId) {
        return { error: 'Invalid ID.' };
    }
    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');

        const result = await db.collection('restaurants').updateOne(
            { id: restaurantId, "menu.menu_categories.id": categoryId },
            { $pull: { "menu.menu_categories.$.products": { id: productId } } }
        );

        if (result.modifiedCount === 0) {
            throw new Error('Could not find the item to delete.');
        }

        revalidatePath('/');
        return { success: true };
    } catch (e) {
        console.error(e);
        return { error: 'Failed to delete item.' };
    }
}
