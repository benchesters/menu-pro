
'use server';

import { z } from 'zod';
import clientPromise from '../mongodb';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { sessionOptions, type SessionData } from '../session';
import { revalidatePath } from 'next/cache';
import type { CartItem, UserAddress } from '../types';
import { ObjectId } from 'mongodb';

const OrderItemSchema = z.object({
    foodId: z.string(),
    food_name: z.string(),
    quantity: z.number(),
    totalPrice: z.number(),
    variationName: z.string(),
    selectedChoices: z.record(z.array(z.string())),
});

const PlaceOrderSchema = z.object({
  restaurantId: z.number(),
  cartItems: z.array(OrderItemSchema),
  total: z.number(),
  noteToRider: z.string().optional(),
  deliveryAddress: z.object({
      address: z.string(),
      unit: z.string().optional(),
      roomNumber: z.string().optional(),
      postcode: z.string(),
  }),
});

export async function placeOrderAction(data: z.infer<typeof PlaceOrderSchema>) {
    const session = await getIronSession<SessionData>(cookies(), sessionOptions);
    if (!session.isLoggedIn || session.role !== 'customer') {
      return { success: false, error: 'Unauthorized' };
    }
     if (!session.userId) {
        return { success: false, error: 'User session is missing an ID.' };
    }

    const validatedFields = PlaceOrderSchema.safeParse(data);
    if (!validatedFields.success) {
        return { success: false, error: 'Invalid order data.' };
    }

    try {
        const { restaurantId, cartItems, total, noteToRider, deliveryAddress } = validatedFields.data;
        
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        const ordersCollection = db.collection('orders');

        const orderDocument = {
            restaurantId: new ObjectId(restaurantId), // Assuming restaurantId in 'orders' is ObjectId
            userId: new ObjectId(session.userId),
            items: cartItems.map(item => ({
                foodId: parseInt(item.foodId),
                food_name: item.food_name,
                quantity: item.quantity,
                totalPrice: item.totalPrice,
                variationName: item.variationName,
                selectedChoices: item.selectedChoices,
            })),
            total: total,
            status: 'pending',
            createdAt: new Date(),
            deliveryAddress,
            noteToRider: noteToRider || '',
        };

        const result = await ordersCollection.insertOne(orderDocument);

        if (!result.acknowledged) {
            return { success: false, error: 'Failed to save the order.' };
        }

        revalidatePath('/checkout');
        revalidatePath('/account'); 
        return { success: true };

    } catch (e: any) {
        console.error(e);
        return { success: false, error: 'An unexpected server error occurred.' };
    }
}
