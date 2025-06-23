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
    
    // The DB seems to use numeric IDs for products. Let's generate a large random one for now.
    const newProductId = Math.floor(Math.random() * 1000000000);

    const newProduct = {
        _id: new ObjectId(),
        id: newProductId,
        name: name,
        description: description,
        section: categoryId, // categoryId from form is the section name
        file_path: imageUrl?.includes('deliveryhero.io') ? imageUrl.split('/').pop() : null,
        product_variations: [
            {
                _id: new ObjectId(),
                id: new ObjectId().toString(),
                name: "Regular",
                price: price,
            }
        ],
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
