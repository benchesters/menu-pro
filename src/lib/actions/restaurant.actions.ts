
'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import clientPromise from '../mongodb';
import { ObjectId } from 'mongodb';
import fs from 'fs/promises';
import path from 'path';
import { unstable_noStore as noStore } from 'next/cache';
import { parse } from 'papaparse';
import { getRestaurantData } from '../data';
import { _importChoiceGroups } from './choice-group.actions';
import { _importMenuItems } from './item.actions';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { sessionOptions, type SessionData } from '../session';


// This function is for internal use by other server actions to avoid circular dependencies
// and to ensure data is fetched with specific options.
export async function getRestaurantDataForAction(restaurantId: number, options: any) {
    noStore();
    return getRestaurantData(restaurantId, options);
}

export async function getRestaurantChoiceGroups(restaurantId: number) {
    noStore();
    return getRestaurantData(restaurantId, { includeChoiceGroups: true });
}

export async function getDeletedData(restaurantId: number) {
    noStore();
    const data = await getRestaurantData(restaurantId, { includeDeleted: true });
    if (!data) return null;
    
    const deletedDishes = data.menu.menu_categories.flatMap(cat => cat.products);
    const deletedChoiceGroups = data.menu.toppings || [];
    
    return { deletedDishes, deletedChoiceGroups };
}

export async function getRestaurantHeaderDataAction(id: number) {
    noStore();
    return getRestaurantData(id, { includeMenu: false, includeChoiceGroups: false });
}

export async function searchRestaurantsAction(query: string, limit: number = 200) {
  noStore();
  if (!query || query.trim().length < 2) {
    return [];
  }
  const restaurantsCollection = (await clientPromise).db('Deegwa').collection('restaurants');
  const searchString = query.trim().split(' ').map(word => `"${word}"`).join(' ');

  try {
    const results = await restaurantsCollection.find(
      { $text: { $search: searchString } },
      { 
        projection: {
          id: 1,
          restaurant_name: 1,
          street_address: 1,
          city: 1,
          score: { $meta: "textScore" },
          _id: 0
        }
      }
    )
    .sort({ score: { $meta: "textScore" } })
    .limit(limit)
    .toArray();
    
    return JSON.parse(JSON.stringify(results));

  } catch (err: any) {
    console.error('Restaurant search failed:', err.message);
    return [];
  }
}

const AddRestaurantSchema = z.object({
  name: z.string().min(2, 'Restaurant name must be at least 2 characters.'),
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

    const existing = await restaurantsCollection.findOne({
      restaurant_name: validatedFields.data.name,
    });
    if (existing) {
      return { error: 'A restaurant with this name already exists.' };
    }

    // Find the highest existing ID to increment from
    const lastRestaurant = await restaurantsCollection
      .find()
      .sort({ id: -1 })
      .limit(1)
      .toArray();
    const newId = (lastRestaurant[0]?.id || 0) + 1;

    const newRestaurant = {
      id: newId,
      restaurant_name: validatedFields.data.name,
      street_address: validatedFields.data.address || 'No address provided',
      city: validatedFields.data.city || 'No city provided',
      menu: { foods: [], menu_sections: [], toppings: {} },
      createdAt: new Date(),
    };

    await restaurantsCollection.insertOne(newRestaurant);

    revalidatePath('/admin');
    return {
      success: true,
      newRestaurant: {
        id: newRestaurant.id,
        restaurant_name: newRestaurant.restaurant_name,
        street_address: newRestaurant.street_address,
        city: newRestaurant.city,
      },
    };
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
        amount: z.string().transform(val => Number(val)).refine(val => val >= 0, { message: 'Amount must be positive.' }),
        frequency: z.enum(['monthly', 'annual']),
        lengthInMonths: z.string().transform(val => Number(val)).refine(val => Number.isInteger(val) && val >= 1, { message: 'Subscription must be at least 1 month.' }),
    })
});
type OnboardingFormValues = z.infer<typeof OnboardingFormSchema>;

