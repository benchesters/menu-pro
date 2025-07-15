'use server';

import { revalidatePath } from 'next/cache';
import clientPromise from '../mongodb';

export async function deonboardClientsAction(restaurantIds: number[]) {
  if (!restaurantIds || restaurantIds.length === 0) {
    return { error: 'No clients selected.' };
  }

  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');
    const restaurantsCollection = db.collection('restaurants');

    const clientsToDeonboard = await restaurantsCollection
      .find(
        { id: { $in: restaurantIds } },
        { projection: { id: 1, clientDetails: 1 } }
      )
      .toArray();

    const result = await restaurantsCollection.updateMany(
      { id: { $in: restaurantIds } },
      { $set: { 'clientDetails.deletedAt': new Date() } }
    );

    if (result.modifiedCount !== restaurantIds.length) {
      console.warn('Mismatch in deonboarding count.');
    }

    revalidatePath('/admin');
    return {
      success: true,
      count: result.modifiedCount,
      deonboardedClients: JSON.parse(JSON.stringify(clientsToDeonboard)),
    };
  } catch (e) {
    console.error(e);
    return { error: 'Failed to de-onboard clients.' };
  }
}

export async function bulkRestoreClientsAction(clients: any[]) {
  if (!clients || clients.length === 0) {
    return { error: 'No clients to restore.' };
  }
  const clientIds = clients.map((c) => c.id);

  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');
    const restaurantsCollection = db.collection('restaurants');

    await restaurantsCollection.updateMany(
      { id: { $in: clientIds } },
      { $unset: { 'clientDetails.deletedAt': '' } }
    );

    revalidatePath('/admin');
    return { success: true };
  } catch (e) {
    console.error(e);
    return { error: 'Failed to restore clients.' };
  }
}
