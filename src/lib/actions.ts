'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { addMenuItem, updateMenuItem, deleteMenuItem } from './data';

const ItemSchema = z.object({
  name: z.string().min(3, 'Name must be at least 3 characters.'),
  description: z.string().min(10, 'Description must be at least 10 characters.'),
  price: z.coerce.number().positive('Price must be a positive number.'),
  category: z.string().min(1, 'Category is required.'),
  imageUrl: z.string().url('Must be a valid image URL.').optional().or(z.literal('')),
});

export async function createItemAction(formData: FormData) {
  const validatedFields = ItemSchema.safeParse(Object.fromEntries(formData.entries()));

  if (!validatedFields.success) {
    return {
      error: validatedFields.error.flatten().fieldErrors,
    };
  }
  
  try {
    const { name, description, price, category, imageUrl } = validatedFields.data;
    await addMenuItem({
      name,
      description,
      price,
      category,
      imageUrl: imageUrl || 'https://placehold.co/600x400.png',
    });
    revalidatePath('/');
    return { success: true };
  } catch (error) {
    return { error: 'Failed to create item.' };
  }
}

export async function updateItemAction(id: string, field: string, value: string | number) {
    if (!id || !field) {
        return { error: 'Invalid update parameters.' };
    }

    try {
        await updateMenuItem(id, { [field]: value });
        revalidatePath('/');
        return { success: true };
    } catch (e) {
        return { error: 'Failed to update item.' };
    }
}


export async function deleteItemAction(id: string) {
    if(!id) {
        return { error: 'Invalid ID.' };
    }
    try {
        await deleteMenuItem(id);
        revalidatePath('/');
        return { success: true };
    } catch (e) {
        return { error: 'Failed to delete item.' };
    }
}