export async function onboardClientAction(
  restaurantId: number,
  data: OnboardingFormValues
) {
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
      onboardedAt: new Date(),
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

const ClientDetailsUpdateSchema = z
  .object({
    contactName: z.string().optional(),
    contactEmail: z.string().email().optional(),
    isLive: z.boolean().optional(),
    isApproved: z.boolean().optional(),
    subscription: z
      .object({
        amount: z.coerce.number().optional(),
        frequency: z.enum(['monthly', 'annual']).optional(),
        lengthInMonths: z.string().transform(val => Number(val)).refine(val => Number.isInteger(val), 'Length must be a whole number.').optional()
      })
      .deepPartial()
      .optional(),
  })
  .deepPartial();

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
  options: { wipeData?: boolean; duplicateHandling?: 'overwrite' | 'skip' }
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
        { clientDetails: { $exists: true } },
        { $set: { 'clientDetails.deletedAt': new Date() } }
      );
      wipedCount = result.modifiedCount;
    }

    const existingClients = new Map(
      (
        await restaurantsCollection
          .find({ clientDetails: { $exists: true } })
          .toArray()
      ).map((r) => [r.id, r.clientDetails])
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
        },
      };

      if (existingClients.has(client.restaurant_id)) {
        if (duplicateHandling === 'skip') {
          skippedCount++;
          continue;
        }
        // Overwrite
        await restaurantsCollection.updateOne(
          { id: client.restaurant_id },
          { $set: { clientDetails }, $unset: { 'clientDetails.deletedAt': '' } }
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
    return {
      success: true,
      created: createdCount,
      updated: updatedCount,
      skipped: skippedCount,
      wipedCount,
    };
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

const BulkUpdateClientsSchema = z.object({
  field: z.enum(['isLive', 'subscription.amount']),
  value: z.any(),
});

export async function bulkUpdateClientsAction(
  restaurantIds: number[],
  data: { field: 'isLive' | 'subscription.amount'; value: any }
) {
  const validatedData = BulkUpdateClientsSchema.safeParse(data);
  if (!validatedData.success) {
    return { error: 'Invalid bulk update data.' };
  }

  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');
    const restaurantsCollection = db.collection('restaurants');

    const originalClients = await restaurantsCollection
      .find(
        { id: { $in: restaurantIds } },
        { projection: { id: 1, clientDetails: 1 } }
      )
      .toArray();

    await restaurantsCollection.updateMany(
      { id: { $in: restaurantIds } },
      { $set: { [`clientDetails.${validatedData.data.field}`]: validatedData.data.value } }
    );

    revalidatePath('/admin');
    return {
      success: true,
      originalClients: JSON.parse(JSON.stringify(originalClients)),
    };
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

    const bulkOps = originalClients.map((client) => ({
      updateOne: {
        filter: { id: client.id },
        update: { $set: { clientDetails: client.clientDetails } },
      },
    }));

    await restaurantsCollection.bulkWrite(bulkOps);

    revalidatePath('/admin');
    return { success: true };
  } catch (e) {
    console.error(e);
    return { error: 'Failed to restore client details.' };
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

export async function updateRestaurantSettingsAction(
  restaurantId: number,
  data: SettingsFormValues
) {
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

const ScheduleSchema = z.object({
  opening_time: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM format.'),
  closing_time: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM format.'),
});

const OpeningTimesFormSchema = z.object({
  schedules: z
    .array(ScheduleSchema)
    .length(14, 'There must be exactly 14 schedule entries.'),
});

export async function updateOpeningTimesAction(
  restaurantId: number,
  data: z.infer<typeof OpeningTimesFormSchema>
) {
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

export async function saveImportUrlAction(
  restaurantId: number,
  urlType: 'menu' | 'choiceGroup' | 'translation',
  url: string
) {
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
    return {
      error: 'Invalid URL format. Please provide a full URL including http/https.',
    };
  }

  return updateRestaurantSettingsAction(restaurantId, {
    [`${urlType}ImportUrl`]: trimmedUrl,
  } as any);
}

// --- Combined Refresh Action ---

async function fetchAndParseCsv(url: string): Promise<{ data: any[], error: string | null }> {
    if (!url) return { data: [], error: 'URL not provided' };
    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`Fetch failed: ${response.statusText}`);
        const csvText = await response.text();
        return new Promise((resolve) => {
             parse(csvText, {
                header: true,
                skipEmptyLines: true,
                complete: (results) => resolve({ data: results.data || [], error: null }),
                error: (error) => resolve({ data: [], error: error.message }),
            });
        });
    } catch (e: any) {
        return { data: [], error: e.message };
    }
}

export async function refreshAllFromSheetsAction(restaurantId: number) {
    noStore();
    try {
        const restaurant = await getRestaurantData(restaurantId, { includeMenu: false, includeChoiceGroups: false });
        if (!restaurant) return { errors: ['Restaurant not found.'] };

        const { menuImportUrl, choiceGroupImportUrl } = restaurant;
        const errors: string[] = [];
        let menuStatus = 'No URL';
        let choiceStatus = 'No URL';

        const [menuResult, choiceResult] = await Promise.all([
            fetchAndParseCsv(menuImportUrl || ''),
            fetchAndParseCsv(choiceGroupImportUrl || '')
        ]);

        if (menuImportUrl) {
            if (menuResult.error) {
                errors.push(`Menu import failed: ${menuResult.error}`);
                menuStatus = 'Failed';
            }
        }
        
        if (choiceGroupImportUrl) {
            if (choiceResult.error) {
                errors.push(`Choice group import failed: ${choiceResult.error}`);
                choiceStatus = 'Failed';
            }
        }
        
        if (errors.length > 0) {
            return { errors };
        }
        
        // At this point, fetches were successful (if URLs were provided)
        let choiceGroupsDataForMenuImport: any[] = [];

        // Process and import choice groups first
        if (choiceGroupImportUrl && Array.isArray(choiceResult.data) && choiceResult.data.length > 0) {
             const choiceImportResult = await _importChoiceGroups(restaurantId, choiceResult.data, { wipeData: false });
             if (choiceImportResult.error) {
                 errors.push(`Choice group processing error: ${choiceImportResult.error}`);
                 choiceStatus = 'Failed';
             } else {
                 choiceStatus = 'Imported';
                 if (choiceImportResult.groups && Array.isArray(choiceImportResult.groups)) {
                    choiceGroupsDataForMenuImport = choiceImportResult.groups;
                 }
             }
        } else if (choiceGroupImportUrl) {
             choiceStatus = 'No data in file';
        }
        
        // Then process and import menu items
        if (menuImportUrl && Array.isArray(menuResult.data) && menuResult.data.length > 0) {
             // If choice groups were imported, we need to get the fresh restaurant data
             // to ensure we have the latest choice groups for the menu import
             let finalChoiceGroupsData = choiceGroupsDataForMenuImport;
             
             if (choiceGroupsDataForMenuImport.length === 0) {
                 // No choice groups were imported in this operation, get existing ones from DB
                 const freshRestaurant = await getRestaurantData(restaurantId, { includeMenu: false, includeChoiceGroups: true });
                 if (freshRestaurant && freshRestaurant.menu && freshRestaurant.menu.toppings) {
                     finalChoiceGroupsData = Object.values(freshRestaurant.menu.toppings);
                 }
             }
             
             const menuImportResult = await _importMenuItems(
                 restaurantId, 
                 menuResult.data, 
                 { wipeData: false, duplicateHandling: 'overwrite' }, 
                 finalChoiceGroupsData
             );
             
             if (menuImportResult.error) {
                 errors.push(`Menu processing error: ${menuImportResult.error}`);
                 menuStatus = 'Failed';
             } else {
                 menuStatus = 'Imported';
             }
        } else if (menuImportUrl) {
            menuStatus = 'No data in file';
        }
        
        if (errors.length > 0) {
            return { errors, menuStatus, choiceStatus };
        }

        revalidatePath('/');
        return { success: true, menuStatus, choiceStatus };

    } catch (e: any) {
        return { errors: [e.message] };
    }
}

export async function setDefaultRestaurantAction(restaurantId: number) {
    const session = await getIronSession<SessionData>(cookies(), sessionOptions);
    if (!session.isLoggedIn || !session.username) {
        return { error: 'You must be logged in to perform this action.' };
    }
    
    if (session.role !== 'admin') {
        return { error: 'Only administrators can set a default restaurant.' };
    }

    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        
        // Save to user profile in DB
        await db.collection('users').updateOne(
            { email: session.username },
            { $set: { defaultRestaurantId: restaurantId } }
        );

        // Update session immediately
        session.defaultRestaurantId = restaurantId;
        
        const restaurant = await db.collection('restaurants').findOne({ id: restaurantId }, { projection: { restaurant_name: 1 } });
        session.defaultRestaurantName = restaurant?.restaurant_name;

        await session.save();
        
        revalidatePath('/settings');
        return { success: true };
    } catch (e) {
        console.error('Failed to set default restaurant:', e);
        return { error: 'An unexpected error occurred.' };
    }
}
